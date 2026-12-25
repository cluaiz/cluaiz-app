//! The recording itself: a picture of the area some times a second, and what the microphone hears, until Stop, Cancel
//! or the longest time.
use super::area::Area;
use super::bar::{Bar, Shown};
use super::film::{Film, Write};
use super::microphone::{clock, Listen, News, Open, Reason};
use super::row::{Mic, Press};
use super::screen::{self, Picture};
use super::sound::{level, Sound, Track};
use super::Running;
use std::time::{Duration, Instant};
use windows::Win32::Graphics::Gdi::{DeleteObject, HDC};
use windows::Win32::UI::WindowsAndMessaging::*;

pub struct Recorded {
    pub seconds: f64,
    /// False when the user pressed Stop.
    pub reached_max: bool,
    /// Nothing when nobody could be heard.
    pub sound: Option<Sound>,
    /// Why the microphone, which should have been on, was not.
    pub missing: Option<Reason>,
}

pub enum Event {
    /// 0 at the start, then every full second.
    Second(u32),
    /// The user switched the microphone on or off.
    Microphone(bool),
}

/// The microphone while recording. Off means closed: nothing is heard and Windows shows that nobody listens.
pub struct Voice<'a> {
    open: &'a Open<'a>,
    now: Option<Box<dyn Listen>>,
    missing: Option<Reason>,
    track: Track,
    /// The first picture, on the clock of the samples.
    began: f64,
    level: u8,
}

impl<'a> Voice<'a> {
    /// Opens at once when `on`; that can take longer than the first picture, and until then the clip is silent.
    pub fn new(on: bool, max_seconds: f64, open: &'a Open<'a>) -> Self {
        Self { open, now: on.then(open), missing: None, track: Track::new(max_seconds), began: 0.0, level: 0 }
    }

    fn shown(&self) -> Mic {
        match (&self.now, self.missing) {
            (_, Some(reason)) => Mic::Missing(reason.tip()),
            (Some(_), None) => Mic::On(self.level),
            (None, None) => Mic::Off,
        }
    }

    /// One that failed is tried again. Gives whether the user wants it on.
    fn switch(&mut self) -> bool {
        match self.now.take() {
            Some(mut open) => self.take(open.end()),
            None => {
                self.missing = None;
                self.now = Some((self.open)());
            }
        }
        self.level = 0;
        self.now.is_some()
    }

    fn listen(&mut self) {
        let news = self.now.as_mut().map(|open| open.news()).unwrap_or_default();
        self.take(news);
    }

    fn take(&mut self, news: Vec<News>) {
        let mut loudest = 0;
        for news in news {
            match news {
                News::Heard { at, samples } => {
                    loudest = loudest.max(level(&samples));
                    self.track.add(at - self.began, &samples);
                }
                News::Gone(reason) => {
                    self.missing = Some(reason);
                    self.now = None;
                }
            }
        }
        // Up at once and down slowly, as on every meter.
        self.level = loudest.max(self.level.saturating_sub(1));
    }
}

/// `None` when cancelled.
#[allow(clippy::too_many_arguments)]
pub fn record(
    area: Area,
    to: (i32, i32),
    fps: u32,
    max_seconds: f64,
    running: &Running,
    write: &mut Write,
    mut voice: Voice,
    tell: &dyn Fn(Event),
) -> Result<Option<Recorded>, String> {
    screen::settle();
    let picture = Picture::of_screen(area)?;
    let mut bar = Bar::open(area, Shown::new(0.0, max_seconds, voice.shown()))?;
    let mut write = |frame: &[u8], start: f64, length: f64| write(frame, start, length);
    let mut film = Film::new((area.w, area.h), to, &mut write);
    let start = Instant::now();
    voice.began = clock();
    let every = 1.0 / fps as f64;
    let (mut next, mut second) = (0.0, 0);
    tell(Event::Second(0));
    let reached_max = loop {
        let mut pressed = bar.listen();
        if pressed == Some(Press::Microphone) {
            tell(Event::Microphone(voice.switch()));
            pressed = None;
        }
        voice.listen();
        if pressed == Some(Press::Cancel) || running.cancelled() {
            return Ok(None);
        }
        let now = start.elapsed().as_secs_f64();
        if pressed.is_some() || running.asked_to_end() {
            break false;
        }
        if now >= max_seconds {
            break true;
        }
        if now as u32 > second {
            second = now as u32;
            tell(Event::Second(second));
        }
        bar.show(Shown::new(now, max_seconds, voice.shown()));
        if now >= next {
            // While Windows refuses (locked screen), the last picture stays.
            if picture.copy_screen(area).is_ok() {
                draw_pointer(picture.dc, area);
                film.add(picture.pixels(), now)?;
            } else if now > 1.0 && film.is_empty() {
                return Err("Windows does not allow a picture of the screen right now.".into());
            }
            // The next point of a fixed raster; what a slow moment missed is left out.
            next = ((start.elapsed().as_secs_f64() / every).floor() + 1.0) * every;
        }
        // The level moves at least ten times a second, however few pictures are taken.
        let rest = (next.min(max_seconds) - start.elapsed().as_secs_f64()).clamp(0.0, 0.1);
        unsafe { MsgWaitForMultipleObjects(None, false, Duration::from_secs_f64(rest).as_millis() as u32 + 1, QS_ALLINPUT) };
    };
    let seconds = start.elapsed().as_secs_f64().min(max_seconds);
    drop(bar);
    if let Some(mut open) = voice.now.take() {
        voice.take(open.end());
    }
    film.finish(seconds)?;
    Ok(Some(Recorded { seconds, reached_max, sound: voice.track.finish(seconds), missing: voice.missing }))
}

/// A copy of the screen has no pointer; draws the current one where it is.
fn draw_pointer(dc: HDC, area: Area) {
    unsafe {
        let mut now = CURSORINFO { cbSize: std::mem::size_of::<CURSORINFO>() as u32, ..Default::default() };
        if GetCursorInfo(&mut now).is_err() || now.flags != CURSOR_SHOWING {
            return;
        }
        let mut about = ICONINFO::default();
        if GetIconInfo(now.hCursor.into(), &mut about).is_err() {
            return;
        }
        let (x, y) = (now.ptScreenPos.x - about.xHotspot as i32, now.ptScreenPos.y - about.yHotspot as i32);
        let _ = DrawIconEx(dc, x - area.x, y - area.y, now.hCursor.into(), 0, 0, 0, None, DI_NORMAL);
        for bitmap in [about.hbmMask, about.hbmColor] {
            let _ = DeleteObject(bitmap.into());
        }
    }
}
