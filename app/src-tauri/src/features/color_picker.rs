/// Native desktop screen color sampling with a Chrome-style circular zoomed loupe.
/// WebView2 on Windows exposes `window.EyeDropper`, but embedded desktop windows cannot launch
/// Chromium's browser-owned eyedropper overlay, so the host renders a lightweight ARGB layered
/// magnifier around the cursor and samples the clicked pixel directly.
#[tauri::command]
pub async fn pick_screen_color() -> Result<Option<String>, String> {
    #[cfg(windows)]
    {
        tokio::task::spawn_blocking(sample_windows_pixel_with_loupe)
            .await
            .map_err(|e| e.to_string())
    }
    #[cfg(not(windows))]
    {
        Ok(None)
    }
}

#[cfg(windows)]
mod win_loupe {
    use std::ptr::{null, null_mut};
    use std::thread;
    use std::time::{Duration, Instant};
    use windows_sys::Win32::Foundation::{HWND, POINT, SIZE};
    use windows_sys::Win32::Graphics::Gdi::{
        AC_SRC_ALPHA, AC_SRC_OVER, BITMAPINFO, BITMAPINFOHEADER, BLENDFUNCTION, BitBlt,
        CreateCompatibleDC, CreateDIBSection, DIB_RGB_COLORS, DeleteDC, DeleteObject, GdiFlush,
        GetDC, GetMonitorInfoW, HBITMAP, HDC, HGDIOBJ, MONITORINFO, MONITOR_DEFAULTTONEAREST,
        MonitorFromPoint, ReleaseDC, SRCCOPY, SelectObject,
    };
    use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, VK_ESCAPE, VK_LBUTTON, VK_RBUTTON,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, DestroyWindow, DispatchMessageW, GetCursorPos,
        PM_REMOVE, PeekMessageW, RegisterClassW, SW_SHOWNOACTIVATE, SetWindowDisplayAffinity,
        ShowWindow, TranslateMessage, ULW_ALPHA, UpdateLayeredWindow, WDA_EXCLUDEFROMCAPTURE,
        WNDCLASSW, WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_EX_TOPMOST,
        WS_EX_TRANSPARENT, WS_POPUP, MSG,
    };

    const PATCH: i32 = 13;
    const HALF: i32 = PATCH / 2;
    const ZOOM: i32 = 9;
    const W: i32 = 128;
    const H: i32 = 158;
    const CX: i32 = 64;
    const CY: i32 = 64;

    struct DibSurface {
        hdc: HDC,
        bmp: HBITMAP,
        old: HGDIOBJ,
        bits: *mut u32,
        len: usize,
    }

    impl DibSurface {
        unsafe fn new(screen_dc: HDC, width: i32, height: i32) -> Option<Self> {
            let hdc = CreateCompatibleDC(screen_dc);
            if hdc.is_null() {
                return None;
            }
            let mut info = BITMAPINFO::default();
            info.bmiHeader = BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: width,
                biHeight: -height, // top-down DIB
                biPlanes: 1,
                biBitCount: 32,
                biCompression: 0, // BI_RGB
                ..Default::default()
            };
            let mut raw = null_mut();
            let bmp = CreateDIBSection(screen_dc, &info, DIB_RGB_COLORS, &mut raw, null_mut(), 0);
            if bmp.is_null() || raw.is_null() {
                DeleteDC(hdc);
                return None;
            }
            let old = SelectObject(hdc, bmp as HGDIOBJ);
            Some(Self {
                hdc,
                bmp,
                old,
                bits: raw as *mut u32,
                len: (width * height) as usize,
            })
        }

        unsafe fn slice_mut(&mut self) -> &mut [u32] {
            std::slice::from_raw_parts_mut(self.bits, self.len)
        }

        unsafe fn slice(&self) -> &[u32] {
            std::slice::from_raw_parts(self.bits, self.len)
        }
    }

    impl Drop for DibSurface {
        fn drop(&mut self) {
            unsafe {
                if !self.old.is_null() {
                    SelectObject(self.hdc, self.old);
                }
                if !self.bmp.is_null() {
                    DeleteObject(self.bmp as HGDIOBJ);
                }
                if !self.hdc.is_null() {
                    DeleteDC(self.hdc);
                }
            }
        }
    }

    struct LoupeGuard {
        screen_dc: HDC,
        hwnd: HWND,
    }

    impl Drop for LoupeGuard {
        fn drop(&mut self) {
            unsafe {
                if !self.hwnd.is_null() {
                    DestroyWindow(self.hwnd);
                }
                if !self.screen_dc.is_null() {
                    ReleaseDC(null_mut(), self.screen_dc);
                }
            }
        }
    }

    #[inline]
    fn premul(r: u8, g: u8, b: u8, a: u8) -> u32 {
        let a32 = a as u32;
        let rr = (r as u32 * a32 + 127) / 255;
        let gg = (g as u32 * a32 + 127) / 255;
        let bb = (b as u32 * a32 + 127) / 255;
        (a32 << 24) | (rr << 16) | (gg << 8) | bb
    }

    #[inline]
    fn blend_over(dst: u32, r: u8, g: u8, b: u8, a: u8) -> u32 {
        let da = (dst >> 24) & 0xff;
        let dr = (dst >> 16) & 0xff;
        let dg = (dst >> 8) & 0xff;
        let db = dst & 0xff;
        let inv = 255 - a as u32;
        let a32 = a as u32;
        let oa = (a32 + (da * inv + 127) / 255).min(255);
        let or = ((r as u32 * a32 + dr * inv + 127) / 255).min(255);
        let og = ((g as u32 * a32 + dg * inv + 127) / 255).min(255);
        let ob = ((b as u32 * a32 + db * inv + 127) / 255).min(255);
        (oa << 24) | (or << 16) | (og << 8) | ob
    }

    /// 5x7 crisp bitmap glyphs for `#`, `0-9`, `a-f`.
    fn glyph_rows(ch: u8) -> [u8; 7] {
        match ch {
            b'#' => [0b01010, 0b11111, 0b01010, 0b01010, 0b11111, 0b01010, 0b00000],
            b'0' => [0b01110, 0b10001, 0b10011, 0b10101, 0b11001, 0b10001, 0b01110],
            b'1' => [0b00100, 0b01100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
            b'2' => [0b01110, 0b10001, 0b00001, 0b00110, 0b01000, 0b10000, 0b11111],
            b'3' => [0b11110, 0b00001, 0b00001, 0b01110, 0b00001, 0b00001, 0b11110],
            b'4' => [0b00010, 0b00110, 0b01010, 0b10010, 0b11111, 0b00010, 0b00010],
            b'5' => [0b11111, 0b10000, 0b11110, 0b00001, 0b00001, 0b10001, 0b01110],
            b'6' => [0b00110, 0b01000, 0b10000, 0b11110, 0b10001, 0b10001, 0b01110],
            b'7' => [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b01000, 0b01000],
            b'8' => [0b01110, 0b10001, 0b10001, 0b01110, 0b10001, 0b10001, 0b01110],
            b'9' => [0b01110, 0b10001, 0b10001, 0b01111, 0b00001, 0b00010, 0b01100],
            b'a' => [0b00000, 0b00000, 0b01110, 0b00001, 0b01111, 0b10001, 0b01111],
            b'b' => [0b10000, 0b10000, 0b11110, 0b10001, 0b10001, 0b10001, 0b11110],
            b'c' => [0b00000, 0b00000, 0b01110, 0b10001, 0b10000, 0b10001, 0b01110],
            b'd' => [0b00001, 0b00001, 0b01111, 0b10001, 0b10001, 0b10001, 0b01111],
            b'e' => [0b00000, 0b00000, 0b01110, 0b10001, 0b11111, 0b10000, 0b01110],
            b'f' => [0b00110, 0b01001, 0b01000, 0b11100, 0b01000, 0b01000, 0b01000],
            _ => [0; 7],
        }
    }

    fn draw_loupe(buf: &mut [u32], patch: &[u32], cr: u8, cg: u8, cb: u8, hex: &str) {
        buf.fill(0);
        // 1. Circular zoomed pixel grid (radius 56 inner, bezel up to 61)
        for y in 0..128 {
            let dy = y - CY;
            for x in 0..W {
                let dx = x - CX;
                let dist = ((dx * dx + dy * dy) as f32).sqrt();
                if dist > 61.5 {
                    continue;
                }
                let idx = (y * W + x) as usize;
                if dist <= 56.0 {
                    let gx = (dx + 4).div_euclid(ZOOM) + HALF;
                    let gy = (dy + 4).div_euclid(ZOOM) + HALF;
                    let px = if (0..PATCH).contains(&gx) && (0..PATCH).contains(&gy) {
                        patch[(gy * PATCH + gx) as usize]
                    } else {
                        0
                    };
                    let mut out = premul(((px >> 16) & 0xff) as u8, ((px >> 8) & 0xff) as u8, (px & 0xff) as u8, 255);
                    if (dx + 4).rem_euclid(ZOOM) == 0 || (dy + 4).rem_euclid(ZOOM) == 0 {
                        out = blend_over(out, 128, 128, 128, 52);
                    }
                    // Center target 1px pixel box (dx, dy in -4..=4)
                    if dx.abs() <= 5 && dy.abs() <= 5 {
                        if dx.abs() == 5 || dy.abs() == 5 {
                            out = premul(0, 0, 0, 230);
                        } else if dx.abs() == 4 || dy.abs() == 4 {
                            out = premul(255, 255, 255, 245);
                        }
                    }
                    buf[idx] = out;
                } else {
                    let alpha = if dist > 60.5 { ((61.5 - dist).clamp(0.0, 1.0) * 255.0) as u8 } else { 255 };
                    let pixel = if dist <= 57.5 {
                        premul(24, 24, 27, alpha)
                    } else if dist <= 60.0 {
                        premul(cr, cg, cb, alpha)
                    } else {
                        premul(244, 244, 245, alpha)
                    };
                    buf[idx] = pixel;
                }
            }
        }

        // 2. Bottom rounded hex pill (x: 16..112, y: 132..154)
        let (px0, px1, py0, py1, pr) = (16i32, 112i32, 132i32, 154i32, 11.0f32);
        let pcy = 143i32;
        for y in py0..=py1 {
            for x in px0..=px1 {
                let cx_clamp = x.clamp(px0 + 11, px1 - 11);
                let dx = (x - cx_clamp) as f32;
                let dy = (y - pcy) as f32;
                let dist = (dx * dx + dy * dy).sqrt();
                if dist > pr + 0.8 {
                    continue;
                }
                let aa = if dist > pr - 0.2 { ((pr + 0.8 - dist).clamp(0.0, 1.0) * 238.0) as u8 } else { 238 };
                let idx = (y * W + x) as usize;
                buf[idx] = if dist >= pr - 1.2 {
                    premul(70, 70, 78, aa)
                } else {
                    premul(20, 20, 23, aa)
                };
            }
        }

        // Swatch dot inside pill (center (34, 143), radius 5 -> spans x=29..39; 13px left gap)
        for dy in -5..=5 {
            for dx in -5..=5 {
                let dist = ((dx * dx + dy * dy) as f32).sqrt();
                if dist <= 5.2 {
                    let idx = ((143 + dy) * W + (34 + dx)) as usize;
                    buf[idx] = if dist > 4.2 { premul(255, 255, 255, 160) } else { premul(cr, cg, cb, 255) };
                }
            }
        }

        // Crisp 5x7 hex string (`#rrggbb`) starting at x=46 (spans 46..99; 13px right gap)
        for (ci, &ch) in hex.as_bytes().iter().take(7).enumerate() {
            let rows = glyph_rows(ch);
            let gx0 = 46 + (ci as i32) * 8;
            for (ry, &bits) in rows.iter().enumerate() {
                for rx in 0..5 {
                    if (bits >> (4 - rx)) & 1 == 1 {
                        let idx = ((140 + ry as i32) * W + gx0 + rx) as usize;
                        buf[idx] = premul(244, 244, 245, 255);
                    }
                }
            }
        }
    }

    pub fn sample_windows_pixel_with_loupe() -> Option<String> {
        let is_pressed = |vk: u16| unsafe { (GetAsyncKeyState(vk as i32) as u16 & 0x8000) != 0 };

        let screen_dc = unsafe { GetDC(null_mut()) };
        if screen_dc.is_null() {
            return None;
        }
        let mut guard = LoupeGuard {
            screen_dc,
            hwnd: null_mut(),
        };

        let class_name: Vec<u16> = "CluaizScreenLoupe\0".encode_utf16().collect();
        unsafe {
            let hinst = GetModuleHandleW(null());
            let wc = WNDCLASSW {
                lpfnWndProc: Some(DefWindowProcW),
                hInstance: hinst,
                lpszClassName: class_name.as_ptr(),
                ..Default::default()
            };
            RegisterClassW(&wc);

            let hwnd = CreateWindowExW(
                WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_NOACTIVATE,
                class_name.as_ptr(),
                class_name.as_ptr(),
                WS_POPUP,
                0,
                0,
                W,
                H,
                null_mut(),
                null_mut(),
                hinst,
                null(),
            );
            if hwnd.is_null() {
                return None;
            }
            guard.hwnd = hwnd;
            let _ = SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE);
            ShowWindow(hwnd, SW_SHOWNOACTIVATE);
        }

        let Some(patch_dib) = (unsafe { DibSurface::new(guard.screen_dc, PATCH, PATCH) }) else {
            return None;
        };
        let Some(mut loupe_dib) = (unsafe { DibSurface::new(guard.screen_dc, W, H) }) else {
            return None;
        };

        let release_deadline = Instant::now() + Duration::from_millis(500);
        while is_pressed(VK_LBUTTON) && Instant::now() < release_deadline {
            thread::sleep(Duration::from_millis(10));
        }

        let deadline = Instant::now() + Duration::from_secs(30);
        let mut last_pt = POINT { x: i32::MIN, y: i32::MIN };
        let mut last_draw = Instant::now() - Duration::from_millis(100);
        let mut current_hex = String::from("#000000");

        while Instant::now() < deadline {
            unsafe {
                let mut msg: MSG = std::mem::zeroed();
                while PeekMessageW(&mut msg, guard.hwnd, 0, 0, PM_REMOVE) != 0 {
                    TranslateMessage(&msg);
                    DispatchMessageW(&msg);
                }
            }

            if is_pressed(VK_ESCAPE) || is_pressed(VK_RBUTTON) {
                return None;
            }

            let mut pt = POINT { x: 0, y: 0 };
            if unsafe { GetCursorPos(&mut pt) } != 0
                && (pt.x != last_pt.x || pt.y != last_pt.y || last_draw.elapsed() >= Duration::from_millis(50))
            {
                last_pt = pt;
                last_draw = Instant::now();
                unsafe {
                    BitBlt(
                        patch_dib.hdc,
                        0,
                        0,
                        PATCH,
                        PATCH,
                        guard.screen_dc,
                        pt.x - HALF,
                        pt.y - HALF,
                        SRCCOPY,
                    );
                    GdiFlush();
                }
                let center_px = unsafe { patch_dib.slice()[(HALF * PATCH + HALF) as usize] };
                let r = ((center_px >> 16) & 0xff) as u8;
                let g = ((center_px >> 8) & 0xff) as u8;
                let b = (center_px & 0xff) as u8;
                current_hex = format!("#{r:02x}{g:02x}{b:02x}");

                unsafe {
                    let patch_slice = patch_dib.slice();
                    let loupe_buf = loupe_dib.slice_mut();
                    draw_loupe(loupe_buf, patch_slice, r, g, b, &current_hex);

                    let mut mi = MONITORINFO {
                        cbSize: std::mem::size_of::<MONITORINFO>() as u32,
                        ..Default::default()
                    };
                    let mon = MonitorFromPoint(pt, MONITOR_DEFAULTTONEAREST);
                    let (left_edge, top_edge, right_edge, bottom_edge) = if GetMonitorInfoW(mon, &mut mi) != 0 {
                        (mi.rcWork.left, mi.rcWork.top, mi.rcWork.right, mi.rcWork.bottom)
                    } else {
                        (0, 0, 1920, 1080)
                    };
                    let mut wx = pt.x + 18;
                    let mut wy = pt.y + 18;
                    if wx + W > right_edge {
                        wx = (pt.x - 18 - W).max(left_edge);
                    }
                    if wy + H > bottom_edge {
                        wy = (pt.y - 18 - H).max(top_edge);
                    }
                    let dst_pt = POINT { x: wx, y: wy };
                    let src_pt = POINT { x: 0, y: 0 };
                    let sz = SIZE { cx: W, cy: H };
                    let blend = BLENDFUNCTION {
                        BlendOp: AC_SRC_OVER as u8,
                        BlendFlags: 0,
                        SourceConstantAlpha: 255,
                        AlphaFormat: AC_SRC_ALPHA as u8,
                    };
                    UpdateLayeredWindow(
                        guard.hwnd,
                        guard.screen_dc,
                        &dst_pt,
                        &sz,
                        loupe_dib.hdc,
                        &src_pt,
                        0,
                        &blend,
                        ULW_ALPHA,
                    );
                }
            }

            if is_pressed(VK_LBUTTON) {
                let up_deadline = Instant::now() + Duration::from_millis(300);
                while is_pressed(VK_LBUTTON) && Instant::now() < up_deadline {
                    thread::sleep(Duration::from_millis(10));
                }
                return Some(current_hex);
            }
            thread::sleep(Duration::from_millis(16));
        }
        None
    }
}

#[cfg(windows)]
fn sample_windows_pixel_with_loupe() -> Option<String> {
    win_loupe::sample_windows_pixel_with_loupe()
}
