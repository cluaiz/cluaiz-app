//! MP4, GIF, single pictures or the sound out of one recording, small enough for the limit of the model.
use super::animation::{Animation, Colours};
use super::image::{fit, from_nv12, to_nv12, Scaler};
use super::mux::with_sound;
use super::picture::jpeg;
use super::sound::Sound;
use super::video::{decode, Encoder};
use serde_json::{json, Value};

/// Quality of the recording itself.
pub const QUALITY: u32 = 70;
/// Differences up to this, per channel, come from the video, not from the screen.
const SAME: u8 = 16;
const TOO_LARGE: &str = "The clip does not fit into the limit, not even in its smallest version. Record a shorter time or a smaller area.";

/// A finished recording, in memory only.
pub struct Clip {
    pub id: String,
    /// With its sound.
    pub mp4: Vec<u8>,
    pub sound: Option<Sound>,
    pub w: i32,
    pub h: i32,
    pub seconds: f64,
    pub fps: u32,
}

type Made = Result<(Value, Vec<u8>), String>;

/// One version of a clip: long side, quality (of its kind) and frames per second at most.
struct Step(i32, u32, f64);

const GIF: [Step; 7] = [Step(800, 127, 10.0), Step(800, 63, 8.0), Step(640, 63, 8.0), Step(480, 63, 6.0), Step(360, 31, 5.0), Step(240, 31, 3.0), Step(160, 15, 2.0)];
const MP4: [Step; 6] = [Step(1920, 50, 15.0), Step(1920, 30, 15.0), Step(960, 40, 10.0), Step(640, 35, 8.0), Step(426, 30, 5.0), Step(256, 20, 2.0)];
const JPEG: [Step; 6] = [Step(1920, 85, 0.0), Step(1920, 65, 0.0), Step(1280, 65, 0.0), Step(960, 55, 0.0), Step(640, 50, 0.0), Step(320, 40, 0.0)];

impl Clip {
    pub fn take(&self, kind: &str, count: usize, most: usize) -> Made {
        match kind {
            "mp4" => self.mp4(most),
            "gif" => self.first_that_fits(&GIF, |step| self.gif(step, most)),
            "frames" => self.first_that_fits(&JPEG, |step| self.frames(step, count.clamp(1, 32), most)),
            "sound" => self.wav(most),
            _ => Err("A clip can be taken as mp4, gif, frames or sound.".into()),
        }
    }

    fn first_that_fits(&self, steps: &[Step], make: impl Fn(&Step) -> Result<Option<(Value, Vec<u8>)>, String>) -> Made {
        for step in steps {
            if let Some(made) = make(step)? {
                return Ok(made);
            }
        }
        Err(TOO_LARGE.into())
    }

    fn header(&self, mime: &str, (w, h): (i32, i32)) -> Value {
        json!({ "mime": mime, "width": w, "height": h, "seconds": self.seconds })
    }

    /// Frames in the size of the step, no more per second than it allows.
    fn each(&self, step: &Step, mut each: impl FnMut(&[u8], f64) -> Result<bool, String>) -> Result<(), String> {
        let to = fit(self.w, self.h, step.0);
        let scaler = Scaler::new((self.w, self.h), to, 3);
        let mut small = vec![0; (to.0 * to.1 * 3) as usize];
        let mut last = 0u64;
        let mut started = false;
        decode(&self.mp4, |frame| {
            // Frames are dropped by a fixed raster of times, so that they stay even.
            let slot = if step.2 > 0.0 { (frame.time * step.2 + 0.01) as u64 } else { u64::MAX };
            if started && step.2 > 0.0 && slot == last {
                return Ok(true);
            }
            (started, last) = (true, slot);
            let picture = from_nv12(frame.nv12, frame.line, frame.lines, self.w as usize, self.h as usize);
            if to == (self.w, self.h) {
                return each(&picture, frame.time);
            }
            scaler.run(&picture, &mut small, 0..to.1 as usize);
            each(&small, frame.time)
        })
    }

    fn mp4(&self, most: usize) -> Made {
        if self.mp4.len() <= most {
            return Ok((self.header("video/mp4", (self.w, self.h)), self.mp4.clone()));
        }
        self.first_that_fits(&MP4, |step| {
            let (w, h) = fit(self.w, self.h, step.0);
            let mut encoder = Encoder::new(w, h, (self.fps as f64).min(step.2) as u32, step.1)?;
            let mut nv12 = vec![0; (w * h * 3 / 2) as usize];
            let mut since = None;
            self.each(step, |bgr, time| {
                if let Some(since) = since.replace(time) {
                    encoder.add(&nv12, since, time - since)?;
                }
                to_nv12(bgr, 3, w as usize, h as usize, 0..h as usize, &mut nv12);
                Ok(true)
            })?;
            if let Some(since) = since {
                encoder.add(&nv12, since, (self.seconds - since).max(0.01))?;
            }
            let mut bytes = encoder.finish()?;
            if let Some(sound) = &self.sound {
                bytes = with_sound(&bytes, &sound.samples)?;
            }
            Ok((bytes.len() <= most).then(|| (self.header("video/mp4", (w, h)), bytes)))
        })
    }

    fn wav(&self, most: usize) -> Made {
        let sound = self.sound.as_ref().ok_or("This recording has no sound.")?;
        let bytes = sound.wav();
        if bytes.len() > most {
            return Err(TOO_LARGE.into());
        }
        let spoken: Vec<Value> = sound.spoken.iter().map(|part| json!({ "start": hundredths(part.start), "end": hundredths(part.end) })).collect();
        Ok((json!({ "mime": "audio/wav", "seconds": self.seconds, "spoken": spoken }), bytes))
    }

    fn gif(&self, step: &Step, most: usize) -> Result<Option<(Value, Vec<u8>)>, String> {
        let (w, h) = fit(self.w, self.h, step.0);
        let mut colours = Colours::new();
        self.each(step, |bgr, _| {
            colours.add(bgr);
            Ok(true)
        })?;
        let mut animation = Animation::new(w, h, colours.palette(step.1 as usize))?;
        self.each(step, |bgr, time| {
            animation.add(bgr, time)?;
            Ok(animation.size() <= most)
        })?;
        let bytes = animation.finish(self.seconds)?;
        Ok((bytes.len() <= most).then(|| (self.header("image/gif", (w, h)), bytes)))
    }

    fn frames(&self, step: &Step, count: usize, most: usize) -> Result<Option<(Value, Vec<u8>)>, String> {
        let (w, h) = fit(self.w, self.h, step.0);
        let mut times = moments(self.seconds, count).into_iter().peekable();
        let (mut bytes, mut list) = (Vec::new(), Vec::new());
        let mut shown: Vec<u8> = Vec::new();
        let mut keep = |picture: &[u8], time: f64| -> Result<(), String> {
            let same = shown.len() == picture.len() && shown.iter().zip(picture).all(|(a, b)| a.abs_diff(*b) <= SAME);
            if !same {
                shown = picture.to_vec();
                let made = jpeg(picture, w, h, step.1 as f32 / 100.0)?;
                list.push(json!({ "time": hundredths(time), "offset": bytes.len(), "length": made.len() }));
                bytes.extend(made);
            }
            Ok(())
        };
        // A moment shows the frame that began last before it.
        let mut current: Vec<u8> = Vec::new();
        self.each(step, |picture, time| {
            while !current.is_empty() && times.peek().is_some_and(|moment| *moment < time) {
                keep(&current, times.next().unwrap_or(time))?;
            }
            current = picture.to_vec();
            Ok(times.peek().is_some())
        })?;
        for moment in times {
            keep(&current, moment)?;
        }
        Ok((bytes.len() <= most).then(|| (json!({ "mime": "image/jpeg", "width": w, "height": h, "frames": list }), bytes)))
    }
}

fn hundredths(seconds: f64) -> f64 {
    (seconds * 100.0).round() / 100.0
}

/// Evenly spaced, the beginning and the end included; a single one is in the middle.
fn moments(seconds: f64, count: usize) -> Vec<f64> {
    if count == 1 {
        return vec![seconds / 2.0];
    }
    (0..count).map(|i| seconds * i as f64 / (count - 1) as f64).collect()
}
