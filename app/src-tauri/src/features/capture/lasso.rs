//! The free form: a line drawn by hand, closed by a straight one, and what is inside. No Windows calls.
//!
//! With every new point only the triangle between the first point, the last and the new one can change sides. Working
//! on that alone keeps the drawing as quick at the end of a long line as at its start.
use super::area::Area;
use super::icon::distance;

type Point = (i32, i32);

/// Pixels `from` to `to` (exclusive) of one row.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Span {
    pub y: i32,
    pub from: i32,
    pub to: i32,
}

pub struct Lasso {
    w: i32,
    h: i32,
    pub points: Vec<Point>,
    /// How often the line goes round each pixel; not 0 is inside, so a line that crosses itself leaves no hole.
    round: Vec<i8>,
    /// How near each pixel is to the drawn line, in steps of `STEP` for one pixel; 0 is out of its reach.
    line: Vec<u8>,
    /// Half the width of the line.
    half: f32,
}

const STEP: f32 = 64.0;
/// How dark the thin edge on both sides of the line is, of 255: it shows the line on a white page.
const EDGE: u32 = 120;
/// The line that closes the form: dashes and gaps of this length, for a line of one pixel to each side.
const DASH: f32 = 5.0;

fn float(p: Point) -> (f32, f32) {
    (p.0 as f32, p.1 as f32)
}

/// The first pixel right of a line in this row, and which way the line goes; `None` when it does not cross the row.
fn crossing(a: Point, b: Point, y: i32) -> Option<(i32, i8)> {
    let (top, end, way) = if a.1 <= b.1 { (a, b, 1) } else { (b, a, -1) };
    if y < top.1 || y >= end.1 {
        return None;
    }
    // Always from the upper end, so that the same line gives the same pixel in both directions.
    let (across, down) = ((end.0 - top.0) as i64 * (y - top.1) as i64, (end.1 - top.1) as i64);
    Some((top.0 + (across + down - 1).div_euclid(down) as i32, way))
}

/// The pixels of a row that are at most `reach` away from one of the lines, or between them.
fn around(lines: &[(Point, Point)], y: i32, reach: f32) -> Option<(f32, f32)> {
    let mut found: Option<(f32, f32)> = None;
    for (a, b) in lines {
        let (a, b) = if a.1 <= b.1 { (float(*a), float(*b)) } else { (float(*b), float(*a)) };
        let (above, below) = (y as f32 - reach, y as f32 + reach);
        if b.1 < above || a.1 > below {
            continue;
        }
        let at = |row: f32| if b.1 == a.1 { a.0 } else { a.0 + (b.0 - a.0) * ((row - a.1) / (b.1 - a.1)).clamp(0.0, 1.0) };
        let (x1, x2) = if b.1 == a.1 { (a.0, b.0) } else { (at(above), at(below)) };
        let (left, right) = found.unwrap_or((f32::MAX, f32::MIN));
        found = Some((left.min(x1.min(x2) - reach), right.max(x1.max(x2) + reach)));
    }
    found
}

impl Lasso {
    pub fn new(w: i32, h: i32, half: f32) -> Self {
        let size = (w * h) as usize;
        Self { w, h, points: Vec::new(), round: vec![0; size], line: vec![0; size], half }
    }

    /// The line, its edge and what is smoothed.
    fn reach(&self) -> f32 {
        self.half + 1.5
    }

    fn near(&self, away: f32) -> u8 {
        ((self.reach() - away) * STEP).clamp(0.0, 255.0) as u8
    }

    fn spans(&self, lines: &[(Point, Point)], reach: f32) -> Vec<Span> {
        let edge = reach.ceil() as i32;
        let ends = || lines.iter().flat_map(|(a, b)| [a.1, b.1]);
        let (top, bottom) = (ends().min().unwrap_or(0) - edge, ends().max().unwrap_or(0) + edge);
        (top.max(0)..(bottom + 1).min(self.h))
            .filter_map(|y| {
                let (left, right) = around(lines, y, reach)?;
                let (from, to) = ((left.floor() as i32).max(0), (right.ceil() as i32 + 1).min(self.w));
                (from < to).then_some(Span { y, from, to })
            })
            .collect()
    }

    /// Goes on to `to`; gives the pixels that look different now.
    pub fn add(&mut self, to: Point) -> Vec<Span> {
        let to = (to.0.clamp(0, self.w - 1), to.1.clamp(0, self.h - 1));
        let first = *self.points.first().unwrap_or(&to);
        let last = *self.points.last().unwrap_or(&to);
        self.points.push(to);
        let triangle = [(last, to), (to, first), (first, last)];
        let rows = triangle.iter().map(|line| line.0 .1);
        for y in rows.clone().min().unwrap_or(0)..rows.max().unwrap_or(0) {
            let mut sides = triangle.iter().filter_map(|(a, b)| crossing(*a, *b, y));
            if let (Some(one), Some(two)) = (sides.next(), sides.next()) {
                let (left, right) = if one.0 <= two.0 { (one, two) } else { (two, one) };
                let row = (y * self.w) as usize;
                for round in &mut self.round[row + left.0 as usize..row + right.0 as usize] {
                    *round = round.wrapping_add(left.1);
                }
            }
        }
        for Span { y, from, to: end } in self.spans(&[(last, to)], self.reach()) {
            for x in from..end {
                let ink = self.near(distance(float((x, y)), float(last), float(to)));
                let old = &mut self.line[(y * self.w + x) as usize];
                *old = ink.max(*old);
            }
        }
        self.spans(&triangle, self.reach())
    }

    /// Forgets the line.
    pub fn clear(&mut self) {
        self.points.clear();
        self.round.fill(0);
        self.line.fill(0);
    }

    /// Paints these pixels, four bytes each: inside `bright`, outside `dark`, the line, and a dashed one that closes it.
    pub fn paint(&self, spans: &[Span], bright: &[u8], dark: &[u8], colour: u32, out: &mut [u8]) {
        let (Some(first), Some(last)) = (self.points.first(), self.points.last()) else { return };
        let paint = [colour & 255, colour >> 8 & 255, colour >> 16 & 255];
        let closing = [(*first, *last)];
        for Span { y, from, to } in spans {
            let near = around(&closing, *y, self.reach()).unwrap_or((0.0, -1.0));
            for x in *from..*to {
                let pixel = (y * self.w + x) as usize;
                let mut line = self.line[pixel];
                if x as f32 >= near.0 && x as f32 <= near.1 {
                    let (at, (ax, ay), (bx, by)) = (float((x, *y)), float(*first), float(*last));
                    let along = ((at.0 - ax) * (bx - ax) + (at.1 - ay) * (by - ay)) / (bx - ax).hypot(by - ay).max(1.0);
                    if along.rem_euclid(DASH * 4.0 * self.half) < DASH * 2.0 * self.half {
                        line = line.max(self.near(distance(at, (ax, ay), (bx, by)) + self.half / 2.0));
                    }
                }
                let under = if self.round[pixel] != 0 { bright } else { dark };
                let edge = 255 - ((line as f32 / STEP).min(1.0) * EDGE as f32) as u32;
                let ink = ((line as f32 / STEP - 1.0).clamp(0.0, 1.0) * 255.0) as u32;
                for channel in 0..3 {
                    let old = under[pixel * 4 + channel] as u32 * edge / 255;
                    out[pixel * 4 + channel] = ((old * (255 - ink) + paint[channel] * ink + 127) / 255) as u8;
                }
            }
        }
    }

    pub fn bounds(&self) -> Area {
        let corner = |pick: fn(i32, i32) -> i32| self.points.iter().copied().reduce(|a, b| (pick(a.0, b.0), pick(a.1, b.1))).unwrap_or_default();
        Area::between(corner(i32::min), corner(i32::max))
    }

    /// For every pixel of `bounds` how much of it is inside the closed line, 0 to 255.
    pub fn shape(&self) -> Vec<u8> {
        const ROWS: i32 = 4;
        let area = self.bounds();
        let points: Vec<(f32, f32)> = self.points.iter().map(|p| ((p.0 - area.x) as f32 + 0.5, (p.1 - area.y) as f32 + 0.5)).collect();
        let lines: Vec<_> = points.iter().zip(points.iter().cycle().skip(1)).filter(|(a, b)| a.1 != b.1).collect();
        let mut out = vec![0; (area.w * area.h) as usize];
        let mut row_sum = RowSum { change: vec![0.0; area.w as usize + 2], places: Vec::new() };
        for (y, out) in out.chunks_exact_mut(area.w as usize).enumerate() {
            let here: Vec<_> = lines.iter().filter(|(a, b)| a.1.min(b.1) < y as f32 + 1.0 && a.1.max(b.1) > y as f32).collect();
            for part in 0..ROWS {
                let row = y as f32 + (part as f32 + 0.5) / ROWS as f32;
                let mut sides: Vec<(f32, i32)> = here
                    .iter()
                    .filter(|(a, b)| (a.1 <= row) != (b.1 <= row))
                    .map(|(a, b)| (a.0 + (row - a.1) / (b.1 - a.1) * (b.0 - a.0), if a.1 < b.1 { 1 } else { -1 }))
                    .collect();
                sides.sort_by(|a, b| a.0.total_cmp(&b.0));
                let mut round = 0;
                for pair in sides.windows(2) {
                    round += pair[0].1;
                    if round != 0 {
                        row_sum.add(pair[0].0, pair[1].0);
                    }
                }
            }
            row_sum.write(out, 255.0 / ROWS as f32);
        }
        out
    }
}

/// How much of each pixel of a row is covered, kept as the places where that changes: long stretches cost nothing.
struct RowSum {
    change: Vec<f32>,
    places: Vec<usize>,
}

impl RowSum {
    /// From here on every pixel is covered by `more` more.
    fn step(&mut self, x: usize, more: f32) {
        self.change[x] += more;
        self.places.push(x);
    }
    fn add(&mut self, from: f32, to: f32) {
        let (first, last) = (from as usize, to as usize);
        // Full from the pixel behind `first` on; the two at the ends are covered in part.
        self.step(first, first as f32 + 1.0 - from);
        self.step(first + 1, from - first as f32);
        self.step(last, to - last as f32 - 1.0);
        self.step(last + 1, last as f32 - to);
    }
    fn write(&mut self, out: &mut [u8], one: f32) {
        self.places.sort_unstable();
        self.places.dedup();
        let mut sum = 0.0;
        for (i, x) in self.places.iter().enumerate() {
            sum += std::mem::take(&mut self.change[*x]);
            let end = self.places.get(i + 1).copied().unwrap_or(out.len()).min(out.len());
            if *x < end {
                out[*x..end].fill((sum * one).round().clamp(0.0, 255.0) as u8);
            }
        }
        self.places.clear();
    }
}

/// Outside the shape white, at its edge a mix. White and not transparent: models and chats show transparent places in
/// different colours.
pub fn cut_out(bgr: &mut [u8], shape: &[u8]) {
    for (pixel, inside) in bgr.chunks_exact_mut(3).zip(shape) {
        if *inside == 255 {
            continue;
        }
        for value in pixel {
            *value = ((*value as u32 * *inside as u32 + 255 * (255 - *inside as u32) + 127) / 255) as u8;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn drawn(points: &[Point]) -> Lasso {
        let mut lasso = Lasso::new(200, 160, 1.0);
        for point in points {
            lasso.add(*point);
        }
        lasso
    }

    fn circle(turns: f32, steps: i32) -> Vec<Point> {
        (0..=steps)
            .map(|i| (i as f32 / steps as f32 * turns * std::f32::consts::TAU).sin_cos())
            .map(|(sin, cos)| ((100.0 + 60.0 * cos).round() as i32, (80.0 + 60.0 * sin).round() as i32))
            .collect()
    }

    #[test]
    fn the_inside_is_exact_the_outside_white_and_the_edge_a_mix() {
        let lasso = drawn(&circle(1.0, 90));
        let area = lasso.bounds();
        assert_eq!(area, Area::new(40, 20, 121, 121));
        let mut picture = [10u8, 90, 170].repeat((area.w * area.h) as usize);
        cut_out(&mut picture, &lasso.shape());
        let mut mixed = 0;
        for (i, pixel) in picture.chunks_exact(3).enumerate() {
            let (x, y) = (area.x + i as i32 % area.w, area.y + i as i32 / area.w);
            let away = ((x - 100) as f32).hypot((y - 80) as f32);
            if away < 58.5 {
                assert_eq!(pixel, [10, 90, 170], "{x},{y}");
            } else if away > 61.5 {
                assert_eq!(pixel, [255; 3], "{x},{y}");
            } else if pixel != [255; 3] && pixel != [10, 90, 170] {
                mixed += 1;
            }
        }
        assert!(mixed > 200, "a smooth edge: {mixed}");
    }

    #[test]
    fn a_line_that_goes_on_over_its_start_or_crosses_itself_leaves_no_hole() {
        for turns in [1.2, 2.0, 3.0] {
            let lasso = drawn(&circle(turns, 200));
            let area = lasso.bounds();
            let shape = lasso.shape();
            for (x, y) in [(100, 80), (150, 90), (155, 100), (60, 80), (100, 130)] {
                assert_eq!(shape[((y - area.y) * area.w + x - area.x) as usize], 255, "{turns} turns: {x},{y}");
                assert_ne!(lasso.round[(y * 200 + x) as usize], 0, "{turns} turns while drawing: {x},{y}");
            }
        }
    }

    /// Painting only what `add` names gives the same picture as painting everything at the end.
    #[test]
    fn painting_only_what_changed_misses_nothing() {
        let (bright, dark) = ([200u8, 180, 160, 0].repeat(200 * 160), [80u8, 70, 60, 0].repeat(200 * 160));
        let mut points = circle(1.3, 70);
        points.extend([(5, 5), (190, 150), (5, 150), (-20, 400), (100, 3)]);
        let mut lasso = Lasso::new(200, 160, 1.5);
        let mut shown = dark.clone();
        for point in points {
            let spans = lasso.add(point);
            lasso.paint(&spans, &bright, &dark, 0xfafafa, &mut shown);
            let all: Vec<Span> = (0..160).map(|y| Span { y, from: 0, to: 200 }).collect();
            let mut whole = dark.clone();
            lasso.paint(&all, &bright, &dark, 0xfafafa, &mut whole);
            assert!(shown == whole, "after {point:?}");
        }
        assert!(lasso.points.iter().all(|p| (0..200).contains(&p.0) && (0..160).contains(&p.1)));
    }

    #[test]
    fn what_is_bright_while_drawing_is_what_is_taken() {
        let lasso = drawn(&[(20, 20), (150, 30), (90, 70), (170, 140), (30, 120)]);
        let (area, shape) = (lasso.bounds(), lasso.shape());
        for (i, inside) in shape.iter().enumerate() {
            let (x, y) = (area.x + i as i32 % area.w, area.y + i as i32 / area.w);
            let round = lasso.round[(y * 200 + x) as usize];
            assert!(*inside == 255 && round != 0 || *inside == 0 && round == 0 || (1..255).contains(inside), "{x},{y}");
        }
    }

    #[test]
    fn a_dot_and_a_straight_line_have_nothing_inside() {
        assert_eq!(drawn(&[(50, 50)]).shape(), [0]);
        assert!(drawn(&[(20, 20), (90, 20), (150, 20)]).shape().iter().all(|inside| *inside == 0));
        assert!(drawn(&[(20, 20), (80, 60), (140, 100)]).shape().iter().all(|inside| *inside < 40));
    }
}
