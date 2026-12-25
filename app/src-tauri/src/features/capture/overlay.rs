//! The frozen screen on which the user draws an area or a free form, or clicks a window.
//!
//! `shown` always holds what the window shows. A movement of the pointer changes only the pixels that look different
//! afterwards, there and then in the window, so drawing stays smooth on large monitors.
use super::area::{px, Area};
use super::draw::{Canvas, Font, Written, PAPER};
use super::hint::Hint;
use super::lasso::Lasso;
use super::screen::{self, Picture};
use super::{Mode, Running};
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::time::{Duration, Instant};
use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, RECT, WPARAM};
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Input::KeyboardAndMouse::*;
use windows::Win32::UI::WindowsAndMessaging::*;

/// Less than this in both directions is a click and not an area.
const CLICK: i32 = 4;
/// A free form with less inside than a square of this side (at 100 %) was not meant.
const FORM: i32 = 8;
/// Someone who walked away gets the screen back.
const FORGOTTEN: Duration = Duration::from_secs(120);
/// How dark everything else becomes, of 255.
const DARKER: u8 = 110;

pub struct Chosen {
    /// In screen pixels.
    pub area: Area,
    /// What `picture` shows.
    pub screen: Area,
    pub picture: Picture,
    /// For a free form: how much of each pixel of `area` is inside, 0 to 255.
    pub shape: Option<Vec<u8>>,
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Now {
    Choosing,
    Done(Area),
    Cancelled,
}

/// The state of the selection, without its window. All places are counted from the upper left of all monitors.
pub struct Overlay {
    mode: Mode,
    picture: Picture,
    dark: Picture,
    pub shown: Canvas,
    all: Area,
    monitors: Vec<Area>,
    /// The windows of the frozen picture, the front one first.
    windows: Vec<Area>,
    smallest: i32,
    from: Option<(i32, i32)>,
    /// What letting go or a click would take; it is marked.
    area: Option<Area>,
    /// Its size in words, and where they stand.
    label: Option<(Area, Written)>,
    lasso: Lasso,
    shape: Option<Vec<u8>>,
    hint: Hint,
    dpi: u32,
    font: Font,
    pub now: Now,
}

/// Lets the user choose; `Screen` takes the monitor at `at` without asking. `None` when cancelled. The program the user
/// came from has the keyboard again when this returns.
pub fn choose(running: &Running, mode: Mode, at: (i32, i32), smallest: i32) -> Result<Option<Chosen>, String> {
    let here = screen::monitor_at(at);
    let screen = if mode == Mode::Screen { here.0 } else { screen::whole() };
    // The bar was there a moment ago.
    screen::settle();
    let picture = Picture::of_screen(screen)?;
    if picture.is_black() {
        return Err("Windows gave an empty picture of the screen. Unlock the screen or close a window that asks for permission, then try again.".into());
    }
    if mode == Mode::Screen {
        return Ok(Some(Chosen { area: screen, screen, picture, shape: None }));
    }
    let inside = |area: Area| area.moved(-screen.x, -screen.y).clip(Area::new(0, 0, screen.w, screen.h));
    let windows = screen::windows().into_iter().filter_map(inside).collect();
    let monitors = screen::monitors().into_iter().filter_map(|(monitor, _)| inside(monitor)).collect();
    let (monitor, dpi) = screen::monitor_at(screen::pointer());
    let _before = screen::Before::now();
    let mut overlay = Overlay::new(mode, picture, windows, monitors, (monitor.moved(-screen.x, -screen.y), dpi), smallest)?;
    if mode == Mode::Window {
        let (x, y) = screen::pointer();
        overlay.moved((x - screen.x, y - screen.y));
    }
    ask(running, &mut overlay, screen)?;
    Ok(match overlay.now {
        Now::Done(area) => Some(Chosen { area: area.moved(screen.x, screen.y), screen, picture: overlay.picture, shape: overlay.shape }),
        _ => None,
    })
}

fn is_drawn(area: &Area) -> bool {
    area.w >= CLICK || area.h >= CLICK
}

impl Overlay {
    /// `here` is the monitor for the hint, and the scaling for everything written.
    pub fn new(mode: Mode, picture: Picture, windows: Vec<Area>, monitors: Vec<Area>, here: (Area, u32), smallest: i32) -> Result<Self, String> {
        let (w, h) = (picture.w, picture.h);
        let dark = Picture::new(w, h)?;
        let black = Picture::new(1, 1)?;
        let darken = BLENDFUNCTION { BlendOp: AC_SRC_OVER as u8, SourceConstantAlpha: DARKER, ..Default::default() };
        unsafe {
            let _ = BitBlt(dark.dc, 0, 0, w, h, Some(picture.dc), 0, 0, SRCCOPY);
            let _ = AlphaBlend(dark.dc, 0, 0, w, h, black.dc, 0, 0, 1, 1, darken);
        }
        let dpi = here.1;
        // Only the free form needs its two maps of the whole screen.
        let (lw, lh) = if mode == Mode::Free { (w, h) } else { (0, 0) };
        let mut overlay = Self {
            mode, picture, dark, shown: Canvas::new(w, h)?, all: Area::new(0, 0, w, h), monitors, windows, smallest, from: None, area: None,
            label: None, lasso: Lasso::new(lw, lh, px(2, dpi) as f32 / 2.0), shape: None, hint: Hint::new(mode, here.0, dpi), dpi,
            font: Font::new(12, true, dpi), now: Now::Choosing,
        };
        overlay.compose(overlay.all);
        Ok(overlay)
    }

    fn monitor_of(&self, at: (i32, i32)) -> Area {
        self.monitors.iter().copied().find(|monitor| monitor.contains(at)).unwrap_or(self.all)
    }

    /// The button went down, or Space was pressed. Like `moved` and `finish` it gives the places that changed.
    pub fn start(&mut self, at: (i32, i32)) -> Vec<Area> {
        self.from = Some(at);
        if self.mode == Mode::Window {
            return self.moved(at);
        }
        self.compose(self.hint.place);
        let mut changed = self.moved(at);
        changed.push(self.hint.place);
        changed
    }

    pub fn moved(&mut self, at: (i32, i32)) -> Vec<Area> {
        match (self.mode, self.from) {
            (Mode::Window, _) => {
                let over = self.windows.iter().copied().find(|window| window.contains(at));
                self.mark(Some(over.unwrap_or_else(|| self.monitor_of(at))))
            }
            (Mode::Area, Some(from)) => self.mark(Area::between(from, at).clip(self.all).filter(is_drawn)),
            (Mode::Free, Some(_)) => self.draw_on(at),
            _ => Vec::new(),
        }
    }

    /// The button was let go. Too small a movement is no choice: everything is as before it.
    pub fn finish(&mut self, at: (i32, i32)) -> Vec<Area> {
        let Some(from) = self.from.take() else { return Vec::new() };
        let mut changed = Vec::new();
        match self.mode {
            Mode::Free => {
                changed = self.draw_on(at);
                let (bounds, shape) = (self.lasso.bounds(), self.lasso.shape());
                let inside: u64 = shape.iter().map(|part| *part as u64).sum();
                if inside >= 255 * px(FORM, self.dpi).pow(2) as u64 {
                    self.shape = Some(shape);
                    self.now = Now::Done(bounds);
                    return changed;
                }
                self.lasso.clear();
                let drawn = bounds.grow(px(4, self.dpi) + 2);
                self.compose(drawn);
                changed.push(drawn);
            }
            Mode::Area => match Area::between(from, at).clip(self.all).filter(is_drawn) {
                Some(area) => {
                    self.now = Now::Done(area.at_least(self.smallest, self.all));
                    return changed;
                }
                None => changed = self.mark(None),
            },
            _ => {
                if let Some(area) = self.area {
                    self.now = Now::Done(area.at_least(self.smallest, self.all));
                }
                return changed;
            }
        }
        self.compose(self.hint.place);
        changed.push(self.hint.place);
        changed
    }

    fn draw_on(&mut self, at: (i32, i32)) -> Vec<Area> {
        let spans = self.lasso.add(at);
        unsafe {
            let _ = GdiFlush();
        }
        self.lasso.paint(&spans, self.picture.pixels(), self.dark.pixels(), PAPER, self.shown.picture.pixels_mut());
        // Some rows at a time: one rectangle round a long slanting line would be mostly unchanged.
        spans
            .chunks(16)
            .map(|rows| {
                let (from, to) = rows.iter().fold((i32::MAX, 0), |(from, to), row| (from.min(row.from), to.max(row.to)));
                Area::new(from, rows[0].y, to - from, rows[rows.len() - 1].y + 1 - rows[0].y)
            })
            .collect()
    }

    fn line(&self) -> i32 {
        px(2, self.dpi)
    }

    /// The marked area with its line, which stands inside where the area touches the edge of the screen.
    fn frame(&self, area: Area) -> Area {
        area.grow(self.line()).clip(self.all).unwrap_or(area)
    }

    /// With the thin dark edge that shows the line on a white page.
    fn edge(&self, area: Area) -> Area {
        let frame = self.frame(area);
        frame.grow(px(1, self.dpi)).clip(self.all).unwrap_or(frame)
    }

    fn mark(&mut self, area: Option<Area>) -> Vec<Area> {
        if area == self.area {
            return Vec::new();
        }
        // Well inside both the old and the new area nothing changes.
        let line = self.line();
        let same = self.area.zip(area).and_then(|(old, new)| old.grow(-line).clip(new.grow(-line)));
        let frames = [self.area, area].into_iter().flatten().map(|area| self.edge(area));
        let mut changed: Vec<Area> = frames.flat_map(|frame| frame.without(same)).collect();
        changed.extend(self.label.take().map(|(place, _)| place));
        self.area = area;
        self.label = area.map(|area| self.label_of(area));
        changed.extend(self.label.as_ref().map(|(place, _)| *place));
        for part in &changed {
            self.compose(*part);
        }
        changed
    }

    /// Below the right corner of the area, or inside when there is no room below on that monitor.
    fn label_of(&self, area: Area) -> (Area, Written) {
        let words = self.font.write(&format!("{} × {}", area.w, area.h));
        let monitor = self.monitor_of((area.right() - 1, area.bottom() - 1));
        let (w, h, gap) = (words.w + px(18, self.dpi), px(26, self.dpi), px(8, self.dpi));
        let below = area.bottom() + gap;
        let y = if below + h <= monitor.bottom() { below } else { area.bottom() - gap - h };
        (Area::new((area.right() - w).max(monitor.x), y, w, h), words)
    }

    /// Draws one part again, whatever is in it. For the free form only what has no line yet.
    fn compose(&mut self, part: Area) {
        let Some(part) = part.clip(self.all) else { return };
        let to = self.shown.picture.dc;
        self.shown.only(part);
        let copy = |from: HDC, area: Area| unsafe {
            let _ = BitBlt(to, area.x, area.y, area.w, area.h, Some(from), area.x, area.y, SRCCOPY);
        };
        copy(self.dark.dc, part);
        if let Some(area) = self.area {
            if let Some(bright) = area.clip(part) {
                copy(self.picture.dc, bright);
            }
            let (frame, edge) = (self.frame(area), self.edge(area));
            for side in edge.without(Some(frame)) {
                self.shown.round(side, 0, 0, 120);
            }
            for side in frame.without(Some(frame.grow(-self.line()))) {
                self.shown.round(side, 0, PAPER, 255);
            }
        }
        if let Some((label, words)) = self.label.as_ref().filter(|(label, _)| label.clip(part).is_some()) {
            self.shown.surface(*label, px(6, self.dpi), self.dpi);
            self.shown.text(words, label.x + px(9, self.dpi), label.y + label.h / 2, PAPER);
        }
        if (self.from.is_none() || self.mode == Mode::Window) && self.hint.place.clip(part).is_some() {
            self.hint.draw(&mut self.shown);
        }
    }
}

/// The overlay in its window, with what the window needs besides.
struct Asked<'a> {
    running: &'a Running,
    overlay: &'a mut Overlay,
    screen: Area,
    last_input: Instant,
}

fn ask(running: &Running, overlay: &mut Overlay, screen: Area) -> Result<(), String> {
    let mut asked = Asked { running, overlay, screen, last_input: Instant::now() };
    unsafe {
        let window = Window::open(&mut asked)?;
        let mut message = MSG::default();
        while asked.overlay.now == Now::Choosing && GetMessageW(&mut message, None, 0, 0).as_bool() {
            let _ = TranslateMessage(&message);
            DispatchMessageW(&message);
        }
        drop(window);
    }
    Ok(())
}

impl Asked<'_> {
    fn pointer(&self) -> (i32, i32) {
        let (x, y) = screen::pointer();
        (x - self.screen.x, y - self.screen.y)
    }

    unsafe fn on(&mut self, window: HWND, message: u32, wide: WPARAM, long: LPARAM) -> Option<LRESULT> {
        // Where the pointer was when this happened; by now it may be further on.
        let at = (long.0 as i16 as i32, (long.0 >> 16) as i16 as i32);
        let mut changed = Vec::new();
        match message {
            WM_PAINT => {
                let mut about = PAINTSTRUCT::default();
                let target = BeginPaint(window, &mut about);
                let r = about.rcPaint;
                // Windows copies only the changed places inside this rectangle.
                let _ = BitBlt(target, r.left, r.top, r.right - r.left, r.bottom - r.top, Some(self.overlay.shown.picture.dc), r.left, r.top, SRCCOPY);
                let _ = EndPaint(window, &about);
            }
            WM_ERASEBKGND => return Some(LRESULT(1)),
            WM_SETCURSOR => {
                let shape = if self.overlay.mode == Mode::Window { IDC_ARROW } else { IDC_CROSS };
                SetCursor(LoadCursorW(None, shape).ok());
                return Some(LRESULT(1));
            }
            WM_TIMER => {
                if self.running.asked_to_end() || self.last_input.elapsed() > FORGOTTEN {
                    self.overlay.now = Now::Cancelled;
                }
            }
            WM_LBUTTONDOWN => {
                SetCapture(window);
                changed = self.overlay.start(at);
            }
            WM_MOUSEMOVE => {
                self.last_input = Instant::now();
                changed = self.overlay.moved(at);
            }
            WM_LBUTTONUP => {
                let _ = ReleaseCapture();
                changed = self.overlay.finish(at);
            }
            WM_KEYDOWN => changed = self.key(VIRTUAL_KEY(wide.0 as u16)),
            // The picture no longer fits the screen after a monitor came, went or changed.
            WM_RBUTTONUP | WM_CLOSE | WM_DISPLAYCHANGE => self.overlay.now = Now::Cancelled,
            _ => return None,
        }
        for area in changed {
            let part = RECT { left: area.x, top: area.y, right: area.right(), bottom: area.bottom() };
            let _ = InvalidateRect(Some(window), Some(&part), false);
        }
        Some(LRESULT(0))
    }

    unsafe fn key(&mut self, key: VIRTUAL_KEY) -> Vec<Area> {
        self.last_input = Instant::now();
        let step = if GetKeyState(VK_CONTROL.0 as i32) < 0 { 1 } else { px(10, self.overlay.dpi) };
        let go = |x: i32, y: i32| {
            let (px, py) = screen::pointer();
            let _ = SetCursorPos(px + x * step, py + y * step);
        };
        let at = self.pointer();
        match key {
            VK_ESCAPE => self.overlay.now = Now::Cancelled,
            VK_LEFT => go(-1, 0),
            VK_RIGHT => go(1, 0),
            VK_UP => go(0, -1),
            VK_DOWN => go(0, 1),
            VK_SPACE | VK_RETURN if self.overlay.from.is_some() => return self.overlay.finish(at),
            VK_SPACE => {
                let mut changed = self.overlay.start(at);
                if self.overlay.mode == Mode::Window {
                    changed.extend(self.overlay.finish(at));
                }
                return changed;
            }
            VK_RETURN => self.overlay.now = Now::Done(screen::monitor_at(screen::pointer()).0.moved(-self.screen.x, -self.screen.y)),
            _ => {}
        }
        Vec::new()
    }
}

/// Closes with the value, so that no way out leaves it on the screen.
struct Window(HWND);

impl Window {
    unsafe fn open(asked: &mut Asked) -> Result<Self, String> {
        let class: PCWSTR = w!("CluaizCaptureArea");
        let instance = GetModuleHandleW(None).map_err(|error| error.message())?.into();
        RegisterClassW(&WNDCLASSW { lpfnWndProc: Some(procedure), hInstance: instance, lpszClassName: class, ..Default::default() });
        let place = asked.screen;
        let window = CreateWindowExW(
            WS_EX_TOPMOST | WS_EX_TOOLWINDOW, class, w!("Select an area"), WS_POPUP,
            place.x, place.y, place.w, place.h, None, None, Some(instance), None,
        )
        .map_err(|error| error.message())?;
        SetWindowLongPtrW(window, GWLP_USERDATA, asked as *mut Asked as isize);
        SetTimer(Some(window), 1, 100, None);
        let _ = ShowWindow(window, SW_SHOW);
        let _ = SetForegroundWindow(window);
        let _ = SetFocus(Some(window));
        Ok(Self(window))
    }
}

impl Drop for Window {
    fn drop(&mut self) {
        unsafe {
            SetWindowLongPtrW(self.0, GWLP_USERDATA, 0);
            let _ = DestroyWindow(self.0);
        }
    }
}

unsafe extern "system" fn procedure(window: HWND, message: u32, wide: WPARAM, long: LPARAM) -> LRESULT {
    let asked = GetWindowLongPtrW(window, GWLP_USERDATA) as *mut Asked;
    if !asked.is_null() {
        // A panic must not cross into Windows: it would end the whole App.
        match catch_unwind(AssertUnwindSafe(|| (*asked).on(window, message, wide, long))) {
            Ok(Some(answer)) => return answer,
            Ok(None) => {}
            Err(_) => (*asked).overlay.now = Now::Cancelled,
        }
    }
    DefWindowProcW(window, message, wide, long)
}
