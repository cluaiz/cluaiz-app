//! The bar that asks what to capture: a picture or a video, and of what, and whether a video gets sound. It stays on top while the user goes to another
//! window or program, and takes neither the keyboard nor the focus from it.
use super::area::{px, Area};
use super::icon::{AREA, CAMERA, CROSS, LASSO, MONITOR, VIDEO, WINDOW};
use super::row::{microphone, Face, Look, Mic, Press, Row};
use super::strip::Strip;
use super::{screen, Choice, Mode, Running, Take};
use windows::core::w;
use windows::Win32::UI::WindowsAndMessaging::*;

/// What the page tells before the bar opens.
#[derive(Clone, Copy)]
pub struct Offer {
    /// There is a video button.
    pub record: bool,
    /// The longest recording the chosen model takes.
    pub seconds: Option<f64>,
}

/// From left to right: grip, camera and video, for a video the microphone, the four modes, close.
pub fn row(dpi: u32, offer: Offer, take: Take, sound: bool) -> Row {
    let video = take == Take::Record;
    let chosen = |on: bool, look: Look| if on { look } else { Look::Plain };
    let mut takes = vec![(Press::Take(Take::Screenshot), Face::Icon(&CAMERA), chosen(!video, Look::Chosen), "Screenshot".to_string())];
    if offer.record {
        let tip = match offer.seconds {
            Some(seconds) => format!("Record video, up to {} s", seconds.floor()),
            None => "Record video".into(),
        };
        takes.push((Press::Take(Take::Record), Face::Icon(&VIDEO), chosen(video, Look::ChosenRed), tip));
    }
    let (free, free_tip) = if video { (Look::Off, "A video is always a rectangle") } else { (Look::Plain, "Free form") };
    let mut row = Row::new(dpi);
    row.grip();
    row.gap();
    row.group(true, takes);
    row.gap();
    if video {
        row.group(true, microphone(if sound { Mic::On(0) } else { Mic::Off }));
        row.gap();
    }
    row.divider();
    row.gap();
    row.group(false, vec![
        (Press::Mode(Mode::Area), Face::Icon(&AREA), Look::Plain, "Area".into()),
        (Press::Mode(Mode::Window), Face::Icon(&WINDOW), Look::Plain, "Window".into()),
        (Press::Mode(Mode::Screen), Face::Icon(&MONITOR), Look::Plain, "Full screen".into()),
        (Press::Mode(Mode::Free), Face::Icon(&LASSO), free, free_tip.into()),
    ]);
    row.gap();
    row.divider();
    row.gap();
    row.group(false, vec![(Press::Close, Face::Icon(&CROSS), Look::Plain, "Close".into())]);
    row.end()
}

fn top_of(monitor: Area, row: &Row) -> (i32, i32) {
    (monitor.x + (monitor.w - row.w) / 2, monitor.y + px(12, row.dpi))
}

/// Waits until the user presses a mode or closes the bar (`None`). Also gives a place on the monitor the bar was
/// pressed on. `sound`: the microphone is on; `switched` is told when the user changes that. Nothing listens here yet.
pub fn choose(running: &Running, offer: Offer, sound: bool, switched: &dyn Fn(bool)) -> Result<Option<(Choice, (i32, i32))>, String> {
    let (monitor, dpi) = screen::monitor_at(screen::pointer());
    let (mut take, mut sound) = (Take::Screenshot, sound);
    let mut strip = Strip::new(w!("CluaizCaptureChoice"), w!("Capture screen"), dpi, Some(top_of), move |dpi| row(dpi, offer, take, sound))?;
    strip.appear(top_of(monitor, &row(dpi, offer, take, sound)));
    unsafe {
        // Looks at `running` some times a second, also when nothing happens.
        SetTimer(Some(strip.window()), 1, 100, None);
        let mut message = MSG::default();
        while !running.asked_to_end() && GetMessageW(&mut message, None, 0, 0).as_bool() {
            DispatchMessageW(&message);
            match strip.pressed() {
                Some(Press::Take(now)) => {
                    take = now;
                    strip.change(move |dpi| row(dpi, offer, take, sound));
                }
                Some(Press::Microphone) => {
                    sound = !sound;
                    switched(sound);
                    strip.change(move |dpi| row(dpi, offer, take, sound));
                }
                Some(Press::Mode(mode)) => return Ok((!running.asked_to_end()).then(|| (Choice { take, mode, microphone: sound }, screen::pointer()))),
                Some(_) => break,
                None => {}
            }
        }
    }
    Ok(None)
}
