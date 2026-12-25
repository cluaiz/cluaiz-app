//! Animated GIF: one palette for the whole clip, and per frame only the rectangle that changed, with the pixels that
//! did not change left transparent.
use gif::{DisposalMethod, Encoder, Frame, Repeat};
use std::borrow::Cow;

/// Video leaves small differences where nothing moved. Less than this per channel counts as unchanged.
const SAME: u8 = 10;

fn bin(p: &[u8]) -> usize {
    (p[2] as usize >> 3) << 10 | (p[1] as usize >> 3) << 5 | p[0] as usize >> 3
}

/// How often each colour occurs, in steps of 8 per channel.
pub struct Colours {
    count: Vec<u64>,
    sum: Vec<[u64; 3]>,
}

impl Colours {
    pub fn new() -> Self {
        Self { count: vec![0; 1 << 15], sum: vec![[0; 3]; 1 << 15] }
    }

    pub fn add(&mut self, bgr: &[u8]) {
        for pixel in bgr.chunks_exact(3) {
            let i = bin(pixel);
            self.count[i] += 1;
            for channel in 0..3 {
                self.sum[i][channel] += pixel[channel] as u64;
            }
        }
    }

    /// Median cut: the group of colours that is largest and widest is halved until there are `most` groups.
    pub fn palette(&self, most: usize) -> Palette {
        struct Group {
            bins: Vec<usize>,
            count: u64,
            weight: f64,
            channel: usize,
        }
        let mean = |i: usize| self.sum[i].map(|sum| (sum / self.count[i].max(1)) as i32);
        let group = |bins: Vec<usize>| {
            let count: u64 = bins.iter().map(|i| self.count[*i]).sum();
            let (mut range, mut channel) = (0, 0);
            for c in 0..3 {
                let values = bins.iter().map(|i| mean(*i)[c]);
                let wide = values.clone().max().unwrap_or(0) - values.min().unwrap_or(0);
                if wide > range {
                    (range, channel) = (wide, c);
                }
            }
            // The square root keeps small but different things, such as a red button, from being lost to large areas.
            Group { weight: (count as f64).sqrt() * range as f64, bins, count, channel }
        };
        let mut groups = vec![group((0..1 << 15).filter(|i| self.count[*i] > 0).collect())];
        while groups.len() < most {
            let heaviest = (0..groups.len()).max_by(|a, b| groups[*a].weight.total_cmp(&groups[*b].weight)).unwrap_or(0);
            if groups[heaviest].weight == 0.0 {
                break;
            }
            let Group { mut bins, count, channel, .. } = groups.swap_remove(heaviest);
            bins.sort_by_key(|i| mean(*i)[channel]);
            let mut seen = 0;
            let half = bins.iter().position(|i| {
                seen += self.count[*i];
                seen * 2 >= count
            });
            let right = bins.split_off((half.unwrap_or(0) + 1).min(bins.len() - 1));
            groups.push(group(bins));
            groups.push(group(right));
        }
        let mut palette = Palette { rgb: Vec::new(), index: vec![0; 1 << 15] };
        for (number, Group { bins, count, .. }) in groups.iter().enumerate() {
            let total = bins.iter().fold([0u64; 3], |sum, i| [0, 1, 2].map(|c| sum[c] + self.sum[*i][c]));
            let [b, g, r] = total.map(|sum| (sum / (*count).max(1)) as u8);
            palette.rgb.extend([r, g, b]);
            for i in bins {
                palette.index[*i] = number as u8;
            }
        }
        palette
    }
}

pub struct Palette {
    rgb: Vec<u8>,
    index: Vec<u8>,
}

pub struct Animation {
    encoder: Encoder<Vec<u8>>,
    palette: Palette,
    clear: u8,
    w: usize,
    /// What a viewer shows now, in the colours of the video.
    shown: Vec<u8>,
    waiting: Option<Frame<'static>>,
    since: f64,
}

impl Animation {
    pub fn new(w: i32, h: i32, mut palette: Palette) -> Result<Self, String> {
        let clear = (palette.rgb.len() / 3) as u8;
        palette.rgb.extend([0, 0, 0]);
        let mut encoder = Encoder::new(Vec::new(), w as u16, h as u16, &palette.rgb).map_err(|error| error.to_string())?;
        encoder.set_repeat(Repeat::Infinite).map_err(|error| error.to_string())?;
        Ok(Self { encoder, palette, clear, w: w as usize, shown: Vec::new(), waiting: None, since: 0.0 })
    }

    /// Bytes so far.
    pub fn size(&self) -> usize {
        self.encoder.get_ref().len()
    }

    /// The picture from `time` (seconds) on. One that looks like the last costs nothing.
    pub fn add(&mut self, bgr: &[u8], time: f64) -> Result<(), String> {
        let w = self.w;
        if self.shown.is_empty() {
            self.shown = bgr.to_vec();
            let pixels: Vec<u8> = bgr.chunks_exact(3).map(|p| self.palette.index[bin(p)]).collect();
            self.waiting = Some(self.frame(0, 0, w, bgr.len() / 3 / w, pixels));
            return Ok(());
        }
        let differs = |a: &[u8], b: &[u8]| a.iter().zip(b).any(|(a, b)| a.abs_diff(*b) > SAME);
        let (mut left, mut right, mut top, mut bottom) = (w, 0, usize::MAX, 0);
        for (y, (new, old)) in bgr.chunks_exact(w * 3).zip(self.shown.chunks_exact(w * 3)).enumerate() {
            if new == old {
                continue;
            }
            for (x, (new, old)) in new.chunks_exact(3).zip(old.chunks_exact(3)).enumerate() {
                if differs(new, old) {
                    (left, right, top, bottom) = (left.min(x), right.max(x + 1), top.min(y), y + 1);
                }
            }
        }
        if right == 0 {
            return Ok(());
        }
        let mut pixels = Vec::with_capacity((right - left) * (bottom - top));
        for y in top..bottom {
            for x in left..right {
                let at = (y * w + x) * 3;
                let new = &bgr[at..at + 3];
                pixels.push(if differs(new, &self.shown[at..at + 3]) {
                    self.shown[at..at + 3].copy_from_slice(new);
                    self.palette.index[bin(new)]
                } else {
                    self.clear
                });
            }
        }
        let frame = self.frame(left, top, right - left, bottom - top, pixels);
        self.write(time)?;
        self.waiting = Some(frame);
        Ok(())
    }

    pub fn finish(mut self, end: f64) -> Result<Vec<u8>, String> {
        self.write(end)?;
        self.encoder.into_inner().map_err(|error| error.to_string())
    }

    fn frame(&self, left: usize, top: usize, w: usize, h: usize, pixels: Vec<u8>) -> Frame<'static> {
        Frame {
            left: left as u16,
            top: top as u16,
            width: w as u16,
            height: h as u16,
            dispose: DisposalMethod::Keep,
            transparent: Some(self.clear),
            buffer: Cow::Owned(pixels),
            ..Default::default()
        }
    }

    /// Writes the waiting frame, which is shown until `until`. GIF counts in hundredths of a second.
    fn write(&mut self, until: f64) -> Result<(), String> {
        if let Some(mut frame) = self.waiting.take() {
            let hundredths = (until * 100.0).round() - (self.since * 100.0).round();
            frame.delay = hundredths.clamp(2.0, 65535.0) as u16;
            self.encoder.write_frame(&frame).map_err(|error| error.to_string())?;
        }
        self.since = until;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn picture(w: usize, h: usize, square: usize) -> Vec<u8> {
        let mut bgr = [250u8, 250, 250].repeat(w * h);
        for y in 10..20 {
            for x in square..square + 10 {
                bgr[(y * w + x) * 3..][..3].copy_from_slice(&[40, 40, 220]);
            }
        }
        bgr
    }

    fn make(frames: &[(Vec<u8>, f64)], w: i32, h: i32, end: f64) -> Vec<u8> {
        let mut all = Colours::new();
        frames.iter().for_each(|(bgr, _)| all.add(bgr));
        let mut animation = Animation::new(w, h, all.palette(64)).unwrap();
        for (bgr, time) in frames {
            animation.add(bgr, *time).unwrap();
        }
        animation.finish(end).unwrap()
    }

    fn read(bytes: &[u8]) -> Vec<Frame<'static>> {
        let mut decoder = gif::DecodeOptions::new().read_info(bytes).unwrap();
        let mut frames = Vec::new();
        while let Some(frame) = decoder.read_next_frame().unwrap() {
            frames.push(frame.clone());
        }
        frames
    }

    #[test]
    fn only_the_changed_rectangle_is_written_and_a_still_picture_is_one_frame() {
        let same = picture(100, 60, 10);
        let moved = picture(100, 60, 14);
        let frames = read(&make(&[(same.clone(), 0.0), (same.clone(), 1.0), (moved.clone(), 1.5), (moved, 2.0)], 100, 60, 3.0));
        assert_eq!(frames.len(), 2);
        assert_eq!((frames[0].width, frames[0].height, frames[0].delay), (100, 60, 150));
        assert_eq!((frames[1].left, frames[1].top, frames[1].width, frames[1].height, frames[1].delay), (10, 10, 14, 10, 150));
        let still = read(&make(&[(same.clone(), 0.0), (same, 9.0)], 100, 60, 10.0));
        assert_eq!(still.iter().map(|f| f.delay).collect::<Vec<_>>(), [1000]);
    }

    #[test]
    fn times_add_up_without_drift() {
        let frames: Vec<_> = (0..30).map(|i| (picture(100, 60, i), i as f64 / 7.0)).collect();
        let total: u32 = read(&make(&frames, 100, 60, 30.0 / 7.0)).iter().map(|f| f.delay as u32).sum();
        assert_eq!(total, 429);
    }

    #[test]
    fn noise_of_the_video_is_not_a_change() {
        let first = picture(50, 40, 5);
        let noisy: Vec<u8> = first.iter().enumerate().map(|(i, v)| v.saturating_sub((i % 5) as u8)).collect();
        assert_eq!(read(&make(&[(first, 0.0), (noisy, 0.5)], 50, 40, 1.0)).len(), 1);
    }

    #[test]
    fn few_colours_stay_exact_and_many_stay_near() {
        let mut all = Colours::new();
        all.add(&picture(60, 40, 20));
        let palette = all.palette(64);
        assert_eq!(palette.rgb.len(), 6);
        assert_eq!(&palette.rgb[palette.index[bin(&[40, 40, 220])] as usize * 3..][..3], [220, 40, 40]);
        let many: Vec<u8> = (0..256 * 64).flat_map(|i| [(i % 256) as u8, (i / 256 * 4) as u8, 128]).collect();
        let mut all = Colours::new();
        all.add(&many);
        let palette = all.palette(127);
        assert_eq!(palette.rgb.len(), 127 * 3);
        for p in many.chunks_exact(3) {
            let near = &palette.rgb[palette.index[bin(p)] as usize * 3..][..3];
            assert!(near[2].abs_diff(p[0]) < 40 && near[1].abs_diff(p[1]) < 40);
        }
    }
}
