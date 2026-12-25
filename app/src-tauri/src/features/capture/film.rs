//! From pictures of the screen to video frames. A picture that looks like the last one is not converted or encoded
//! again; the frame before it is only shown for longer.
use super::image::{changed_rows, to_nv12, Scaler};

/// A still screen gets a frame this often (seconds), so that every player and model can seek in the clip. Such a
/// frame takes a few bytes.
const REPEAT: f64 = 1.0;

/// Takes a frame, the time it begins and how long it is shown, in seconds.
pub type Write<'a> = dyn FnMut(&[u8], f64, f64) -> Result<(), String> + 'a;

pub struct Film<'a> {
    write: &'a mut Write<'a>,
    scaler: Scaler,
    size: (usize, usize),
    before: Vec<u8>,
    scaled: Vec<u8>,
    nv12: Vec<u8>,
    since: f64,
}

impl<'a> Film<'a> {
    pub fn new(from: (i32, i32), to: (i32, i32), write: &'a mut Write<'a>) -> Self {
        let size = (to.0 as usize, to.1 as usize);
        Self {
            write,
            scaler: Scaler::new(from, to, 4),
            size,
            before: Vec::new(),
            scaled: vec![0; size.0 * size.1 * 4],
            nv12: vec![0; size.0 * size.1 * 3 / 2],
            since: 0.0,
        }
    }

    /// The screen at `time`, four bytes per pixel.
    pub fn add(&mut self, picture: &[u8], time: f64) -> Result<(), String> {
        let (w, h) = self.size;
        let first = self.before.is_empty();
        let changed = if first {
            self.before = picture.to_vec();
            Some(0..h)
        } else {
            let line = self.scaler.source_width() * 4;
            changed_rows(&self.before, picture, line).map(|rows| {
                let bytes = rows.start * line..rows.end * line;
                self.before[bytes.clone()].copy_from_slice(&picture[bytes]);
                self.scaler.rows(rows)
            })
        };
        if !first && (changed.is_some() || time - self.since >= REPEAT) {
            (self.write)(&self.nv12, self.since, time - self.since)?;
            self.since = time;
        }
        if let Some(rows) = changed {
            self.scaler.run(picture, &mut self.scaled, rows.clone());
            to_nv12(&self.scaled, 4, w, h, rows, &mut self.nv12);
        }
        Ok(())
    }

    pub fn is_empty(&self) -> bool {
        self.before.is_empty()
    }

    pub fn finish(self, end: f64) -> Result<(), String> {
        if self.before.is_empty() {
            return Err("Nothing was recorded.".into());
        }
        (self.write)(&self.nv12, self.since, (end - self.since).max(0.01))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_still_screen_gives_one_frame_a_second_and_the_times_have_no_gap() {
        let mut frames = Vec::new();
        let mut write = |_: &[u8], start: f64, length: f64| {
            frames.push((start, length));
            Ok(())
        };
        let mut film = Film::new((64, 64), (64, 64), &mut write);
        for i in 0..50 {
            film.add(&[90; 64 * 64 * 4], i as f64 / 10.0).unwrap();
        }
        film.finish(5.0).unwrap();
        assert_eq!(frames.len(), 5);
        let mut end = 0.0;
        for (start, length) in frames {
            assert!((start - end).abs() < 1e-9);
            end = start + length;
        }
        assert_eq!(end, 5.0);
    }

    #[test]
    fn every_change_is_one_frame_that_shows_it() {
        let mut frames = Vec::new();
        let mut write = |frame: &[u8], start: f64, _: f64| {
            frames.push((frame[10 * 64], start));
            Ok(())
        };
        let mut picture = vec![0u8; 64 * 64 * 4];
        let mut film = Film::new((64, 64), (64, 64), &mut write);
        film.add(&picture, 0.0).unwrap();
        film.add(&picture, 0.1).unwrap();
        picture[10 * 64 * 4..11 * 64 * 4].fill(255);
        film.add(&picture, 0.2).unwrap();
        film.add(&picture, 0.3).unwrap();
        film.finish(0.4).unwrap();
        assert_eq!(frames, [(16, 0.0), (235, 0.2)]);
    }

    #[test]
    fn nothing_recorded_is_an_error() {
        let mut write = |_: &[u8], _: f64, _: f64| Ok(());
        assert!(Film::new((64, 64), (64, 64), &mut write).finish(1.0).is_err());
    }
}
