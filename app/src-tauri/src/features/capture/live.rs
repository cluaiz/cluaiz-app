//! Tests on a real desktop: they show windows, move the pointer and press buttons, so they run only when asked for,
//! in a signed-in session nobody uses: `cargo test --lib capture::live -- --ignored --test-threads=1`.
//! `CAPTURE_TEST_OUT` names a folder for the results, to open them with other programs.
use super::area::Area;
use super::screen::{self, Session};
use super::look::choice;
use super::microphone::{clock, Listen, News, Reason};
use super::recorder::{Event, Voice};
use super::row::{Mic, Press, Row};
use super::sound::{tests::tone, RATE};
use super::{bar, pick, Mode, Running, Signal, Take};
use std::panic::{catch_unwind, resume_unwind, AssertUnwindSafe};
use std::sync::{mpsc, Arc};
use std::time::{Duration, Instant};
use windows::core::w;
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::Graphics::Imaging::*;
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_INPROC_SERVER};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::Input::KeyboardAndMouse::*;
use windows::Win32::UI::Shell::SHCreateMemStream;
use windows::Win32::UI::WindowsAndMessaging::*;

pub const APP: u32 = 0x3366cc;

/// Blue, green, red of the pattern at a screen pixel: every place looks different.
fn pattern(x: i32, y: i32) -> [u8; 3] {
    [x as u8, y as u8, ((x >> 8 & 15) | (y >> 8 & 15) << 4) as u8]
}

unsafe extern "system" fn paint(window: HWND, message: u32, wide: WPARAM, long: LPARAM) -> LRESULT {
    if message != WM_PAINT {
        return DefWindowProcW(window, message, wide, long);
    }
    let mut about = PAINTSTRUCT::default();
    let dc = BeginPaint(window, &mut about);
    let mut place = Default::default();
    let _ = GetWindowRect(window, &mut place);
    let (w, h) = (place.right - place.left, place.bottom - place.top);
    let mut picture = screen::Picture::new(w, h).unwrap();
    let app = GetWindowLongPtrW(window, GWLP_USERDATA) == 1;
    for (i, pixel) in picture.pixels_mut().chunks_exact_mut(4).enumerate() {
        let (x, y) = (place.left + i as i32 % w, place.top + i as i32 / w);
        pixel[..3].copy_from_slice(&if app { [APP as u8, (APP >> 8) as u8, (APP >> 16) as u8] } else { pattern(x, y) });
    }
    let _ = BitBlt(dc, 0, 0, w, h, Some(picture.dc), 0, 0, SRCCOPY);
    let _ = EndPaint(window, &about);
    LRESULT(0)
}

/// A window on its own thread that answers messages, as the App's does.
pub struct TestWindow(pub isize);

impl TestWindow {
    pub fn open(place: Area, app: bool) -> Self {
        let (send, receive) = mpsc::channel();
        std::thread::spawn(move || unsafe {
            let _session = Session::start().unwrap();
            let instance = GetModuleHandleW(None).unwrap().into();
            RegisterClassW(&WNDCLASSW { lpfnWndProc: Some(paint), hInstance: instance, lpszClassName: w!("CaptureTest"), hCursor: LoadCursorW(None, IDC_ARROW).unwrap(), ..Default::default() });
            let window = CreateWindowExW(
                WS_EX_TOOLWINDOW, w!("CaptureTest"), w!("Test"), WS_POPUP, place.x, place.y, place.w, place.h,
                None, None, Some(instance), None,
            )
            .unwrap();
            SetWindowLongPtrW(window, GWLP_USERDATA, app as isize);
            let _ = ShowWindow(window, SW_SHOW);
            let _ = SetForegroundWindow(window);
            let _ = UpdateWindow(window);
            send.send(window.0 as isize).unwrap();
            let mut message = MSG::default();
            while GetMessageW(&mut message, None, 0, 0).as_bool() {
                DispatchMessageW(&message);
            }
        });
        let window = Self(receive.recv().unwrap());
        std::thread::sleep(Duration::from_millis(400));
        window
    }
    pub fn visible(&self) -> bool {
        unsafe { IsWindowVisible(HWND(self.0 as *mut _)).as_bool() }
    }
}

impl Drop for TestWindow {
    fn drop(&mut self) {
        unsafe {
            let _ = PostMessageW(Some(HWND(self.0 as *mut _)), WM_CLOSE, WPARAM(0), LPARAM(0));
        }
        std::thread::sleep(Duration::from_millis(200));
    }
}

pub fn pause(milliseconds: u64) {
    std::thread::sleep(Duration::from_millis(milliseconds));
}

pub fn mouse(flags: MOUSE_EVENT_FLAGS) {
    let input = INPUT { r#type: INPUT_MOUSE, Anonymous: INPUT_0 { mi: MOUSEINPUT { dwFlags: flags, ..Default::default() } } };
    assert_eq!(unsafe { SendInput(&[input], std::mem::size_of::<INPUT>() as i32) }, 1);
    pause(60);
}

pub fn press(key: VIRTUAL_KEY) {
    for flags in [KEYBD_EVENT_FLAGS(0), KEYEVENTF_KEYUP] {
        let input = INPUT { r#type: INPUT_KEYBOARD, Anonymous: INPUT_0 { ki: KEYBDINPUT { wVk: key, dwFlags: flags, ..Default::default() } } };
        assert_eq!(unsafe { SendInput(&[input], std::mem::size_of::<INPUT>() as i32) }, 1);
    }
    pause(60);
}

pub fn point(x: i32, y: i32) {
    unsafe { SetCursorPos(x, y).unwrap() };
    pause(60);
}

pub fn drag(area: Area) {
    point(area.x, area.y);
    mouse(MOUSEEVENTF_LEFTDOWN);
    point(area.x + area.w / 2, area.y + area.h / 3);
    point(area.right() - 1, area.bottom() - 1);
    mouse(MOUSEEVENTF_LEFTUP);
}

fn selection_window() -> Option<HWND> {
    unsafe { FindWindowW(w!("CluaizCaptureArea"), None).ok() }
}

pub fn wait_for_selection() {
    let start = Instant::now();
    while selection_window().is_none() {
        assert!(start.elapsed() < Duration::from_secs(5), "the selection did not open");
        pause(20);
    }
    println!("selection open after {} ms", start.elapsed().as_millis());
    pause(200);
}

pub fn keep(name: &str, bytes: &[u8]) {
    if let Ok(folder) = std::env::var("CAPTURE_TEST_OUT") {
        std::fs::write(std::path::Path::new(&folder).join(name), bytes).unwrap();
    }
}

fn picture_of_screen(whole: Area, name: &str) {
    let shown = screen::Picture::of_screen(whole).unwrap();
    let all = super::area::crop_bgr(shown.pixels(), whole.w, Area::new(0, 0, whole.w, whole.h));
    keep(name, &super::picture::png(&all, whole.w, whole.h).unwrap());
}

type Shot = Result<Option<(Vec<u8>, i32, i32)>, String>;

/// Runs a screenshot of `app` on its own thread while `user` acts.
fn shoot(app: &TestWindow, mode: Mode, signal: &Arc<Signal>, user: impl FnOnce()) -> Shot {
    let running: Running = signal.begin().unwrap();
    let window = app.0;
    let capture = std::thread::spawn(move || super::screenshot(Some(window), mode, screen::pointer(), &running));
    wait_for_selection();
    assert!(app.visible(), "the App stays where it is");
    user();
    let result = capture.join().unwrap();
    assert!(selection_window().is_none(), "nothing stays on the screen");
    assert!(app.visible());
    assert!(signal.begin().is_ok(), "the next capture may start");
    result
}

fn decode(png: &[u8]) -> (u32, u32, Vec<u8>) {
    unsafe {
        let factory: IWICImagingFactory = CoCreateInstance(&CLSID_WICImagingFactory, None, CLSCTX_INPROC_SERVER).unwrap();
        let stream = SHCreateMemStream(Some(png)).unwrap();
        let decoder = factory.CreateDecoderFromStream(&stream, std::ptr::null(), WICDecodeMetadataCacheOnLoad).unwrap();
        let frame = decoder.GetFrame(0).unwrap();
        let picture = WICConvertBitmapSource(&GUID_WICPixelFormat24bppBGR, &frame).unwrap();
        let (mut w, mut h) = (0, 0);
        picture.GetSize(&mut w, &mut h).unwrap();
        let mut pixels = vec![0; (w * h * 3) as usize];
        picture.CopyPixels(std::ptr::null(), w * 3, &mut pixels).unwrap();
        (w, h, pixels)
    }
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn a_screenshot_has_exactly_the_chosen_pixels_on_every_monitor() {
    let _session = Session::start().unwrap();
    let whole = screen::whole();
    let monitors = screen::monitors();
    println!("whole {whole:?}, monitors {monitors:?}");
    let mut areas: Vec<(String, Area)> = monitors
        .iter()
        .enumerate()
        .map(|(i, (m, dpi))| (format!("monitor{i}-{}", dpi * 100 / 96), Area::new(m.x + m.w / 3 + 1, m.y + m.h / 3 + 1, 301, 203)))
        .collect();
    if let [(a, _), (b, _), ..] = monitors[..] {
        let (left, right) = if a.x < b.x { (a, b) } else { (b, a) };
        assert_eq!(left.right(), right.x);
        areas.push(("across".into(), Area::new(right.x - 150, left.y.max(right.y) + 200, 300, 200)));
    }
    for (name, area) in areas {
        let app = TestWindow::open(area.grow(60), true);
        let _front = TestWindow::open(area.grow(40), false);
        let signal = Arc::new(Signal::default());
        let (png, w, h) = shoot(&app, Mode::Area, &signal, || {
            if name.starts_with("monitor0") {
                picture_of_screen(whole, "selection-open.png");
            }
            // A photo of the selection while the user draws.
            point(area.x, area.y);
            mouse(MOUSEEVENTF_LEFTDOWN);
            point(area.right() - 1, area.bottom() - 1);
            pause(200);
            if name.starts_with("monitor0") {
                picture_of_screen(whole, "selection-drawing.png");
            }
            mouse(MOUSEEVENTF_LEFTUP);
        })
        .unwrap()
        .expect("a picture");
        keep(&format!("shot-{name}.png"), &png);
        assert_eq!((w, h), (area.w, area.h));
        let (pw, ph, pixels) = decode(&png);
        assert_eq!((pw as i32, ph as i32), (w, h));
        for (i, pixel) in pixels.chunks_exact(3).enumerate() {
            let (x, y) = (area.x + i as i32 % w, area.y + i as i32 / w);
            assert_eq!(pixel, pattern(x, y), "{name}: pixel {x},{y}");
        }
        println!("{name}: {area:?} exact, {} bytes", png.len());
    }
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn the_app_can_be_captured_like_any_other_program() {
    let _session = Session::start().unwrap();
    let area = Area::new(200, 200, 120, 80);
    let app = TestWindow::open(area.grow(30), true);
    let (png, ..) = shoot(&app, Mode::Area, &Arc::default(), || drag(area)).unwrap().expect("a picture");
    assert!(decode(&png).2.chunks_exact(3).all(|pixel| pixel == [0xcc, 0x66, 0x33]));
    assert_eq!(unsafe { GetForegroundWindow() }.0 as isize, app.0, "the App shows what was captured");
}

fn click() {
    mouse(MOUSEEVENTF_LEFTDOWN);
    mouse(MOUSEEVENTF_LEFTUP);
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn a_click_takes_the_window_under_the_pointer() {
    let _session = Session::start().unwrap();
    let (back, front) = (Area::new(100, 100, 700, 500), Area::new(300, 200, 260, 180));
    let app = TestWindow::open(back, true);
    let _front = TestWindow::open(front, false);
    for (at, wanted) in [((400, 300), front), ((150, 150), back)] {
        let (_, w, h) = shoot(&app, Mode::Window, &Arc::default(), || {
            point(at.0, at.1);
            pause(150);
            picture_of_screen(screen::whole(), &format!("selection-window-{}.png", wanted.w));
            click();
        })
        .unwrap()
        .expect("a picture");
        assert_eq!((w, h), (wanted.w, wanted.h));
    }
}

/// Opens the bar on its own thread while `user` acts.
fn ask(record: bool, signal: &Arc<Signal>, user: impl FnOnce(HWND)) -> Option<((Take, Mode), (i32, i32))> {
    ask_with_sound(record, true, signal, user).0.map(|(choice, at, _)| (choice, at))
}

type Asked = Option<((Take, Mode), (i32, i32), bool)>;

/// Also gives the choice for the microphone, and what the page was told about it.
fn ask_with_sound(record: bool, sound: bool, signal: &Arc<Signal>, user: impl FnOnce(HWND)) -> (Asked, Vec<bool>) {
    let running = signal.begin().unwrap();
    let asking = std::thread::spawn(move || {
        let _session = Session::start().unwrap();
        let told = std::cell::RefCell::new(Vec::new());
        let offer = pick::Offer { record, seconds: Some(40.0) };
        let choice = pick::choose(&running, offer, sound, &|on| told.borrow_mut().push(on)).unwrap();
        (choice.map(|(choice, at)| ((choice.take, choice.mode), at, choice.microphone)), told.into_inner())
    });
    let find = || unsafe { FindWindowW(w!("CluaizCaptureChoice"), None).ok() };
    let start = Instant::now();
    while find().is_none() {
        assert!(start.elapsed() < Duration::from_secs(5), "the bar did not open");
        pause(20);
    }
    pause(200);
    // A failed check in `user` must not leave its bar to the next test.
    let user = catch_unwind(AssertUnwindSafe(|| user(find().unwrap())));
    if user.is_err() {
        signal.end(true);
    }
    let choice = asking.join().unwrap();
    if let Err(panic) = user {
        resume_unwind(panic);
    }
    assert!(find().is_none() && tip_window().is_none(), "nothing stays on the screen");
    assert!(signal.begin().is_ok());
    choice
}

fn tip_window() -> Option<HWND> {
    unsafe { FindWindowW(w!("CluaizCaptureTip"), None).ok() }
}

/// Goes to the middle of a button of a bar that shows `row`.
fn go_to(bar: HWND, row: &Row, means: Press) {
    // The click before may still be on its way.
    until(|| (place_of(bar).w, place_of(bar).h) == (row.w, row.h));
    let place = place_of(bar);
    assert_eq!((place.w, place.h), (row.w, row.h));
    let button = row.buttons.iter().find(|button| button.means == means).unwrap().place;
    point(place.x + button.x + button.w / 2, place.y + button.y + button.h / 2);
}

/// Waits for it, for a second at most.
fn until(done: impl Fn() -> bool) {
    let start = Instant::now();
    while !done() && start.elapsed() < Duration::from_secs(1) {
        pause(20);
    }
}

fn press_icon(bar: HWND, row: &Row, means: Press) {
    go_to(bar, row, means);
    click();
}

fn place_of(window: HWND) -> Area {
    let mut r = Default::default();
    unsafe { GetWindowRect(window, &mut r) }.unwrap();
    Area::new(r.left, r.top, r.right - r.left, r.bottom - r.top)
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn the_bar_waits_on_top_while_the_user_goes_to_other_programs() {
    let _session = Session::start().unwrap();
    point(900, 500);
    let (monitor, dpi) = screen::monitor_at((900, 500));
    let first = TestWindow::open(Area::new(0, 0, 1200, 700), true);
    let row = |record, take| choice(dpi, record, take);
    let chosen = ask(true, &Arc::default(), |bar| {
        let place = place_of(bar);
        assert!((place.x + place.w / 2 - monitor.x - monitor.w / 2).abs() <= 1 && place.y < monitor.y + super::area::px(20, dpi));
        assert_eq!(unsafe { GetForegroundWindow() }.0 as isize, first.0, "the bar leaves the keyboard where it is");
        let other = TestWindow::open(Area::new(0, 0, 1200, 700), false);
        pause(2500);
        let on_top = unsafe { WindowFromPoint(windows::Win32::Foundation::POINT { x: place.x + 5, y: place.y + 20 }) };
        assert_eq!(on_top, bar, "still there, above the other program");
        picture_of_screen(screen::whole(), "choice.png");
        press_icon(bar, &row(true, Take::Screenshot), Press::Mode(Mode::Area));
        assert_eq!(unsafe { GetForegroundWindow() }.0 as isize, other.0, "the other program keeps the keyboard");
    });
    assert_eq!(chosen.unwrap().0, (Take::Screenshot, Mode::Area));
    let signal = Arc::new(Signal::default());
    assert_eq!(ask(true, &signal, |_| signal.end(true)), None);
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn every_button_with_camera_and_with_video() {
    let _session = Session::start().unwrap();
    point(900, 500);
    let (monitor, dpi) = screen::monitor_at((900, 500));
    let row = |record, take| choice(dpi, record, take);
    for (record, take) in [(true, Take::Screenshot), (true, Take::Record), (false, Take::Screenshot)] {
        let turn_to = |bar| {
            if take == Take::Record {
                press_icon(bar, &row(record, Take::Screenshot), Press::Take(Take::Record));
            }
        };
        for mode in [Mode::Area, Mode::Window, Mode::Screen, Mode::Free] {
            if (take, mode) == (Take::Record, Mode::Free) {
                continue;
            }
            let chosen = ask(record, &Arc::default(), |bar| {
                turn_to(bar);
                press_icon(bar, &row(record, take), Press::Mode(mode));
            });
            let (chosen, at) = chosen.unwrap();
            assert_eq!(chosen, (take, mode));
            assert_eq!(screen::monitor_at(at).0, monitor);
        }
        let closed = ask(record, &Arc::default(), |bar| {
            turn_to(bar);
            press_icon(bar, &row(record, take), Press::Close);
        });
        assert_eq!(closed, None);
    }
    // To video and back, a free form that is not there for a video, and a button left before letting go.
    let chosen = ask(true, &Arc::default(), |bar| {
        press_icon(bar, &row(true, Take::Screenshot), Press::Take(Take::Record));
        press_icon(bar, &row(true, Take::Record), Press::Mode(Mode::Free));
        go_to(bar, &row(true, Take::Record), Press::Close);
        mouse(MOUSEEVENTF_LEFTDOWN);
        go_to(bar, &row(true, Take::Record), Press::Mode(Mode::Window));
        mouse(MOUSEEVENTF_LEFTUP);
        pause(200);
        assert!(unsafe { IsWindow(Some(bar)) }.as_bool(), "nothing of this closes the bar");
        press_icon(bar, &row(true, Take::Record), Press::Take(Take::Screenshot));
        press_icon(bar, &row(true, Take::Screenshot), Press::Mode(Mode::Free));
    });
    assert_eq!(chosen.unwrap().0, (Take::Screenshot, Mode::Free));
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn the_microphone_is_switched_in_the_bar_for_a_video_and_told_at_once() {
    let _session = Session::start().unwrap();
    point(900, 500);
    let (_, dpi) = screen::monitor_at((900, 500));
    let video = |sound| pick::row(dpi, pick::Offer { record: true, seconds: Some(40.0) }, Take::Record, sound);
    for begin in [true, false] {
        let (chosen, told) = ask_with_sound(true, begin, &Arc::default(), |bar| {
            let before = place_of(bar);
            press_icon(bar, &choice(dpi, true, Take::Screenshot), Press::Take(Take::Record));
            let after = place_of(bar);
            assert!((after.x, after.y) == (before.x, before.y) && after.w > before.w, "the pressed button stays under the pointer");
            press_icon(bar, &video(begin), Press::Microphone);
            picture_of_screen(screen::whole(), &format!("microphone-{}.png", !begin));
            press_icon(bar, &video(!begin), Press::Mode(Mode::Window));
        });
        let (chosen, _, sound) = chosen.unwrap();
        assert_eq!((chosen, sound, told), ((Take::Record, Mode::Window), !begin, vec![!begin]));
    }
    // Switched and then closed: the page knows it all the same.
    let (chosen, told) = ask_with_sound(true, true, &Arc::default(), |bar| {
        press_icon(bar, &choice(dpi, true, Take::Screenshot), Press::Take(Take::Record));
        press_icon(bar, &video(true), Press::Microphone);
        press_icon(bar, &video(false), Press::Close);
    });
    assert_eq!((chosen, told), (None, vec![false]));
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn the_tooltip_comes_late_follows_and_never_stays() {
    let _session = Session::start().unwrap();
    point(900, 500);
    let (_, dpi) = screen::monitor_at((900, 500));
    let _behind = TestWindow::open(Area::new(0, 0, 1900, 700), false);
    let front = unsafe { GetForegroundWindow() };
    let (camera, video) = (choice(dpi, true, Take::Screenshot), choice(dpi, true, Take::Record));
    ask(true, &Arc::default(), |bar| {
        go_to(bar, &camera, Press::Mode(Mode::Area));
        pause(100);
        assert!(tip_window().is_none(), "not at once");
        pause(600);
        let (tip, place) = (place_of(tip_window().expect("after a short rest")), place_of(bar));
        assert!(tip.y >= place.bottom() && tip.clip(place).is_none());
        picture_of_screen(screen::whole(), "tooltip.png");
        go_to(bar, &camera, Press::Mode(Mode::Window));
        assert!(place_of(tip_window().expect("from one to the next at once")).x > tip.x);
        assert_eq!(unsafe { GetForegroundWindow() }, front);
        point(900, 500);
        // Windows tells at once that the pointer left; Wine looks every 400 ms.
        until(|| tip_window().is_none());
        assert!(tip_window().is_none(), "gone with the pointer");
        press_icon(bar, &camera, Press::Take(Take::Record));
        pause(700);
        assert!(tip_window().is_none(), "whoever pressed it knows it");
        go_to(bar, &video, Press::Mode(Mode::Free));
        pause(700);
        assert!(tip_window().is_some());
        picture_of_screen(screen::whole(), "video-chosen.png");
        // Closed while the tooltip is there: `ask` checks that both are gone.
        unsafe { PostMessageW(Some(bar), WM_CLOSE, WPARAM(0), LPARAM(0)) }.unwrap();
    });
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn the_bar_is_moved_by_its_grip_and_drawn_again_for_another_scaling() {
    use windows::Win32::Foundation::RECT;
    let _session = Session::start().unwrap();
    point(900, 500);
    let (_, dpi) = screen::monitor_at((900, 500));
    let _behind = TestWindow::open(Area::new(0, 0, 1900, 700), false);
    let front = unsafe { GetForegroundWindow() };
    let chosen = ask(true, &Arc::default(), |bar| {
        let before = place_of(bar);
        let hold = (before.x + super::area::px(19, dpi), before.y + before.h / 2);
        point(hold.0, hold.1);
        mouse(MOUSEEVENTF_LEFTDOWN);
        point(hold.0 - 40, hold.1 + 60);
        point(hold.0 - 90, hold.1 + 150);
        mouse(MOUSEEVENTF_LEFTUP);
        pause(200);
        assert_eq!(place_of(bar), before.moved(-90, 150));
        assert_eq!(unsafe { GetForegroundWindow() }, front, "moving the bar leaves the keyboard where it is");
        point(hold.0, hold.1);
        assert_eq!(place_of(bar), before.moved(-90, 150), "let go is let go");
        // What Windows sends when the bar comes to a monitor with 200 %.
        let to = RECT { left: 300, top: 260, right: 900, bottom: 340 };
        unsafe { SendMessageW(bar, WM_DPICHANGED, Some(WPARAM(192 << 16 | 192)), Some(LPARAM(&to as *const RECT as isize))) };
        let row = choice(192, true, Take::Screenshot);
        assert_eq!(place_of(bar), Area::new(300, 260, row.w, row.h));
        pause(200);
        picture_of_screen(screen::whole(), "scaling-200.png");
        press_icon(bar, &row, Press::Mode(Mode::Screen));
    });
    assert_eq!(chosen.unwrap().0 .1, Mode::Screen);
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn a_click_is_no_area_and_the_selection_goes_on_waiting() {
    let _session = Session::start().unwrap();
    let area = Area::new(200, 200, 120, 80);
    let app = TestWindow::open(area.grow(30), true);
    for mode in [Mode::Area, Mode::Free] {
        let (_, w, h) = shoot(&app, mode, &Arc::default(), || {
            point(250, 250);
            click();
            pause(200);
            assert!(selection_window().is_some(), "{mode:?}: still there");
            point(area.x, area.y);
            mouse(MOUSEEVENTF_LEFTDOWN);
            for (x, y) in [(area.right() - 1, area.y), (area.right() - 1, area.bottom() - 1), (area.x, area.bottom() - 1)] {
                point(x, y);
            }
            if mode == Mode::Area {
                point(area.right() - 1, area.bottom() - 1);
            }
            mouse(MOUSEEVENTF_LEFTUP);
        })
        .unwrap()
        .expect("a picture");
        assert_eq!((w, h), (area.w, area.h), "{mode:?}");
    }
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn a_free_form_is_exact_inside_and_white_outside() {
    let _session = Session::start().unwrap();
    let (cx, cy, far) = (500.0f32, 400.0f32, 120.0f32);
    let app = TestWindow::open(Area::new(300, 200, 400, 400), false);
    let (png, w, h) = shoot(&app, Mode::Free, &Arc::default(), || {
        for i in 0..=36 {
            let (sin, cos) = (i as f32 * 10.0).to_radians().sin_cos();
            unsafe { SetCursorPos((cx + far * cos).round() as i32, (cy + far * sin).round() as i32) }.unwrap();
            pause(15);
            if i == 0 {
                mouse(MOUSEEVENTF_LEFTDOWN);
            }
            if i == 30 {
                pause(100);
                picture_of_screen(screen::whole(), "free-drawing.png");
            }
        }
        mouse(MOUSEEVENTF_LEFTUP);
    })
    .unwrap()
    .expect("a picture");
    keep("free.png", &png);
    assert_eq!((w, h), (241, 241));
    let (mut inside, mut outside) = (0, 0);
    for (i, pixel) in decode(&png).2.chunks_exact(3).enumerate() {
        let (x, y) = (380 + i as i32 % w, 280 + i as i32 / w);
        let away = (x as f32 - cx).hypot(y as f32 - cy);
        if away < far - 2.0 {
            assert_eq!(pixel, pattern(x, y), "{x},{y}");
            inside += 1;
        } else if away > far + 2.0 {
            assert_eq!(pixel, [255; 3], "{x},{y}");
            outside += 1;
        }
    }
    println!("{inside} pixels exact inside, {outside} white outside");
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn full_screen_takes_the_monitor_the_bar_was_pressed_on_at_once() {
    let _session = Session::start().unwrap();
    for (monitor, _) in screen::monitors() {
        let _behind = TestWindow::open(monitor, false);
        let at = (monitor.x + monitor.w / 2, monitor.y + 30);
        // The pointer may be somewhere else by then.
        point(screen::whole().x + 5, screen::whole().bottom() - 5);
        let running = Arc::new(Signal::default()).begin().unwrap();
        let taking = std::thread::spawn(move || super::screenshot(None, Mode::Screen, at, &running));
        while !taking.is_finished() {
            assert!(selection_window().is_none(), "no selection");
            pause(5);
        }
        let (png, w, h) = taking.join().unwrap().unwrap().expect("a picture");
        assert_eq!((w, h), (monitor.w, monitor.h));
        for (i, pixel) in decode(&png).2.chunks_exact(3).enumerate() {
            let (x, y) = (monitor.x + i as i32 % w, monitor.y + i as i32 / w);
            assert_eq!(pixel, pattern(x, y), "{x},{y}");
        }
        println!("{monitor:?} exact");
    }
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn the_keyboard_alone_is_enough() {
    let _session = Session::start().unwrap();
    let app = TestWindow::open(Area::new(100, 100, 400, 300), true);
    let (_, w, h) = shoot(&app, Mode::Area, &Arc::default(), || {
        point(300, 300);
        press(VK_SPACE);
        for key in [VK_RIGHT, VK_RIGHT, VK_RIGHT, VK_DOWN, VK_DOWN] {
            press(key);
        }
        press(VK_RETURN);
    })
    .unwrap()
    .expect("a picture");
    let (monitor, dpi) = screen::monitor_at((300, 300));
    let step = super::area::px(10, dpi);
    assert_eq!((w, h), (3 * step + 1, 2 * step + 1));
    for mode in [Mode::Area, Mode::Window, Mode::Free] {
        let (_, w, h) = shoot(&app, mode, &Arc::default(), || press(VK_RETURN)).unwrap().expect("a picture");
        assert_eq!((w, h), (monitor.w, monitor.h), "{mode:?}");
    }
    let (_, w, h) = shoot(&app, Mode::Window, &Arc::default(), || press(VK_SPACE)).unwrap().expect("a picture");
    assert_eq!((w, h), (400, 300), "the marked window");
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn every_way_out_is_a_cancel_in_every_mode() {
    let _session = Session::start().unwrap();
    let app = TestWindow::open(Area::new(100, 100, 400, 300), true);
    let signal = Arc::new(Signal::default());
    for mode in [Mode::Area, Mode::Window, Mode::Free] {
        let ways: [(&str, Box<dyn FnOnce()>); 5] = [
            ("escape", Box::new(|| press(VK_ESCAPE))),
            ("right click", Box::new(|| { mouse(MOUSEEVENTF_RIGHTDOWN); mouse(MOUSEEVENTF_RIGHTUP) })),
            ("escape while drawing", Box::new(|| {
                point(200, 200);
                mouse(MOUSEEVENTF_LEFTDOWN);
                point(300, 300);
                press(VK_ESCAPE);
                mouse(MOUSEEVENTF_LEFTUP);
            })),
            ("a new page", Box::new({ let signal = signal.clone(); move || signal.end(true) })),
            ("the window is closed", Box::new(|| unsafe {
                PostMessageW(selection_window(), WM_CLOSE, WPARAM(0), LPARAM(0)).unwrap()
            })),
        ];
        for (name, way) in ways {
            assert!(shoot(&app, mode, &signal, way).unwrap().is_none(), "{mode:?}, {name}");
            println!("{mode:?}, {name}: cancelled");
        }
    }
}

/// What a recording gave: how it ended, and every frame with its beginning and length.
struct Filmed {
    result: Result<Option<super::recorder::Recorded>, String>,
    frames: Vec<(Vec<u8>, f64, f64)>,
    seconds: Vec<u32>,
    /// What the page was told about the microphone.
    switched: Vec<bool>,
}

/// A microphone that hears a tone from beginning to end, or fails.
struct Pretend {
    since: f64,
    given: usize,
    fails: Option<Reason>,
    open: Arc<std::sync::atomic::AtomicI32>,
}

impl Pretend {
    fn new(fails: Option<Reason>, open: Arc<std::sync::atomic::AtomicI32>) -> Self {
        open.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
        Self { since: clock(), given: 0, fails, open }
    }
}

impl Listen for Pretend {
    fn news(&mut self) -> Vec<News> {
        if let Some(reason) = self.fails {
            return vec![News::Gone(reason)];
        }
        let until = ((clock() - self.since) * RATE as f64) as usize;
        let samples = tone(440.0, 0.3, (until - self.given) as f64 / RATE as f64);
        let at = self.since + self.given as f64 / RATE as f64;
        self.given += samples.len();
        vec![News::Heard { at, samples }]
    }
    fn end(&mut self) -> Vec<News> {
        self.news()
    }
}

impl Drop for Pretend {
    fn drop(&mut self) {
        self.open.fetch_sub(1, std::sync::atomic::Ordering::SeqCst);
    }
}

/// Records `area` in its own size on another thread while `user` acts on the real screen.
fn film(area: Area, fps: u32, max_seconds: f64, signal: &Arc<Signal>, user: impl FnOnce()) -> Filmed {
    film_with_sound(area, fps, max_seconds, signal, (false, None), &Arc::default(), user)
}

fn film_with_sound(
    area: Area,
    fps: u32,
    max_seconds: f64,
    signal: &Arc<Signal>,
    (on, fails): (bool, Option<Reason>),
    open: &Arc<std::sync::atomic::AtomicI32>,
    user: impl FnOnce(),
) -> Filmed {
    let count = open.clone();
    let running = signal.begin().unwrap();
    let recording = std::thread::spawn(move || {
        let _session = Session::start().unwrap();
        let (mut frames, seconds, switched) = (Vec::new(), std::cell::RefCell::new(Vec::new()), std::cell::RefCell::new(Vec::new()));
        let microphone = || Box::new(Pretend::new(fails, count.clone())) as Box<dyn Listen>;
        let mut write = |frame: &[u8], start: f64, length: f64| {
            frames.push((frame.to_vec(), start, length));
            Ok(())
        };
        let to = (area.w, area.h);
        let result = super::recorder::record(area, to, fps, max_seconds, &running, &mut write, Voice::new(on, max_seconds, &microphone), &|event| match event {
            Event::Second(second) => seconds.borrow_mut().push(second),
            Event::Microphone(on) => switched.borrow_mut().push(on),
        });
        Filmed { result, frames, seconds: seconds.into_inner(), switched: switched.into_inner() }
    });
    user();
    let take = recording.join().unwrap();
    assert!(bar_window().is_none() && line_window().is_none(), "nothing stays on the screen");
    assert_eq!(open.load(std::sync::atomic::Ordering::SeqCst), 0, "the microphone is closed");
    take
}

fn bar_window() -> Option<HWND> {
    unsafe { FindWindowW(w!("CluaizCaptureBar"), None).ok() }
}

fn line_window() -> Option<HWND> {
    unsafe { FindWindowW(w!("CluaizCaptureLine"), None).ok() }
}

fn press_bar(means: Press) {
    let (_, dpi) = screen::monitor_at((FILMED.x, FILMED.y));
    press_icon(bar_window().expect("the bar is there"), &bar::row(dpi, bar::Shown::new(0.0, 20.0, Mic::Off)), means);
}

const FILMED: Area = Area { x: 300, y: 200, w: 320, h: 240 };

#[test]
#[ignore = "needs a desktop nobody uses"]
fn a_recording_ends_by_itself_and_shows_neither_bar_nor_line() {
    let _session = Session::start().unwrap();
    let _behind = TestWindow::open(FILMED.grow(80), false);
    point(20, 20);
    let whole = screen::whole();
    let take = film(FILMED, 10, 3.0, &Arc::default(), || {
        pause(1500);
        assert!(bar_window().is_some() && line_window().is_some(), "the user sees that it records");
        picture_of_screen(whole, "recording.png");
    });
    let recorded = take.result.unwrap().unwrap();
    assert!(recorded.reached_max && recorded.seconds == 3.0);
    assert_eq!(take.seconds, [0, 1, 2]);
    // A still screen: one frame a second, and each is exactly the pattern.
    assert!(take.frames.len() <= 4, "{} frames", take.frames.len());
    let length: f64 = take.frames.iter().map(|frame| frame.2).sum();
    assert!((length + take.frames[0].1 - 3.0).abs() < 0.02, "{length}");
    let (w, h) = (FILMED.w as usize, FILMED.h as usize);
    let wanted: Vec<u8> = (0..FILMED.w * FILMED.h).flat_map(|i| pattern(FILMED.x + i % FILMED.w, FILMED.y + i / FILMED.w)).collect();
    let mut nv12 = vec![0; w * h * 3 / 2];
    super::image::to_nv12(&wanted, 3, w, h, 0..h, &mut nv12);
    for (frame, start, _) in &take.frames {
        assert!(*frame == nv12, "the frame at {start} s shows something else");
    }
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn the_microphone_goes_off_and_on_while_the_pictures_go_on() {
    let _session = Session::start().unwrap();
    let _behind = TestWindow::open(FILMED.grow(80), false);
    let open = Arc::new(std::sync::atomic::AtomicI32::new(0));
    let is_open = || open.load(std::sync::atomic::Ordering::SeqCst) == 1;
    let begun = Instant::now();
    let times = std::cell::RefCell::new(Vec::new());
    let take = film_with_sound(FILMED, 10, 6.0, &Arc::default(), (true, None), &open, || {
        for on in [false, true] {
            pause(1700);
            assert_eq!(is_open(), !on);
            press_bar(Press::Microphone);
            times.borrow_mut().push(begun.elapsed().as_secs_f64());
            pause(150);
            assert_eq!(is_open(), on, "off is closed");
            picture_of_screen(screen::whole(), &format!("recording-microphone-{on}.png"));
        }
    });
    let recorded = take.result.unwrap().unwrap();
    assert_eq!((recorded.seconds, &take.switched[..], recorded.missing), (6.0, &[false, true][..], None));
    let length: f64 = take.frames.iter().map(|frame| frame.2).sum();
    assert!((length - 6.0).abs() < 0.05, "the pictures go on: {length}");
    let sound = recorded.sound.expect("sound");
    assert_eq!(sound.samples.len(), 6 * RATE);
    let loud: Vec<bool> = sound.samples.chunks(RATE / 50).map(|part| part.iter().any(|sample| sample.unsigned_abs() > 3000)).collect();
    let changes: Vec<f64> = loud.windows(2).enumerate().filter(|(_, pair)| pair[0] != pair[1]).map(|(i, _)| (i + 1) as f64 / 50.0).filter(|at| *at > 0.3).collect();
    println!("pressed about {:?} after the start of the thread, sound changes at {changes:?}", times.borrow());
    assert_eq!(changes.len(), 2, "off once and on once");
    assert!((changes[1] - changes[0] - (times.borrow()[1] - times.borrow()[0])).abs() < 0.25);
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn a_recording_without_a_microphone_goes_on_and_says_so() {
    let _session = Session::start().unwrap();
    let _behind = TestWindow::open(FILMED.grow(80), false);
    for reason in [Reason::NotThere, Reason::Blocked, Reason::Unplugged] {
        let take = film_with_sound(FILMED, 10, 1.5, &Arc::default(), (true, Some(reason)), &Arc::default(), || {
            pause(900);
            picture_of_screen(screen::whole(), "recording-no-microphone.png");
        });
        let recorded = take.result.unwrap().unwrap();
        assert!(recorded.sound.is_none() && recorded.missing == Some(reason) && recorded.seconds == 1.5 && !take.frames.is_empty());
        assert!(take.switched.is_empty(), "the wish of the user stays");
    }
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn a_recording_bar_whose_monitor_is_gone_comes_to_one_that_is_there() {
    use windows::Win32::Foundation::RECT;
    let _session = Session::start().unwrap();
    let _behind = TestWindow::open(FILMED.grow(80), false);
    let take = film(FILMED, 10, 20.0, &Arc::default(), || {
        pause(500);
        let bar = bar_window().expect("the bar is there");
        let changed = || unsafe { SendMessageW(bar, WM_DISPLAYCHANGE, Some(WPARAM(32)), Some(LPARAM(0))) };
        let before = place_of(bar);
        changed();
        assert_eq!(place_of(bar), before, "a change elsewhere does not move it");
        // Where a monitor was that has been taken away: right of and below everything, with another scaling.
        let gone = screen::whole();
        let to = RECT { left: gone.right() + 500, top: gone.bottom() + 300, right: gone.right() + 900, bottom: gone.bottom() + 380 };
        unsafe { SendMessageW(bar, WM_DPICHANGED, Some(WPARAM(192 << 16 | 192)), Some(LPARAM(&to as *const RECT as isize))) };
        changed();
        let place = place_of(bar);
        let (monitor, dpi) = screen::monitor_at((place.x, place.y));
        assert_eq!(place.clip(monitor), Some(place), "whole on a monitor");
        assert_eq!((place.w, place.h), (before.w, before.h), "with its scaling, {dpi}");
        pause(100);
        press_bar(Press::Stop);
    });
    assert!(take.result.unwrap().is_some(), "Stop can still be pressed");
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn stop_keeps_the_clip_and_cancel_does_not() {
    let _session = Session::start().unwrap();
    let _behind = TestWindow::open(FILMED.grow(80), false);
    let take = film(FILMED, 10, 20.0, &Arc::default(), || {
        pause(1500);
        press_bar(Press::Stop);
    });
    let recorded = take.result.unwrap().unwrap();
    assert!(!recorded.reached_max && recorded.seconds > 1.0 && recorded.seconds < 4.0, "{}", recorded.seconds);
    let take = film(FILMED, 10, 20.0, &Arc::default(), || {
        pause(1000);
        press_bar(Press::Cancel);
    });
    assert!(take.result.unwrap().is_none());
    for cancel in [false, true] {
        let signal = Arc::new(Signal::default());
        let take = film(FILMED, 10, 20.0, &signal, || {
            pause(1000);
            assert!(signal.begin().is_err(), "one at a time");
            signal.end(cancel);
        });
        assert_eq!(take.result.unwrap().is_none(), cancel);
    }
}

#[test]
#[ignore = "needs a desktop nobody uses"]
fn the_pointer_is_in_the_recording_and_moves() {
    let _session = Session::start().unwrap();
    let _behind = TestWindow::open(FILMED.grow(80), true);
    point(FILMED.x + 40, FILMED.y + 40);
    let take = film(FILMED, 10, 2.0, &Arc::default(), || {
        for i in 0..15 {
            pause(60);
            point(FILMED.x + 40 + i * 10, FILMED.y + 40);
        }
        let mut now = CURSORINFO { cbSize: std::mem::size_of::<CURSORINFO>() as u32, ..Default::default() };
        unsafe { GetCursorInfo(&mut now) }.unwrap();
        println!("pointer {:?} at {:?}", now.flags, now.ptScreenPos);
    });
    take.result.unwrap().unwrap();
    println!("{} frames", take.frames.len());
    assert!(take.frames.len() > 8);
    let plain = take.frames[0].0[0];
    let left = |frame: &[u8]| (0..FILMED.w as usize).find(|x| (0..80).any(|y| frame[y * FILMED.w as usize + x].abs_diff(plain) > 20));
    let (first, last) = (left(&take.frames[0].0).unwrap(), left(&take.frames.last().unwrap().0).unwrap());
    assert!(last > first + 100, "from {first} to {last}");
}

/// The whole command. Where the encoder is missing (Wine), it ends with an error after the selection, which must
/// leave everything in order as well.
#[test]
#[ignore = "needs a desktop nobody uses"]
fn nothing_is_left_after_a_recording_a_cancel_and_an_error() {
    let _session = Session::start().unwrap();
    let app = TestWindow::open(FILMED.grow(30), true);
    let options = || serde_json::from_str::<super::RecordOptions>(r#"{"max_seconds":2,"microphone":false}"#).unwrap();
    for cancel in [true, false] {
        let signal = Arc::new(Signal::default());
        let running = signal.begin().unwrap();
        let window = app.0;
        let recording = std::thread::spawn(move || {
            let events = std::cell::RefCell::new(Vec::new());
            let result = super::record(Some(window), Mode::Area, (0, 0), &options(), &running, &|phase, _| events.borrow_mut().push(phase.to_string()), &|_| {});
            (result.map(|made| made.map(|(clip, ended, _)| (clip.seconds, clip.mp4.len(), ended))), events.into_inner())
        });
        wait_for_selection();
        assert!(app.visible());
        if cancel { press(VK_ESCAPE) } else { drag(FILMED) }
        let (result, events) = recording.join().unwrap();
        println!("cancel {cancel}: {result:?}, events {events:?}");
        assert!(app.visible() && selection_window().is_none() && bar_window().is_none() && line_window().is_none());
        assert!(signal.begin().is_ok());
        match result {
            Ok(None) => assert!(cancel && events.is_empty()),
            Ok(Some((seconds, bytes, ended))) => {
                assert!(!cancel && seconds == 2.0 && bytes > 0 && ended == "max");
                assert_eq!(events, ["start", "second", "end"]);
            }
            Err(error) => assert!(!cancel && events.is_empty() && error.starts_with("The video could not"), "{error}"),
        }
    }
}
