//! Scaling and colour conversion between the screen (blue, green, red, unused) and video (NV12: brightness for every
//! pixel, colour for every second one). BT.601, limited range: the encoder writes no colour label, and this is what
//! ffmpeg, which most model servers read video with, takes an unlabelled video for.
use std::ops::Range;

/// The size of a clip: the long side at most `max_side`, never larger than the area. Both sides even, as H.264
/// needs, and at least 48, the smallest size the Windows encoder takes.
pub fn fit(w: i32, h: i32, max_side: i32) -> (i32, i32) {
    let long = w.max(h) as f64;
    let scale = (max_side as f64 / long).min(1.0).max(48.0 / w.min(h) as f64).min(4096.0 / long).min(1.0);
    let side = |n: i32| ((n as f64 * scale / 2.0).round() as i32 * 2).max(48);
    (side(w), side(h))
}

/// First and last row (exclusive) that differ, or `None` when both pictures are the same.
pub fn changed_rows(a: &[u8], b: &[u8], row: usize) -> Option<Range<usize>> {
    let rows = || a.chunks_exact(row).zip(b.chunks_exact(row));
    let first = rows().position(|(a, b)| a != b)?;
    let last = rows().rposition(|(a, b)| a != b)?;
    Some(first..last + 1)
}

/// For every target pixel: the source pixels it covers and how much of each (sum 256).
fn shares(from: usize, to: usize) -> Vec<(usize, Vec<u32>)> {
    let step = from as f64 / to as f64;
    (0..to)
        .map(|i| {
            let (start, end) = (i as f64 * step, ((i + 1) as f64 * step).min(from as f64));
            let first = (start as usize).min(from - 1);
            let last = (end.ceil() as usize).clamp(first + 1, from);
            let mut parts: Vec<u32> = (first..last)
                .map(|s| (((end.min(s as f64 + 1.0) - start.max(s as f64)).max(0.0) / step) * 256.0).round() as u32)
                .collect();
            let missing = 256 - parts.iter().sum::<u32>() as i32;
            let middle = parts.len() / 2;
            parts[middle] = (parts[middle] as i32 + missing).max(0) as u32;
            (first, parts)
        })
        .collect()
}

/// Makes pictures smaller by averaging, so that text stays readable.
pub struct Scaler {
    from: (usize, usize),
    to: (usize, usize),
    channels: usize,
    across: Vec<(usize, Vec<u32>)>,
    down: Vec<(usize, Vec<u32>)>,
}

impl Scaler {
    pub fn new(from: (i32, i32), to: (i32, i32), channels: usize) -> Self {
        let size = |(w, h): (i32, i32)| (w as usize, h as usize);
        let (from, to) = (size(from), size(to));
        Self { from, to, channels, across: shares(from.0, to.0), down: shares(from.1, to.1) }
    }

    pub fn source_width(&self) -> usize {
        self.from.0
    }

    /// The target rows that show any of these source rows.
    pub fn rows(&self, source: Range<usize>) -> Range<usize> {
        let first = self.down.iter().position(|(start, parts)| start + parts.len() > source.start).unwrap_or(0);
        let last = self.down.iter().rposition(|(start, _)| *start < source.end).unwrap_or(self.to.1 - 1);
        first..last + 1
    }

    pub fn run(&self, source: &[u8], target: &mut [u8], rows: Range<usize>) {
        let (n, line, out) = (self.channels, self.from.0 * self.channels, self.to.0 * self.channels);
        if self.from == self.to {
            target[rows.start * out..rows.end * out].copy_from_slice(&source[rows.start * line..rows.end * line]);
            return;
        }
        let mut sums = vec![0u32; self.to.0 * 3];
        for y in rows {
            sums.fill(0);
            let (first, parts) = &self.down[y];
            for (i, down) in parts.iter().enumerate() {
                let row = &source[(first + i) * line..][..line];
                for ((start, across), sum) in self.across.iter().zip(sums.chunks_exact_mut(3)) {
                    for (pixel, across) in row[start * n..].chunks_exact(n).zip(across) {
                        let share = down * across;
                        sum[0] += pixel[0] as u32 * share;
                        sum[1] += pixel[1] as u32 * share;
                        sum[2] += pixel[2] as u32 * share;
                    }
                }
            }
            for (pixel, sum) in target[y * out..][..out].chunks_exact_mut(n).zip(sums.chunks_exact(3)) {
                for channel in 0..3 {
                    pixel[channel] = ((sum[channel] + 32768) >> 16).min(255) as u8;
                }
            }
        }
    }
}

/// Writes these rows of a picture with `n` bytes per pixel into an NV12 picture of the same, even size.
pub fn to_nv12(picture: &[u8], n: usize, w: usize, h: usize, rows: Range<usize>, nv12: &mut [u8]) {
    let (light, colour) = nv12.split_at_mut(w * h);
    let rows = (rows.start & !1)..((rows.end + 1) & !1);
    for y in rows.clone() {
        for (pixel, out) in picture[y * w * n..][..w * n].chunks_exact(n).zip(&mut light[y * w..][..w]) {
            let (b, g, r) = (pixel[0] as i32, pixel[1] as i32, pixel[2] as i32);
            *out = (((16829 * r + 33039 * g + 6416 * b + 32768) >> 16) + 16) as u8;
        }
    }
    for y in rows.step_by(2) {
        let (top, bottom) = (&picture[y * w * n..][..w * n], &picture[(y + 1) * w * n..][..w * n]);
        let pairs = top.chunks_exact(2 * n).zip(bottom.chunks_exact(2 * n));
        for ((a, b), out) in pairs.zip(colour[y / 2 * w..][..w].chunks_exact_mut(2)) {
            let sum = |c: usize| a[c] as i32 + a[n + c] as i32 + b[c] as i32 + b[n + c] as i32;
            let (b, g, r) = (sum(0), sum(1), sum(2));
            out[0] = (((-9714 * r - 19070 * g + 28784 * b + 131072) >> 18) + 128).clamp(16, 240) as u8;
            out[1] = (((28784 * r - 24103 * g - 4681 * b + 131072) >> 18) + 128).clamp(16, 240) as u8;
        }
    }
}

/// The picture of `w` x `h` in the upper left of an NV12 picture that is `line` x `lines` large, three bytes per pixel.
pub fn from_nv12(nv12: &[u8], line: usize, lines: usize, w: usize, h: usize) -> Vec<u8> {
    let (light, colour) = nv12.split_at(line * lines);
    let mut out = Vec::with_capacity(w * h * 3);
    for y in 0..h {
        let (light, colour) = (&light[y * line..][..w], &colour[y / 2 * line..][..w]);
        for x in 0..w {
            let l = 76309 * (light[x] as i32 - 16) + 32768;
            let (u, v) = (colour[x & !1] as i32 - 128, colour[x | 1] as i32 - 128);
            for value in [l + 132201 * u, l - 25675 * u - 53279 * v, l + 104597 * v] {
                out.push((value >> 16).clamp(0, 255) as u8);
            }
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_clip_is_never_larger_than_the_area_or_the_limit() {
        assert_eq!(fit(800, 600, 1280), (800, 600));
        assert_eq!(fit(801, 599, 1280), (802, 600));
        assert_eq!(fit(2560, 1440, 1280), (1280, 720));
        assert_eq!(fit(1440, 2560, 1280), (720, 1280));
        assert_eq!(fit(1920, 1080, 640), (640, 360));
        assert_eq!(fit(3840, 60, 1280), (3072, 48));
        assert_eq!(fit(48, 48, 160), (48, 48));
        for (w, h) in [(48, 7680), (7680, 48), (333, 777), (4096, 2160)] {
            let (a, b) = fit(w, h, 1920);
            assert!(a % 2 == 0 && b % 2 == 0 && a >= 48 && b >= 48 && a <= 4096 && b <= 4096, "{a} {b}");
        }
    }

    #[test]
    fn only_changed_rows_are_found() {
        let a = vec![7u8; 40 * 10];
        let mut b = a.clone();
        assert_eq!(changed_rows(&a, &b, 40), None);
        b[3 * 40 + 39] = 0;
        assert_eq!(changed_rows(&a, &b, 40), Some(3..4));
        b[8 * 40] = 0;
        assert_eq!(changed_rows(&a, &b, 40), Some(3..9));
    }

    #[test]
    fn scaling_keeps_flat_colours_and_averages_the_rest() {
        for (from, to) in [((300, 200), (200, 134)), ((1000, 7), (300, 6)), ((50, 50), (50, 50)), ((47, 47), (48, 48))] {
            let source = [10u8, 128, 255, 0].repeat((from.0 * from.1) as usize);
            let mut target = vec![0; (to.0 * to.1 * 4) as usize];
            Scaler::new(from, to, 4).run(&source, &mut target, 0..to.1 as usize);
            assert!(target.chunks_exact(4).all(|p| p[..3] == [10, 128, 255]), "{from:?} to {to:?}");
        }
        let source: Vec<u8> = [0u8, 0, 0, 200, 200, 200].repeat(8);
        let mut target = vec![0; 2 * 2 * 3];
        Scaler::new((4, 4), (2, 2), 3).run(&source, &mut target, 0..2);
        assert_eq!(target, [100; 12]);
    }

    #[test]
    fn scaling_only_the_changed_rows_gives_the_same_picture() {
        let (from, to) = ((60, 90), (40, 62));
        let mut source: Vec<u8> = (0..60 * 90 * 4).map(|i| (i * 7 % 251) as u8).collect();
        let scaler = Scaler::new(from, to, 4);
        let mut part = vec![0; 40 * 62 * 4];
        scaler.run(&source, &mut part, 0..62);
        source[41 * 240..44 * 240].fill(9);
        let rows = scaler.rows(41..44);
        assert!(rows.len() <= 5, "{rows:?}");
        scaler.run(&source, &mut part, rows);
        let mut whole = vec![0; 40 * 62 * 4];
        scaler.run(&source, &mut whole, 0..62);
        assert!(part == whole);
    }

    #[test]
    fn colours_survive_the_way_to_video_and_back() {
        for colour in [[0u8, 0, 0], [255, 255, 255], [128, 128, 128], [0, 0, 255], [0, 255, 0], [255, 0, 0], [204, 102, 51]] {
            let mut nv12 = vec![0; 8 * 4 * 3 / 2];
            to_nv12(&colour.repeat(32), 3, 8, 4, 0..4, &mut nv12);
            for pixel in from_nv12(&nv12, 8, 4, 8, 4).chunks_exact(3) {
                assert!(pixel.iter().zip(colour).all(|(a, b)| (*a as i32 - b as i32).abs() <= 3), "{colour:?} became {pixel:?}");
            }
        }
        let mut nv12 = vec![0; 6];
        to_nv12(&[255; 12], 3, 2, 2, 0..2, &mut nv12);
        assert_eq!(nv12, [235, 235, 235, 235, 128, 128]);
    }
}
