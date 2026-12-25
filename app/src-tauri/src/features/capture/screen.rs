//! What is on the screen: its picture in memory, its monitors and its windows.
use super::area::Area;
use std::sync::OnceLock;
use std::time::Duration;
use windows::core::{s, w, BOOL};
use windows::Win32::Foundation::{HWND, LPARAM, POINT, RECT};
use windows::Win32::Graphics::Dwm::{DwmFlush, DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS};
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, COINIT_MULTITHREADED};
use windows::Win32::System::LibraryLoader::{GetModuleHandleW, GetProcAddress};
use windows::Win32::UI::HiDpi::{GetDpiForMonitor, SetThreadDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2, MDT_EFFECTIVE_DPI};
use windows::Win32::UI::WindowsAndMessaging::*;

/// Real pixels and COM for the capture thread.
pub struct Session;

impl Session {
    pub fn start() -> Result<Self, String> {
        unsafe {
            SetThreadDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
            CoInitializeEx(None, COINIT_MULTITHREADED).ok().map_err(|error| error.message())?;
        }
        Ok(Self)
    }
}

impl Drop for Session {
    fn drop(&mut self) {
        unsafe { CoUninitialize() }
    }
}

/// A picture GDI can draw into and we can read: four bytes per pixel, first row on top.
pub struct Picture {
    pub dc: HDC,
    bitmap: HBITMAP,
    before: HGDIOBJ,
    bits: *mut u8,
    pub w: i32,
    pub h: i32,
}

impl Picture {
    pub fn new(w: i32, h: i32) -> Result<Self, String> {
        let info = BITMAPINFO {
            bmiHeader: BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: w,
                biHeight: -h,
                biPlanes: 1,
                biBitCount: 32,
                ..Default::default()
            },
            ..Default::default()
        };
        unsafe {
            let dc = CreateCompatibleDC(None);
            let mut bits = std::ptr::null_mut();
            match CreateDIBSection(Some(dc), &info, DIB_RGB_COLORS, &mut bits, None, 0) {
                Ok(bitmap) if !bits.is_null() => {
                    let before = SelectObject(dc, bitmap.into());
                    Ok(Self { dc, bitmap, before, bits: bits.cast(), w, h })
                }
                _ => {
                    let _ = DeleteDC(dc);
                    Err("There is not enough memory for a picture of the screen.".into())
                }
            }
        }
    }
    pub fn of_screen(area: Area) -> Result<Self, String> {
        let picture = Self::new(area.w, area.h)?;
        picture.copy_screen(area)?;
        Ok(picture)
    }
    /// Nothing but black: what Windows gives instead of an error when a session has no picture to show.
    pub fn is_black(&self) -> bool {
        self.pixels().chunks_exact(4).all(|pixel| pixel[..3] == [0; 3])
    }
    /// Fails while the screen is locked or a permission window of Windows is open.
    pub fn copy_screen(&self, area: Area) -> Result<(), String> {
        unsafe {
            let screen = GetDC(None);
            let copied = BitBlt(self.dc, 0, 0, self.w, self.h, Some(screen), area.x, area.y, SRCCOPY);
            ReleaseDC(None, screen);
            let _ = GdiFlush();
            copied.map_err(|_| "Windows does not allow a picture of the screen right now.".to_string())
        }
    }
    pub fn pixels(&self) -> &[u8] {
        unsafe { std::slice::from_raw_parts(self.bits, (self.w * self.h * 4) as usize) }
    }
    pub fn pixels_mut(&mut self) -> &mut [u8] {
        unsafe { std::slice::from_raw_parts_mut(self.bits, (self.w * self.h * 4) as usize) }
    }
}

impl Drop for Picture {
    fn drop(&mut self) {
        unsafe {
            SelectObject(self.dc, self.before);
            let _ = DeleteObject(self.bitmap.into());
            let _ = DeleteDC(self.dc);
        }
    }
}

/// Waits until a window that was just closed is gone from the picture.
pub fn settle() {
    for _ in 0..2 {
        let _ = unsafe { DwmFlush() };
    }
    std::thread::sleep(Duration::from_millis(60));
}

/// All monitors together.
pub fn whole() -> Area {
    unsafe {
        Area::new(
            GetSystemMetrics(SM_XVIRTUALSCREEN),
            GetSystemMetrics(SM_YVIRTUALSCREEN),
            GetSystemMetrics(SM_CXVIRTUALSCREEN),
            GetSystemMetrics(SM_CYVIRTUALSCREEN),
        )
    }
}

pub fn pointer() -> (i32, i32) {
    let mut point = POINT::default();
    let _ = unsafe { GetCursorPos(&mut point) };
    (point.x, point.y)
}

/// The monitor at (or nearest to) a point, and its scaling (96 is 100 %).
pub fn monitor_at(point: (i32, i32)) -> (Area, u32) {
    unsafe {
        let monitor = MonitorFromPoint(POINT { x: point.0, y: point.1 }, MONITOR_DEFAULTTONEAREST);
        let mut about = MONITORINFO { cbSize: std::mem::size_of::<MONITORINFO>() as u32, ..Default::default() };
        let _ = GetMonitorInfoW(monitor, &mut about);
        let (mut dpi, mut same) = (96, 96);
        let _ = GetDpiForMonitor(monitor, MDT_EFFECTIVE_DPI, &mut dpi, &mut same);
        let r = about.rcMonitor;
        (Area::new(r.left, r.top, r.right - r.left, r.bottom - r.top), dpi)
    }
}

/// Every monitor: its place and scaling.
pub fn monitors() -> Vec<(Area, u32)> {
    unsafe extern "system" fn each(_: HMONITOR, _: HDC, place: *mut RECT, list: LPARAM) -> BOOL {
        (*(list.0 as *mut Vec<(Area, u32)>)).push(monitor_at(((*place).left, (*place).top)));
        true.into()
    }
    let mut list = Vec::new();
    let _ = unsafe { EnumDisplayMonitors(None, None, Some(each), LPARAM(&mut list as *mut Vec<(Area, u32)> as isize)) };
    list
}

/// Windows 11 (build 22000 and later) gives windows round corners on request. `GetVersionEx` does not tell the truth to
/// a program without an entry for it in its manifest, so the system library is asked.
pub fn rounds_windows() -> bool {
    #[repr(C)]
    struct Version {
        size: u32,
        major: u32,
        minor: u32,
        build: u32,
        platform: u32,
        pack: [u16; 128],
    }
    static ANSWER: OnceLock<bool> = OnceLock::new();
    *ANSWER.get_or_init(|| unsafe {
        let Ok(library) = GetModuleHandleW(w!("ntdll.dll")) else { return false };
        let Some(ask) = GetProcAddress(library, s!("RtlGetVersion")) else { return false };
        let ask: unsafe extern "system" fn(*mut Version) -> i32 = std::mem::transmute(ask);
        let mut version = Version { size: std::mem::size_of::<Version>() as u32, major: 0, minor: 0, build: 0, platform: 0, pack: [0; 128] };
        ask(&mut version) == 0 && version.build >= 22000
    })
}

/// The windows the user sees, the front one first, without the desktop. In screen pixels.
pub fn windows() -> Vec<Area> {
    unsafe extern "system" fn each(window: HWND, list: LPARAM) -> BOOL {
        if let Some(area) = seen(window) {
            (*(list.0 as *mut Vec<Area>)).push(area);
        }
        true.into()
    }
    let mut list = Vec::new();
    let _ = unsafe { EnumWindows(Some(each), LPARAM(&mut list as *mut Vec<Area> as isize)) };
    list
}

/// Where a window is, without its shadow; `None` when there is nothing to see or to click.
unsafe fn seen(window: HWND) -> Option<Area> {
    if !IsWindowVisible(window).as_bool() || IsIconic(window).as_bool() || window == GetShellWindow() {
        return None;
    }
    let mut name = [0u16; 16];
    let length = GetClassNameW(window, &mut name) as usize;
    let look = GetWindowLongPtrW(window, GWL_EXSTYLE) as u32;
    if String::from_utf16_lossy(&name[..length]) == "WorkerW" || look & WS_EX_TRANSPARENT.0 != 0 {
        return None;
    }
    // Windows keeps programs of other desktops and sleeping ones "visible" but cloaked.
    let mut cloaked = 0u32;
    let _ = DwmGetWindowAttribute(window, DWMWA_CLOAKED, (&mut cloaked as *mut u32).cast(), 4);
    let mut r = RECT::default();
    if DwmGetWindowAttribute(window, DWMWA_EXTENDED_FRAME_BOUNDS, (&mut r as *mut RECT).cast(), std::mem::size_of::<RECT>() as u32).is_err() {
        GetWindowRect(window, &mut r).ok()?;
    }
    let area = Area::new(r.left, r.top, r.right - r.left, r.bottom - r.top);
    (cloaked == 0 && area.w >= 16 && area.h >= 16).then_some(area)
}

/// The window the user works in, to give it the keyboard back after the selection.
pub struct Before(HWND);

impl Before {
    pub fn now() -> Self {
        Self(unsafe { GetForegroundWindow() })
    }
}

impl Drop for Before {
    fn drop(&mut self) {
        if !self.0.is_invalid() {
            let _ = unsafe { SetForegroundWindow(self.0) };
        }
    }
}

/// Shows the App with what was captured, also when the user went to another program or made it small.
pub fn to_front(app: Option<isize>) {
    let Some(window) = app.map(|window| HWND(window as *mut _)) else { return };
    unsafe {
        if IsIconic(window).as_bool() {
            let _ = ShowWindow(window, SW_RESTORE);
        }
        let _ = SetForegroundWindow(window);
    }
}
