//! Screenshot and short recording of an area of the screen, for chat attachments. See README.md.
use serde::{Deserialize, Serialize};
use std::sync::{
    atomic::{AtomicU8, Ordering},
    Arc, Mutex,
};
use tauri::ipc::Response;

// The parts without Windows calls are compiled and tested on every system.
#[cfg(any(windows, test))]
#[cfg_attr(not(windows), allow(dead_code))]
mod animation;
#[cfg(any(windows, test))]
#[cfg_attr(not(windows), allow(dead_code))]
mod area;
#[cfg(windows)]
mod bar;
#[cfg(all(test, windows))]
mod clips;
#[cfg(windows)]
mod draw;
#[cfg(any(windows, test))]
#[cfg_attr(not(windows), allow(dead_code))]
mod film;
#[cfg(any(windows, test))]
#[cfg_attr(not(windows), allow(dead_code))]
mod image;
#[cfg(windows)]
mod hint;
#[cfg(any(windows, test))]
#[cfg_attr(not(windows), allow(dead_code))]
mod icon;
#[cfg(all(test, windows))]
mod live;
#[cfg(all(test, windows))]
mod look;
#[cfg(windows)]
mod overlay;
#[cfg(any(windows, test))]
#[cfg_attr(not(windows), allow(dead_code))]
mod lasso;
#[cfg(windows)]
mod microphone;
#[cfg(windows)]
mod mux;
#[cfg(windows)]
mod output;
#[cfg(windows)]
mod pick;
#[cfg(windows)]
mod picture;
#[cfg(windows)]
mod recorder;
#[cfg(windows)]
mod row;
#[cfg(windows)]
mod screen;
#[cfg(any(windows, test))]
#[cfg_attr(not(windows), allow(dead_code))]
mod sound;
#[cfg(windows)]
mod strip;
#[cfg(windows)]
mod video;

/// The only webview that may capture. An extension or a web page gets a refusal, also from the permission list.
const OWNER: &str = "main";
const BUSY: &str = "A capture is already running. Finish or cancel it first.";
#[cfg(not(windows))]
const UNSUPPORTED: &str = "Screen capture is not supported on this system. It works on Windows.";

/// What to make.
#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Debug)]
#[serde(rename_all = "lowercase")]
pub enum Take {
    Screenshot,
    Record,
}

/// How the user shows what to take.
#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Debug)]
#[serde(rename_all = "lowercase")]
pub enum Mode {
    Area,
    Window,
    /// The whole monitor the bar was pressed on.
    Screen,
    /// A line drawn by hand.
    Free,
}

#[derive(Serialize, Clone, Copy, PartialEq, Debug)]
pub struct Choice {
    take: Take,
    mode: Mode,
    /// Whether a video gets sound.
    microphone: bool,
}

fn a_video_can_be(mode: Mode) -> Result<(), String> {
    if mode == Mode::Free {
        return Err("A video is always a rectangle. Choose an area, a window or the full screen.".into());
    }
    Ok(())
}

const IDLE: u8 = 0;
const RUNNING: u8 = 1;
const STOP: u8 = 2;
const CANCEL: u8 = 3;

/// One capture at a time, and the way to end it from outside.
#[derive(Default)]
pub struct Signal(AtomicU8);

impl Signal {
    pub fn begin(self: &Arc<Self>) -> Result<Running, String> {
        self.0
            .compare_exchange(IDLE, RUNNING, Ordering::SeqCst, Ordering::SeqCst)
            .map_err(|_| BUSY.to_string())?;
        Ok(Running(self.clone()))
    }
    pub fn end(&self, cancel: bool) {
        let to = if cancel { CANCEL } else { STOP };
        let _ = self.0.fetch_update(Ordering::SeqCst, Ordering::SeqCst, |now| (now != IDLE && now < to).then_some(to));
    }
}

/// Held for as long as a capture runs; dropping it, also after a panic, lets the next one start.
pub struct Running(Arc<Signal>);

impl Running {
    pub fn asked_to_end(&self) -> bool {
        self.0 .0.load(Ordering::SeqCst) >= STOP
    }
    pub fn cancelled(&self) -> bool {
        self.0 .0.load(Ordering::SeqCst) == CANCEL
    }
}

impl Drop for Running {
    fn drop(&mut self) {
        self.0 .0.store(IDLE, Ordering::SeqCst);
    }
}

#[derive(Default)]
pub struct CaptureState {
    signal: Arc<Signal>,
    clip: Shelf,
    /// Where the bar was pressed: `Mode::Screen` takes that monitor, wherever the pointer is by then.
    #[cfg_attr(not(windows), allow(dead_code))]
    pressed_at: Mutex<Option<(i32, i32)>>,
}

#[cfg(windows)]
impl CaptureState {
    fn place(&self) -> (i32, i32) {
        self.pressed_at.lock().unwrap_or_else(|broken| broken.into_inner()).take().unwrap_or_else(screen::pointer)
    }
}

/// The last recording, until it is dropped, replaced or too old.
#[cfg(windows)]
type Clip = output::Clip;
#[cfg(not(windows))]
type Clip = ();
type Shelf = Arc<Mutex<Option<Arc<Clip>>>>;

#[cfg(windows)]
const KEEP: std::time::Duration = std::time::Duration::from_secs(600);

fn clear(shelf: &Shelf, only: impl Fn(&Clip) -> bool) {
    let mut held = shelf.lock().unwrap_or_else(|broken| broken.into_inner());
    if held.as_ref().is_some_and(|clip| only(clip)) {
        *held = None;
    }
}

#[derive(Deserialize)]
#[cfg_attr(not(windows), allow(dead_code))]
pub struct RecordOptions {
    max_seconds: f64,
    fps: Option<f64>,
    max_side: Option<f64>,
    /// On when the recording begins; the user can change it then.
    microphone: bool,
}

#[derive(Deserialize)]
#[cfg_attr(not(windows), allow(dead_code))]
pub struct ChooseOptions {
    /// Offer a video, too.
    record: bool,
    /// The longest recording the chosen model takes, for the name of the video button.
    seconds: Option<f64>,
    /// On when the bar opens.
    microphone: bool,
}

#[cfg_attr(not(windows), allow(dead_code))]
impl RecordOptions {
    /// Seconds, frames per second and long side, each moved to its nearest limit.
    fn limits(&self) -> (f64, u32, i32) {
        (
            self.max_seconds.clamp(1.0, 120.0),
            self.fps.unwrap_or(10.0).clamp(1.0, 15.0) as u32,
            self.max_side.unwrap_or(1280.0).clamp(160.0, 1920.0) as i32,
        )
    }
}

#[derive(Deserialize)]
#[cfg_attr(not(windows), allow(dead_code))]
pub struct TakeOptions {
    id: String,
    r#as: String,
    count: Option<usize>,
    max_bytes: Option<usize>,
}

#[derive(Serialize)]
pub struct Support {
    screenshot: bool,
    record: bool,
    formats: Vec<&'static str>,
    reason: Option<String>,
}

fn admit(label: &str) -> Result<(), String> {
    if label != OWNER {
        return Err("Only the App itself can capture the screen.".into());
    }
    Ok(())
}

/// Length of the header, the header, the bytes: one answer that reaches the page without number arrays.
fn packet(header: serde_json::Value, bytes: &[u8]) -> Response {
    let header = header.to_string();
    let mut out = Vec::with_capacity(4 + header.len() + bytes.len());
    out.extend_from_slice(&(header.len() as u32).to_le_bytes());
    out.extend_from_slice(header.as_bytes());
    out.extend_from_slice(bytes);
    Response::new(out)
}

/// A new page knows nothing of the capture the old one started: end it, so that nothing stays on the screen.
pub fn page_changed(state: &CaptureState, label: &str) {
    if label == OWNER {
        state.signal.end(true);
        clear(&state.clip, |_| true);
    }
}

#[tauri::command]
pub async fn capture_support(webview: tauri::Webview) -> Result<Support, String> {
    admit(webview.label())?;
    #[cfg(windows)]
    let support = match on_thread(|| {
        let _session = screen::Session::start()?;
        video::Media::check()
    })
    .await
    {
        Ok(()) => Support { screenshot: true, record: true, formats: vec!["mp4", "gif", "frames", "sound"], reason: None },
        Err(reason) => Support { screenshot: true, record: false, formats: vec![], reason: Some(reason) },
    };
    #[cfg(not(windows))]
    let support = Support { screenshot: false, record: false, formats: vec![], reason: Some(UNSUPPORTED.into()) };
    Ok(support)
}

/// Asks on the screen what to capture, and how; nothing when the user closed the bar.
#[tauri::command]
pub async fn capture_choose(webview: tauri::Webview, state: tauri::State<'_, CaptureState>, options: ChooseOptions) -> Result<Option<Choice>, String> {
    admit(webview.label())?;
    #[cfg(not(windows))]
    {
        let _ = (&state, &options);
        Err(UNSUPPORTED.into())
    }
    #[cfg(windows)]
    {
        let running = state.signal.begin()?;
        let switched = microphone_teller(&webview);
        let choice = on_thread(move || {
            let _session = screen::Session::start()?;
            let offer = pick::Offer { record: options.record, seconds: options.seconds };
            let choice = pick::choose(&running, offer, options.microphone, &switched);
            unless_cancelled(&running, choice)
        })
        .await;
        if choice.is_err() {
            out_of_the_tray(&webview);
        }
        let Some((choice, at)) = choice? else { return Ok(None) };
        *state.pressed_at.lock().unwrap_or_else(|broken| broken.into_inner()) = Some(at);
        Ok(Some(choice))
    }
}

#[tauri::command]
pub async fn capture_screenshot(webview: tauri::Webview, state: tauri::State<'_, CaptureState>, mode: Mode) -> Result<Response, String> {
    admit(webview.label())?;
    #[cfg(not(windows))]
    {
        let _ = (&state, mode);
        Err(UNSUPPORTED.into())
    }
    #[cfg(windows)]
    {
        let running = state.signal.begin()?;
        clear(&state.clip, |_| true);
        let (app, at) = (app_window(&webview), state.place());
        let shot = on_thread(move || {
            let shot = screenshot(app, mode, at, &running);
            unless_cancelled(&running, shot)
        })
        .await;
        if has_news(&shot) {
            out_of_the_tray(&webview);
        }
        Ok(match shot? {
            None => packet(serde_json::json!({ "cancelled": true }), &[]),
            Some((png, w, h)) => packet(serde_json::json!({ "cancelled": false, "mime": "image/png", "width": w, "height": h }), &png),
        })
    }
}

#[tauri::command]
pub async fn capture_record(
    webview: tauri::Webview,
    state: tauri::State<'_, CaptureState>,
    mode: Mode,
    options: RecordOptions,
) -> Result<serde_json::Value, String> {
    admit(webview.label())?;
    a_video_can_be(mode)?;
    #[cfg(not(windows))]
    {
        let _ = (&state, &options);
        Err(UNSUPPORTED.into())
    }
    #[cfg(windows)]
    {
        use tauri::{Emitter, Manager};
        let running = state.signal.begin()?;
        clear(&state.clip, |_| true);
        let (max_seconds, ..) = options.limits();
        let app = webview.app_handle().clone();
        let switched = microphone_teller(&webview);
        let tell = move |phase: &str, seconds: f64| {
            let event = serde_json::json!({ "phase": phase, "seconds": seconds, "max_seconds": max_seconds });
            let _ = app.emit_to(tauri::EventTarget::webview(OWNER), "capture-recording", event);
        };
        let (window, at) = (app_window(&webview), state.place());
        let shelf = state.clip.clone();
        let made = on_thread(move || {
            let made = record(window, mode, at, &options, &running, &tell, &switched);
            let made = unless_cancelled(&running, made)?;
            // A new page that came meanwhile cannot know this clip.
            let Some((clip, ended, notice)) = made.filter(|_| !running.cancelled()) else { return Ok(None) };
            let clip = Arc::new(clip);
            *shelf.lock().unwrap_or_else(|broken| broken.into_inner()) = Some(clip.clone());
            Ok(Some((clip, ended, notice)))
        })
        .await;
        if has_news(&made) {
            out_of_the_tray(&webview);
        }
        let Some((clip, ended, notice)) = made? else { return Ok(serde_json::json!({ "cancelled": true })) };
        let (shelf, id) = (state.clip.clone(), clip.id.clone());
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(KEEP).await;
            clear(&shelf, |clip| clip.id == id);
        });
        Ok(serde_json::json!({
            "cancelled": false, "id": clip.id, "seconds": clip.seconds, "width": clip.w, "height": clip.h,
            "ended": ended, "sound": clip.sound.is_some(), "notice": notice, "sizes": { "mp4": clip.mp4.len() },
        }))
    }
}

#[tauri::command]
pub async fn capture_take(webview: tauri::Webview, state: tauri::State<'_, CaptureState>, options: TakeOptions) -> Result<Response, String> {
    admit(webview.label())?;
    #[cfg(not(windows))]
    {
        let _ = (&state, &options);
        Err(UNSUPPORTED.into())
    }
    #[cfg(windows)]
    {
        let clip = state.clip.lock().unwrap_or_else(|broken| broken.into_inner()).clone();
        let clip = clip.filter(|clip| clip.id == options.id).ok_or("This recording is no longer there. Record it again.")?;
        let (header, bytes) = on_thread(move || {
            let _session = screen::Session::start()?;
            let _media = video::Media::start()?;
            clip.take(&options.r#as, options.count.unwrap_or(8), options.max_bytes.unwrap_or(usize::MAX))
        })
        .await?;
        Ok(packet(header, &bytes))
    }
}

#[tauri::command]
pub async fn capture_drop(webview: tauri::Webview, state: tauri::State<'_, CaptureState>, id: String) -> Result<(), String> {
    admit(webview.label())?;
    #[cfg(windows)]
    clear(&state.clip, |clip| clip.id == id);
    #[cfg(not(windows))]
    let _ = (&state, id);
    Ok(())
}

#[tauri::command]
pub async fn capture_stop(webview: tauri::Webview, state: tauri::State<'_, CaptureState>, cancel: bool) -> Result<(), String> {
    admit(webview.label())?;
    state.signal.end(cancel);
    Ok(())
}

/// Tells the page at once that the user switched the microphone, so that it is remembered however the capture ends.
#[cfg(windows)]
fn microphone_teller(webview: &tauri::Webview) -> impl Fn(bool) + Send + 'static {
    use tauri::{Emitter, Manager};
    let app = webview.app_handle().clone();
    move |on| {
        let _ = app.emit_to(tauri::EventTarget::webview(OWNER), "capture-microphone", serde_json::json!({ "on": on }));
    }
}

#[cfg(windows)]
fn app_window(webview: &tauri::Webview) -> Option<isize> {
    webview.window().hwnd().ok().map(|window| window.0 as isize)
}

/// Something to see in the App: what was captured, or why it failed. Not after Cancel.
#[cfg(any(windows, test))]
fn has_news<T>(made: &Result<Option<T>, String>) -> bool {
    !matches!(made, Ok(None))
}

/// An error on the way out of a cancelled capture is no news.
#[cfg(any(windows, test))]
fn unless_cancelled<T>(running: &Running, made: Result<Option<T>, String>) -> Result<Option<T>, String> {
    if running.cancelled() { Ok(None) } else { made }
}

/// Shows an App that was closed to the tray meanwhile. Through Tauri: it remembers what is hidden, and would not hide a
/// window again that Windows alone had shown.
#[cfg(windows)]
fn out_of_the_tray(webview: &tauri::Webview) {
    use tauri::Manager;
    if webview.window().is_visible().is_ok_and(|visible| !visible) {
        if let Err(error) = crate::features::desktop_lifecycle::show_main(webview.app_handle()) {
            eprintln!("Could not show Cluaiz after a capture: {error}");
        }
    }
}

/// Windows and their messages belong to one thread, so every capture has its own. A panic becomes an error, and the
/// guard that frees the next capture still runs.
#[cfg(windows)]
async fn on_thread<T: Send + 'static>(work: impl FnOnce() -> Result<T, String> + Send + 'static) -> Result<T, String> {
    let (send, receive) = tokio::sync::oneshot::channel();
    std::thread::Builder::new()
        .name("capture".into())
        .spawn(move || {
            let _ = send.send(work());
        })
        .map_err(|error| error.to_string())?;
    receive.await.map_err(|_| "The capture ended unexpectedly.".to_string())?
}

/// PNG, width, height; `None` when the user cancelled.
#[cfg(windows)]
pub fn screenshot(app: Option<isize>, mode: Mode, at: (i32, i32), running: &Running) -> Result<Option<(Vec<u8>, i32, i32)>, String> {
    let _session = screen::Session::start()?;
    let Some(chosen) = overlay::choose(running, mode, at, 1)? else { return Ok(None) };
    screen::to_front(app);
    let area = chosen.area.moved(-chosen.screen.x, -chosen.screen.y);
    let mut pixels = area::crop_bgr(chosen.picture.pixels(), chosen.picture.w, area);
    if let Some(shape) = chosen.shape {
        lasso::cut_out(&mut pixels, &shape);
    }
    Ok(Some((picture::png(&pixels, area.w, area.h)?, area.w, area.h)))
}

/// The clip, how it ended, and a sentence for the user when the sound they wanted is missing; `None` when cancelled.
#[cfg(windows)]
type Made = (Clip, &'static str, Option<&'static str>);

#[cfg(windows)]
fn record(
    app: Option<isize>,
    mode: Mode,
    at: (i32, i32),
    options: &RecordOptions,
    running: &Running,
    tell: &dyn Fn(&str, f64),
    switched: &dyn Fn(bool),
) -> Result<Option<Made>, String> {
    let (max_seconds, fps, max_side) = options.limits();
    let _session = screen::Session::start()?;
    let _media = video::Media::start()?;
    // The frozen picture goes here already; only the place is needed.
    let chosen = overlay::choose(running, mode, at, 48)?.map(|chosen| chosen.area);
    let Some(area) = chosen else { return Ok(None) };
    let (w, h) = image::fit(area.w, area.h, max_side);
    let mut encoder = video::Encoder::new(w, h, fps, output::QUALITY)?;
    let end = End { tell, begun: std::cell::Cell::new(None) };
    let voice = recorder::Voice::new(options.microphone, max_seconds, &|| Box::new(microphone::Microphone::open()));
    let recorded = recorder::record(area, (w, h), fps, max_seconds, running, &mut |frame, start, length| encoder.add(frame, start, length), voice, &|event| match event {
        recorder::Event::Second(second) => {
            tell(if second == 0 { "start" } else { "second" }, second as f64);
            end.begun.set(Some(second as f64));
        }
        recorder::Event::Microphone(on) => switched(on),
    })?;
    let Some(recorded) = recorded else { return Ok(None) };
    screen::to_front(app);
    end.begun.set(Some(recorded.seconds));
    let pictures = encoder.finish()?;
    let mut notice = recorded.missing.map(|reason| reason.sentence());
    // Whatever happens to the sound, the pictures are kept.
    let (mp4, sound) = match recorded.sound.map(|sound| (mux::with_sound(&pictures, &sound.samples), sound)) {
        Some((Ok(both), sound)) => (both, Some(sound)),
        Some((Err(error), _)) => {
            eprintln!("The sound of a recording was lost: {error}");
            notice = Some("The sound could not be saved. The recording shows the pictures only.");
            (pictures, None)
        }
        None => (pictures, None),
    };
    let clip = Clip { id: uuid::Uuid::new_v4().to_string(), mp4, sound, w, h, seconds: recorded.seconds, fps };
    Ok(Some((clip, if recorded.reached_max { "max" } else { "stop" }, notice)))
}

/// Tells the page that a recording which began is over, on every way out.
#[cfg(windows)]
struct End<'a> {
    tell: &'a dyn Fn(&str, f64),
    begun: std::cell::Cell<Option<f64>>,
}

#[cfg(windows)]
impl Drop for End<'_> {
    fn drop(&mut self) {
        if let Some(seconds) = self.begun.get() {
            (self.tell)("end", seconds);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_error_brings_the_app_back_and_cancel_does_not() {
        let signal = Arc::new(Signal::default());
        let running = signal.begin().unwrap();
        let failed = || Err::<Option<u8>, _>("No picture".to_string());
        assert!(has_news(&unless_cancelled(&running, failed())));
        assert!(has_news(&unless_cancelled(&running, Ok(Some(1)))));
        assert!(!has_news(&unless_cancelled(&running, Ok(None::<u8>))));
        signal.end(true);
        assert!(!has_news(&unless_cancelled(&running, failed())));
    }

    #[test]
    fn a_second_capture_is_refused_until_the_first_is_over() {
        let signal = Arc::new(Signal::default());
        let first = signal.begin().unwrap();
        assert_eq!(signal.begin().err().unwrap(), BUSY);
        drop(first);
        assert!(signal.begin().is_ok());
    }

    #[test]
    fn a_panic_frees_the_next_capture() {
        let signal = Arc::new(Signal::default());
        let running = signal.begin().unwrap();
        let _ = std::thread::spawn(move || {
            let _held = running;
            panic!("test");
        })
        .join();
        assert!(signal.begin().is_ok());
    }

    #[test]
    fn stop_keeps_cancel_throws_away_and_neither_reaches_the_next_capture() {
        let signal = Arc::new(Signal::default());
        signal.end(true);
        let running = signal.begin().unwrap();
        assert!(!running.asked_to_end());
        signal.end(false);
        assert!(running.asked_to_end() && !running.cancelled());
        signal.end(true);
        signal.end(false);
        assert!(running.cancelled());
        drop(running);
        assert!(!signal.begin().unwrap().asked_to_end());
    }

    #[test]
    fn a_new_main_page_ends_the_capture_and_an_extension_page_does_not() {
        let state = CaptureState::default();
        let running = state.signal.begin().unwrap();
        page_changed(&state, "extension-one");
        assert!(!running.asked_to_end());
        page_changed(&state, "main");
        assert!(running.cancelled());
    }

    #[test]
    fn the_page_reads_and_writes_choices_in_the_words_of_the_contract() {
        let choice = Choice { take: Take::Record, mode: Mode::Screen, microphone: true };
        assert_eq!(serde_json::to_string(&choice).unwrap(), r#"{"take":"record","mode":"screen","microphone":true}"#);
        let modes: Vec<Mode> = serde_json::from_str(r#"["area","window","screen","free"]"#).unwrap();
        assert_eq!(modes, [Mode::Area, Mode::Window, Mode::Screen, Mode::Free]);
        assert!(serde_json::from_str::<Mode>(r#""all""#).is_err());
    }

    #[test]
    fn a_free_form_is_refused_for_a_video_only() {
        assert!([Mode::Area, Mode::Window, Mode::Screen].into_iter().all(|mode| a_video_can_be(mode).is_ok()));
        assert!(a_video_can_be(Mode::Free).unwrap_err().starts_with("A video is always a rectangle"));
    }

    #[test]
    fn values_outside_the_limits_are_moved_to_the_nearest() {
        let limits = |json: &str| serde_json::from_str::<RecordOptions>(json).unwrap().limits();
        assert_eq!(limits(r#"{"max_seconds":20,"microphone":false}"#), (20.0, 10, 1280));
        assert_eq!(limits(r#"{"max_seconds":0,"fps":0,"max_side":1,"microphone":true}"#), (1.0, 1, 160));
        assert_eq!(limits(r#"{"max_seconds":1e9,"fps":60,"max_side":9999,"microphone":true}"#), (120.0, 15, 1920));
    }

    #[test]
    fn only_the_main_webview_is_admitted() {
        assert!(admit("main").is_ok());
        assert!(admit("extension-main").is_err());
        assert!(admit("browser-1").is_err());
    }

    /// The real permission list of the App, as the build made it.
    #[test]
    fn the_permission_list_refuses_extensions_and_remote_pages() {
        use tauri::ipc::Origin;
        let mut context: tauri::Context<tauri::Wry> = tauri::generate_context!();
        let authority = context.runtime_authority_mut();
        let remote = Origin::Remote { url: "https://example.com/".parse().unwrap() };
        for command in ["capture_support", "capture_choose", "capture_screenshot", "capture_record", "capture_stop", "capture_take", "capture_drop"] {
            assert!(authority.resolve_access(command, "main", "main", &Origin::Local).is_some(), "{command}");
            assert!(authority.resolve_access(command, "main", "extension-one", &Origin::Local).is_none(), "{command}");
            assert!(authority.resolve_access(command, "extension-one", "extension-one", &Origin::Local).is_none(), "{command}");
            assert!(authority.resolve_access(command, "main", "main", &remote).is_none(), "{command}");
        }
        assert!(authority.resolve_access("extension_guest_message", "main", "extension-one", &Origin::Local).is_some());
    }
}
