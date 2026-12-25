//! The few shapes and texts of the bars, the tooltip and the selection.
use super::area::{px, Area};
use super::icon::Icon;
use super::screen::Picture;
use windows::core::w;
use windows::Win32::Foundation::{COLORREF, SIZE};
use windows::Win32::Graphics::Gdi::*;

pub const INK: u32 = 0x1c1c1f;
/// The line round every surface: a little lighter than the surface.
pub const EDGE: u32 = 0x46464c;
pub const PAPER: u32 = 0xfafafa;
pub const QUIET: u32 = 0xa9a9b2;
pub const RED: u32 = 0xe5484d;
/// The same for thin lines on the dark surface.
pub const ALARM: u32 = 0xff6b70;

/// Windows writes colours blue first.
pub fn swapped(colour: u32) -> COLORREF {
    COLORREF((colour & 255) << 16 | colour & 0xff00 | colour >> 16 & 255)
}

pub struct Canvas {
    pub picture: Picture,
    /// Nothing is drawn outside.
    clip: Area,
}

impl Canvas {
    pub fn new(w: i32, h: i32) -> Result<Self, String> {
        let picture = Picture::new(w, h)?;
        Ok(Self { picture, clip: Area::new(0, 0, w, h) })
    }

    pub fn only(&mut self, part: Area) {
        self.clip = part.clip(Area::new(0, 0, self.picture.w, self.picture.h)).unwrap_or_default();
        unsafe {
            SelectClipRgn(self.picture.dc, None);
            IntersectClipRect(self.picture.dc, self.clip.x, self.clip.y, self.clip.right(), self.clip.bottom());
        }
    }

    /// Mixes `colour` into every pixel of `place` as far as `cover` says, for the middle of that pixel.
    fn paint(&mut self, place: Area, colour: u32, alpha: u8, cover: impl Fn(f32, f32) -> f32) {
        let Some(visible) = place.clip(self.clip) else { return };
        unsafe {
            let _ = GdiFlush();
        }
        let w = self.picture.w;
        let paint = [colour & 255, colour >> 8 & 255, colour >> 16 & 255];
        let pixels = self.picture.pixels_mut();
        for y in visible.y..visible.bottom() {
            for x in visible.x..visible.right() {
                let part = (cover(x as f32 + 0.5, y as f32 + 0.5) * alpha as f32).round() as u32;
                let at = ((y * w + x) * 4) as usize;
                for (old, new) in pixels[at..at + 3].iter_mut().zip(paint) {
                    *old = ((*old as u32 * (255 - part) + new * part + 127) / 255) as u8;
                }
            }
        }
    }

    /// A filled rectangle with round corners and smooth edges. `alpha` 255 covers what is below.
    pub fn round(&mut self, shape: Area, radius: i32, colour: u32, alpha: u8) {
        if radius == 0 && alpha == 255 {
            // Windows fills the long lines of a selection many times faster than one pixel after the other.
            unsafe {
                let before = SelectObject(self.picture.dc, GetStockObject(DC_BRUSH));
                SetDCBrushColor(self.picture.dc, swapped(colour));
                let _ = PatBlt(self.picture.dc, shape.x, shape.y, shape.w, shape.h, PATCOPY);
                SelectObject(self.picture.dc, before);
            }
            return;
        }
        let radius = radius as f32;
        let (cx, cy) = (shape.x as f32 + shape.w as f32 / 2.0, shape.y as f32 + shape.h as f32 / 2.0);
        let (hw, hh) = (shape.w as f32 / 2.0 - radius, shape.h as f32 / 2.0 - radius);
        self.paint(shape, colour, alpha, |x, y| {
            let (dx, dy) = (((x - cx).abs() - hw).max(0.0), ((y - cy).abs() - hh).max(0.0));
            if dx == 0.0 && dy == 0.0 { 1.0 } else { (radius + 0.5 - dx.hypot(dy)).clamp(0.0, 1.0) }
        });
    }

    /// Our dark surface with its line.
    pub fn surface(&mut self, shape: Area, radius: i32, dpi: u32) {
        let line = px(1, dpi);
        self.round(shape, radius, EDGE, 255);
        self.round(shape.grow(-line), radius - line, INK, 255);
    }

    /// An icon in the middle of `place`.
    pub fn icon(&mut self, icon: &Icon, place: Area, colour: u32, alpha: u8) {
        let strokes = icon.at_size(place.w);
        let (left, top) = (place.x as f32, place.y as f32);
        self.paint(place, colour, alpha, |x, y| strokes.cover((x - left, y - top)));
    }

    /// Text that begins at `x`, with its capital letters and digits around the height `middle`.
    pub fn text(&mut self, text: &Written, x: i32, middle: i32, colour: u32) {
        let place = Area::new(x, middle - text.h / 2, text.w, text.h);
        self.paint(place, colour, 255, |x, y| text.ink[((y as i32 - place.y) * text.w + x as i32 - place.x) as usize] as f32 / 255.0);
    }
}

/// A text as the part of each pixel it covers.
pub struct Written {
    pub w: i32,
    h: i32,
    ink: Vec<u8>,
}

/// Text is written this many times larger and then averaged. At its real size GDI pushes small letters onto whole
/// pixels, which looks rough beside the text of Windows 11.
const FINER: i32 = 4;

/// `size`, and in the larger writing the handle and the height above the foot of the letters.
pub struct Font {
    handle: HFONT,
    size: i32,
    ascent: i32,
}

impl Font {
    /// `size` for 100 %. Strong is for what is read at a glance: time and size.
    pub fn new(size: i32, strong: bool, dpi: u32) -> Self {
        let size = px(size, dpi);
        let weight = if strong { FW_SEMIBOLD } else { FW_NORMAL };
        unsafe {
            let handle = CreateFontW(
                -size * FINER, 0, 0, 0, weight.0 as i32, 0, 0, 0, DEFAULT_CHARSET, OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, ANTIALIASED_QUALITY, 0,
                w!("Segoe UI"),
            );
            let mut font = Self { handle, size, ascent: 0 };
            let mut about = TEXTMETRICW::default();
            font.with(|dc| {
                let _ = GetTextMetricsW(dc, &mut about);
            });
            font.ascent = about.tmAscent;
            font
        }
    }

    unsafe fn with(&self, ask: impl FnOnce(HDC)) {
        let dc = GetDC(None);
        let before = SelectObject(dc, self.handle.into());
        ask(dc);
        SelectObject(dc, before);
        ReleaseDC(None, dc);
    }

    pub fn write(&self, text: &str) -> Written {
        let (w, h) = (self.width(text), 2 * self.size);
        // The middle of the picture is the middle of a capital letter.
        let foot = self.size + (self.size * 7 / 10 + 1) / 2;
        let letters: Vec<u16> = text.encode_utf16().collect();
        let Ok(large) = Picture::new(w * FINER, h * FINER) else { return Written { w: 0, h: 0, ink: Vec::new() } };
        unsafe {
            let before = SelectObject(large.dc, self.handle.into());
            SetBkMode(large.dc, TRANSPARENT);
            SetTextColor(large.dc, COLORREF(0xffffff));
            let _ = TextOutW(large.dc, 0, foot * FINER - self.ascent, &letters);
            SelectObject(large.dc, before);
            let _ = GdiFlush();
        }
        let mut sums = vec![0u32; (w * h) as usize];
        for (y, row) in large.pixels().chunks_exact((w * FINER * 4) as usize).enumerate() {
            let sums = &mut sums[y / FINER as usize * w as usize..][..w as usize];
            for (sum, pixels) in sums.iter_mut().zip(row.chunks_exact((FINER * 4) as usize)) {
                *sum += pixels.iter().step_by(4).map(|ink| *ink as u32).sum::<u32>();
            }
        }
        Written { w, h, ink: sums.into_iter().map(|sum| (sum / (FINER * FINER) as u32) as u8).collect() }
    }

    pub fn width(&self, text: &str) -> i32 {
        let text: Vec<u16> = text.encode_utf16().collect();
        let mut size = SIZE::default();
        unsafe {
            self.with(|dc| {
                let _ = GetTextExtentPoint32W(dc, &text, &mut size);
            });
        }
        (size.cx + FINER - 1) / FINER
    }
}

impl Drop for Font {
    fn drop(&mut self) {
        unsafe {
            let _ = DeleteObject(self.handle.into());
        }
    }
}
