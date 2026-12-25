//! One compact row of icons in a small window that stays on top and takes neither the keyboard nor the focus: the bar
//! that asks what to capture (`pick.rs`) and the one shown while recording (`bar.rs`). What is in it is a `Row`.
use super::area::{px, Area};
use super::draw::{swapped, Canvas, EDGE};
use super::row::{draw_tip, Look, Press, Row, CORNER, TIP_CORNER};
use super::screen;
use std::panic::{catch_unwind, AssertUnwindSafe};
use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::{COLORREF, HWND, LPARAM, LRESULT, POINT, RECT, WPARAM};
use windows::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_ROUND, DWMWCP_ROUNDSMALL, DWM_WINDOW_CORNER_PREFERENCE};
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Input::KeyboardAndMouse::*;
use windows::Win32::UI::WindowsAndMessaging::*;

const WM_MOUSELEAVE: u32 = 0x02A3;
/// Someone who rests on an icon this long wants to know what it is.
const TIP_AFTER: u32 = 450;
const TIP_TIMER: usize = 2;
const MOVE_TIMER: usize = 3;

/// The window. It closes with the value, so that no way out leaves it on the screen.
pub struct Strip {
    state: Box<State>,
}

struct State {
    window: HWND,
    make: Box<dyn Fn(u32) -> Row>,
    row: Row,
    over: Option<usize>,
    down: Option<usize>,
    /// Where in the bar the user holds it while moving it.
    held: Option<(i32, i32)>,
    pressed: Option<Press>,
    tip: Option<Tip>,
    /// Pressed: whoever pressed it knows what it is.
    quiet: bool,
    /// Asked to stay out of pictures of the screen, and whether Windows can do that.
    left_out: Option<bool>,
    /// The place on a monitor for a bar that the user may move.
    home: Option<fn(Area, &Row) -> (i32, i32)>,
}

impl Strip {
    pub fn new(class: PCWSTR, title: PCWSTR, dpi: u32, home: Option<fn(Area, &Row) -> (i32, i32)>, make: impl Fn(u32) -> Row + 'static) -> Result<Self, String> {
        let row = make(dpi);
        unsafe {
            let window = open(class, title, Default::default(), None, procedure)?;
            let mut state = Box::new(State {
                window, make: Box::new(make), row, over: None, down: None, held: None, pressed: None, tip: None, quiet: false, left_out: None, home,
            });
            SetWindowLongPtrW(window, GWLP_USERDATA, &mut *state as *mut State as isize);
            state.fit(None);
            Ok(Self { state })
        }
    }

    pub fn size(&self) -> (i32, i32) {
        (self.state.row.w, self.state.row.h)
    }

    /// Bar and tooltips are seen, but are in no picture of the screen. False where Windows cannot do that; then there are
    /// no tooltips either.
    pub fn leave_out_of_pictures(&mut self) -> bool {
        let done = unsafe { SetWindowDisplayAffinity(self.state.window, WDA_EXCLUDEFROMCAPTURE) }.is_ok();
        self.state.left_out = Some(done);
        done
    }

    pub fn appear(&mut self, at: (i32, i32)) {
        unsafe {
            let _ = SetWindowPos(self.state.window, None, at.0, at.1, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
            let _ = ShowWindow(self.state.window, SW_SHOWNOACTIVATE);
            let _ = UpdateWindow(self.state.window);
        }
    }

    /// Something else in the bar. A longer or shorter one keeps its left end, so that the button that was just pressed
    /// stays under the pointer.
    pub fn change(&mut self, make: impl Fn(u32) -> Row + 'static) {
        let state = &mut self.state;
        state.make = Box::new(make);
        let before = state.row.w;
        state.row = (state.make)(state.row.dpi);
        if state.row.w == before {
            return state.repaint();
        }
        let mut now = RECT::default();
        unsafe {
            let _ = GetWindowRect(state.window, &mut now);
            let monitor = screen::monitor_at((now.left + before / 2, now.top)).0;
            state.fit(Some((now.left.min(monitor.right() - state.row.w).max(monitor.x), now.top)));
        }
    }

    pub fn pressed(&mut self) -> Option<Press> {
        self.state.pressed.take()
    }

    pub fn window(&self) -> HWND {
        self.state.window
    }
}

impl Drop for Strip {
    fn drop(&mut self) {
        self.state.tip = None;
        close(self.state.window);
    }
}

fn close(window: HWND) {
    unsafe {
        SetWindowLongPtrW(window, GWLP_USERDATA, 0);
        let _ = DestroyWindow(window);
    }
}

type Procedure = unsafe extern "system" fn(HWND, u32, WPARAM, LPARAM) -> LRESULT;

unsafe fn open(class: PCWSTR, title: PCWSTR, more: WINDOW_EX_STYLE, owner: Option<HWND>, procedure: Procedure) -> Result<HWND, String> {
    let instance = GetModuleHandleW(None).map_err(|error| error.message())?.into();
    RegisterClassW(&WNDCLASSW { lpfnWndProc: Some(procedure), hInstance: instance, lpszClassName: class, ..Default::default() });
    let kind = WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | more;
    CreateWindowExW(kind, class, title, WS_POPUP, 0, 0, 1, 1, owner, None, Some(instance), None).map_err(|error| error.message())
}

/// Windows 11 rounds the corners smoothly and adds a shadow; it only needs the colour of the line. Before, the window is
/// cut out, and the line is part of the picture.
unsafe fn round_corners(window: HWND, (w, h): (i32, i32), corner: i32, small: bool) {
    if screen::rounds_windows() {
        let round = if small { DWMWCP_ROUNDSMALL } else { DWMWCP_ROUND };
        let line = swapped(EDGE);
        let _ = DwmSetWindowAttribute(window, DWMWA_BORDER_COLOR, (&line as *const COLORREF).cast(), 4);
        let _ = DwmSetWindowAttribute(window, DWMWA_WINDOW_CORNER_PREFERENCE, (&round as *const DWM_WINDOW_CORNER_PREFERENCE).cast(), 4);
    } else {
        SetWindowRgn(window, Some(CreateRoundRectRgn(0, 0, w + 1, h + 1, 2 * corner, 2 * corner)), true);
    }
}

unsafe fn paint(window: HWND, canvas: &Canvas) {
    let mut about = PAINTSTRUCT::default();
    let target = BeginPaint(window, &mut about);
    let _ = BitBlt(target, 0, 0, canvas.picture.w, canvas.picture.h, Some(canvas.picture.dc), 0, 0, SRCCOPY);
    let _ = EndPaint(window, &about);
}

/// The name of the icon under the pointer, in a window of its own that lets every click through.
struct Tip {
    window: HWND,
    /// The window paints from it.
    picture: Box<Canvas>,
}

impl Tip {
    unsafe fn new(text: &str, dpi: u32, owner: HWND) -> Result<Self, String> {
        let picture = Box::new(draw_tip(text, dpi, !screen::rounds_windows())?);
        let window = open(w!("CluaizCaptureTip"), w!("Tooltip"), WS_EX_TRANSPARENT, Some(owner), tip_procedure)?;
        SetWindowLongPtrW(window, GWLP_USERDATA, &*picture as *const Canvas as isize);
        Ok(Self { window, picture })
    }
}

impl Drop for Tip {
    fn drop(&mut self) {
        close(self.window);
    }
}

unsafe extern "system" fn tip_procedure(window: HWND, message: u32, wide: WPARAM, long: LPARAM) -> LRESULT {
    let picture = GetWindowLongPtrW(window, GWLP_USERDATA) as *const Canvas;
    match message {
        WM_PAINT if !picture.is_null() => paint(window, &*picture),
        WM_ERASEBKGND => return LRESULT(1),
        WM_NCHITTEST => return LRESULT(HTTRANSPARENT as isize),
        _ => return DefWindowProcW(window, message, wide, long),
    }
    LRESULT(0)
}

impl State {
    /// Gives the window the size of the row.
    unsafe fn fit(&mut self, at: Option<(i32, i32)>) {
        let (w, h) = (self.row.w, self.row.h);
        let ((x, y), stay) = (at.unwrap_or_default(), if at.is_none() { SWP_NOMOVE } else { Default::default() });
        let _ = SetWindowPos(self.window, None, x, y, w, h, stay | SWP_NOZORDER | SWP_NOACTIVATE);
        round_corners(self.window, (w, h), px(CORNER, self.row.dpi), false);
        self.repaint();
    }

    fn repaint(&self) {
        let _ = unsafe { InvalidateRect(Some(self.window), None, false) };
    }

    unsafe fn resize(&mut self, dpi: u32, at: impl Fn(&Row) -> (i32, i32)) {
        self.hover(None);
        self.row = (self.make)(dpi);
        self.fit(Some(at(&self.row)));
    }

    /// Between the buttons, of a bar that the user may move.
    fn can_hold(&self, at: (i32, i32)) -> bool {
        self.home.is_some() && self.row.button_at(at).is_none()
    }

    unsafe fn follow(&self) {
        if let (Some(held), (x, y)) = (self.held, screen::pointer()) {
            let _ = SetWindowPos(self.window, None, x - held.0, y - held.1, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
        }
    }

    /// Ends a move: takes the scaling of the monitor it stands on now, round its middle, so that it stays there.
    unsafe fn let_go(&mut self) {
        let _ = KillTimer(Some(self.window), MOVE_TIMER);
        if self.held.take().is_none() {
            return;
        }
        let mut now = RECT::default();
        let _ = GetWindowRect(self.window, &mut now);
        let middle = ((now.left + now.right) / 2, (now.top + now.bottom) / 2);
        let dpi = screen::monitor_at(middle).1;
        if dpi != self.row.dpi {
            self.resize(dpi, |row| (middle.0 - row.w / 2, middle.1 - row.h / 2));
        }
    }

    unsafe fn on(&mut self, message: u32, wide: WPARAM, long: LPARAM) -> Option<LRESULT> {
        let window = self.window;
        let at = (long.0 as i16 as i32, (long.0 >> 16) as i16 as i32);
        match message {
            WM_PAINT => {
                let down = self.down.filter(|down| self.over == Some(*down));
                paint(window, &self.row.draw(self.over, down, !screen::rounds_windows()).ok()?);
            }
            WM_ERASEBKGND => return Some(LRESULT(1)),
            WM_MOUSEACTIVATE => return Some(LRESULT(MA_NOACTIVATE as isize)),
            WM_NCHITTEST => return Some(LRESULT(HTCLIENT as isize)),
            WM_SETCURSOR => {
                let (x, y) = screen::pointer();
                let mut point = POINT { x, y };
                let _ = ScreenToClient(window, &mut point);
                let shape = if self.can_hold((point.x, point.y)) { IDC_SIZEALL } else { IDC_ARROW };
                SetCursor(LoadCursorW(None, shape).ok());
                return Some(LRESULT(1));
            }
            // The bar moves itself: moved by Windows as if by a title, it would take the keyboard from the program behind.
            // A timer, because a window in the background may not hear of movements outside of it.
            WM_MOUSEMOVE if self.held.is_some() => self.follow(),
            WM_TIMER if wide.0 == MOVE_TIMER => {
                self.follow();
                let button = if GetSystemMetrics(SM_SWAPBUTTON) != 0 { VK_RBUTTON } else { VK_LBUTTON };
                if GetAsyncKeyState(button.0 as i32) >= 0 {
                    self.let_go();
                }
            }
            WM_MOUSEMOVE => {
                self.hover(self.row.button_at(at));
                let mut leave = TRACKMOUSEEVENT { cbSize: std::mem::size_of::<TRACKMOUSEEVENT>() as u32, dwFlags: TME_LEAVE, hwndTrack: window, dwHoverTime: 0 };
                let _ = TrackMouseEvent(&mut leave);
            }
            WM_MOUSELEAVE => self.hover(None),
            WM_TIMER if wide.0 == TIP_TIMER => {
                let _ = KillTimer(Some(window), TIP_TIMER);
                self.show_tip();
            }
            WM_LBUTTONDOWN => {
                SetCapture(window);
                if self.can_hold(at) {
                    self.held = Some(at);
                    SetTimer(Some(window), MOVE_TIMER, 10, None);
                }
                self.down = self.row.button_at(at).filter(|i| self.row.buttons[*i].look != Look::Off);
                if self.down.is_some() {
                    self.quiet = true;
                    self.tip = None;
                }
                self.repaint();
            }
            // Pressed and let go on the same button; whoever moves away has changed their mind.
            WM_LBUTTONUP => {
                let _ = ReleaseCapture();
                self.follow();
                self.let_go();
                if let Some(down) = self.down.take().filter(|down| self.row.button_at(at) == Some(*down)) {
                    self.pressed = Some(self.row.buttons[down].means);
                }
                self.repaint();
            }
            WM_CLOSE => self.pressed = Some(Press::Close),
            // Moved to a monitor with another scaling. In the hand of the user it keeps its size until it is let go:
            // at the edge between two monitors a new size could bring it back to the first, again and again.
            WM_DPICHANGED if self.held.is_some() => {}
            WM_DPICHANGED => {
                let to = *(long.0 as *const RECT);
                self.resize(wide.0 as u32 & 0xffff, |_| (to.left, to.top));
            }
            // Its monitor may be gone or smaller. A bar with a place of its own goes back there, on a monitor that is
            // there; the one of a recording moves only as far as it must.
            WM_DISPLAYCHANGE => {
                if let Some(home) = self.home {
                    let (monitor, dpi) = screen::monitor_at(screen::pointer());
                    self.resize(dpi, |row| home(monitor, row));
                } else {
                    let mut now = RECT::default();
                    let _ = GetWindowRect(window, &mut now);
                    let (monitor, dpi) = screen::monitor_at(((now.left + now.right) / 2, (now.top + now.bottom) / 2));
                    self.resize(dpi, |row| {
                        let place = Area::new(now.left, now.top, row.w, row.h).inside(monitor);
                        (place.x, place.y)
                    });
                }
            }
            _ => return None,
        }
        Some(LRESULT(0))
    }

    unsafe fn hover(&mut self, over: Option<usize>) {
        if self.over == over {
            return;
        }
        self.over = over;
        self.quiet = false;
        self.repaint();
        let _ = KillTimer(Some(self.window), TIP_TIMER);
        // From one icon to the next the names follow at once.
        if self.tip.take().is_some() && over.is_some() {
            self.show_tip();
        } else if over.is_some() {
            SetTimer(Some(self.window), TIP_TIMER, TIP_AFTER, None);
        }
    }

    unsafe fn show_tip(&mut self) {
        let Some(button) = self.over.and_then(|over| self.row.buttons.get(over)) else { return };
        if self.quiet || self.left_out == Some(false) {
            return;
        }
        let dpi = self.row.dpi;
        let Ok(tip) = Tip::new(&button.tip, dpi, self.window) else { return };
        if self.left_out.is_some() && SetWindowDisplayAffinity(tip.window, WDA_EXCLUDEFROMCAPTURE).is_err() {
            return;
        }
        let (w, h) = (tip.picture.picture.w, tip.picture.picture.h);
        let mut bar = RECT::default();
        let _ = GetWindowRect(self.window, &mut bar);
        let monitor = screen::monitor_at(((bar.left + bar.right) / 2, (bar.top + bar.bottom) / 2)).0;
        let gap = px(6, dpi);
        let first = monitor.x + gap;
        let x = (bar.left + button.place.x + (button.place.w - w) / 2).clamp(first, (monitor.right() - w - gap).max(first));
        let y = if bar.bottom + gap + h <= monitor.bottom() { bar.bottom + gap } else { bar.top - gap - h };
        let _ = SetWindowPos(tip.window, None, x, y, w, h, SWP_NOZORDER | SWP_NOACTIVATE);
        round_corners(tip.window, (w, h), px(TIP_CORNER, dpi), true);
        let _ = ShowWindow(tip.window, SW_SHOWNOACTIVATE);
        let _ = UpdateWindow(tip.window);
        self.tip = Some(tip);
    }
}

unsafe extern "system" fn procedure(window: HWND, message: u32, wide: WPARAM, long: LPARAM) -> LRESULT {
    let state = GetWindowLongPtrW(window, GWLP_USERDATA) as *mut State;
    if !state.is_null() {
        // A panic must not cross into Windows: it would end the whole App.
        match catch_unwind(AssertUnwindSafe(|| (*state).on(message, wide, long))) {
            Ok(Some(answer)) => return answer,
            Ok(None) => {}
            Err(_) => (*state).pressed = Some(Press::Close),
        }
    }
    DefWindowProcW(window, message, wide, long)
}
