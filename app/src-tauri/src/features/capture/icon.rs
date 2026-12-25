//! The icons of the capture bar: the shapes of lucide (the App's icon set) as the distance to their lines. A pixel is
//! covered by how near it is to the nearest line, so crossings are not darker and every size is drawn, never scaled.

/// Drawn in a square of 24 units with lines of 2 units and round ends.
pub struct Icon {
    /// SVG path data; several paths in one string.
    path: &'static str,
    /// Centre and radius.
    circle: Option<(f32, f32, f32)>,
}

pub const CAMERA: Icon = Icon {
    path: "M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z",
    circle: Some((12.0, 13.0, 3.0)),
};
pub const VIDEO: Icon = Icon {
    path: "m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5M4 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z",
    circle: None,
};
pub const AREA: Icon = Icon {
    path: "M5 3a2 2 0 0 0-2 2M19 3a2 2 0 0 1 2 2M21 19a2 2 0 0 1-2 2M5 21a2 2 0 0 1-2-2M9 3h1M9 21h1M14 3h1M14 21h1M3 9v1M21 9v1M3 14v1M21 14v1",
    circle: None,
};
pub const WINDOW: Icon = Icon {
    path: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM10 4v4M2 8h20M6 4v4",
    circle: None,
};
pub const MONITOR: Icon = Icon {
    path: "M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 21h8M12 17v4",
    circle: None,
};
pub const LASSO: Icon = Icon {
    path: "M3.704 14.467a10 8 0 1 1 3.115 2.375M7 22a5 5 0 0 1-2-3.994",
    circle: Some((5.0, 16.0, 2.0)),
};
/// The room inside its head is filled with the level (`Row`).
pub const MIC: Icon = Icon {
    path: "M12 19v3M19 10v2a7 7 0 0 1-14 0v-2M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3z",
    circle: None,
};
pub const MIC_OFF: Icon = Icon {
    path: "M12 19v3M15 9.34V5a3 3 0 0 0-5.68-1.33M16.95 16.95A7 7 0 0 1 5 12v-2M18.89 13.23A7 7 0 0 0 19 12v-2M2 2l20 20M9 9v3a3 3 0 0 0 5.12 2.12",
    circle: None,
};
pub const CROSS: Icon = Icon { path: "M18 6 6 18M6 6l12 12", circle: None };

type Point = (f32, f32);

/// An icon in the pixels of one size.
pub struct Strokes {
    lines: Vec<(Point, Point)>,
    ring: Option<(Point, f32)>,
    /// Half the width of a line.
    half: f32,
}

impl Icon {
    pub fn at_size(&self, size: i32) -> Strokes {
        let scale = size as f32 / 24.0;
        let width = 2.0 * scale;
        // From two pixels on, whole ones are the sharpest. Thinner: one full pixel with a faint one on both sides.
        let thin = width < 1.75;
        let width = if thin { width } else { width.round() };
        let on_pixel_centres = thin || width as i32 % 2 == 1;
        let (lines, straight) = read(self.path);
        let mut stops = [Vec::new(), Vec::new()];
        // Closing a path that already ended at its beginning is no line.
        for (a, b) in straight.into_iter().filter(|(a, b)| a != b) {
            if a.0 == b.0 {
                stops[0].push(a.0);
            } else if a.1 == b.1 {
                stops[1].push(a.1);
            }
        }
        let [across, down] = stops.map(|stops| Fit::new(stops, size, on_pixel_centres));
        let fit = |(x, y): Point| (across.at(x), down.at(y));
        Strokes {
            lines: lines.into_iter().map(|(a, b)| (fit(a), fit(b))).collect(),
            ring: self.circle.map(|(x, y, radius)| (fit((x, y)), radius * scale)),
            half: width / 2.0,
        }
    }
}

impl Strokes {
    /// How much of the pixel around this point is covered, 0 to 1.
    pub fn cover(&self, at: Point) -> f32 {
        let mut near = f32::MAX;
        for (a, b) in &self.lines {
            near = near.min(distance(at, *a, *b));
        }
        if let Some((centre, radius)) = self.ring {
            near = near.min(((at.0 - centre.0).hypot(at.1 - centre.1) - radius).abs());
        }
        (self.half + 0.5 - near).clamp(0.0, 1.0)
    }
    /// The first and last place from left to right that has ink.
    pub fn ink(&self) -> (f32, f32) {
        let ring = self.ring.map(|((x, _), radius)| [x - radius, x + radius]);
        let all = self.lines.iter().flat_map(|(a, b)| [a.0, b.0]).chain(ring.into_iter().flatten());
        let (left, right) = all.fold((f32::MAX, f32::MIN), |(left, right), x| (left.min(x), right.max(x)));
        (left - self.half, right + self.half)
    }
}

/// From a point to the nearest place of a line between two points.
pub fn distance(at: Point, a: Point, b: Point) -> f32 {
    let (dx, dy) = (b.0 - a.0, b.1 - a.1);
    let long = dx * dx + dy * dy;
    let part = if long == 0.0 { 0.0 } else { (((at.0 - a.0) * dx + (at.1 - a.1) * dy) / long).clamp(0.0, 1.0) };
    (at.0 - a.0 - part * dx).hypot(at.1 - a.1 - part * dy)
}

/// Moves upright and level lines onto the pixel grid and everything between them along, both halves alike, so that an
/// icon is sharp and stays symmetrical.
struct Fit {
    stops: Vec<(f32, f32)>,
    scale: f32,
}

impl Fit {
    fn new(mut stops: Vec<f32>, size: i32, on_pixel_centres: bool) -> Self {
        let (scale, middle) = (size as f32 / 24.0, size as f32 / 2.0);
        stops.sort_by(f32::total_cmp);
        stops.dedup();
        let first = (middle - if on_pixel_centres { 0.5 } else { 0.0 }).fract();
        let snap = |stop: f32| {
            let away = (stop - 12.0).abs() * scale;
            if away == 0.0 {
                return middle;
            }
            // Half way between two places the inner one: the icon must not leave its square.
            let place = (away - first - 0.501).ceil() + first;
            middle + place * (stop - 12.0).signum()
        };
        Self { stops: stops.into_iter().map(|stop| (stop, snap(stop))).collect(), scale }
    }
    fn at(&self, x: f32) -> f32 {
        let after = self.stops.partition_point(|(stop, _)| *stop < x);
        let beside = |(stop, place): (f32, f32)| place + (x - stop) * self.scale;
        match (after.checked_sub(1).map(|i| self.stops[i]), self.stops.get(after).copied()) {
            (Some((a, from)), Some((b, to))) => from + (x - a) / (b - a) * (to - from),
            (Some(stop), None) | (None, Some(stop)) => beside(stop),
            (None, None) => x * self.scale,
        }
    }
}

type Lines = Vec<(Point, Point)>;

/// Path data as commands, each with its numbers.
fn commands(path: &str) -> Vec<(char, Vec<f32>)> {
    let mut list: Vec<(char, Vec<f32>)> = Vec::new();
    let mut number = String::new();
    // The space at the end closes the last number.
    for sign in path.chars().chain([' ']) {
        let goes_on = sign.is_ascii_digit() || sign == '.' && !number.contains('.');
        if !goes_on && !number.is_empty() {
            if let (Some((_, numbers)), Ok(value)) = (list.last_mut(), number.parse()) {
                numbers.push(value);
            }
            number.clear();
        }
        if sign.is_ascii_alphabetic() {
            list.push((sign, Vec::new()));
        } else if sign != ' ' {
            number.push(sign);
        }
    }
    list
}

/// All lines of path data, with curves in short pieces, and those among them that were straight. Knows the commands
/// lucide uses: M, L, H, V, A and Z.
fn read(path: &str) -> (Lines, Lines) {
    let (mut lines, mut straight) = (Lines::new(), Lines::new());
    let (mut now, mut begin) = ((0.0, 0.0), (0.0, 0.0));
    for (command, numbers) in commands(path) {
        let from = |now: Point| if command.is_ascii_lowercase() { now } else { (0.0, 0.0) };
        let count = match command.to_ascii_uppercase() {
            'H' | 'V' => 1,
            'A' => 7,
            'Z' => {
                lines.push((now, begin));
                straight.push((now, begin));
                now = begin;
                continue;
            }
            _ => 2,
        };
        for (i, n) in numbers.chunks_exact(count).enumerate() {
            let base = from(now);
            let to = match command.to_ascii_uppercase() {
                'H' => (base.0 + n[0], now.1),
                'V' => (now.0, base.1 + n[0]),
                _ => (base.0 + n[count - 2], base.1 + n[count - 1]),
            };
            match command.to_ascii_uppercase() {
                'M' if i == 0 => begin = to,
                'A' => curve(now, to, (n[0], n[1]), n[3] != 0.0, n[4] != 0.0, &mut lines),
                _ => {
                    lines.push((now, to));
                    straight.push((now, to));
                }
            }
            now = to;
        }
    }
    (lines, straight)
}

/// A part of an ellipse in pieces of about ten degrees (SVG 1.1, F.6.5).
fn curve(a: Point, b: Point, (mut rx, mut ry): Point, large: bool, sweep: bool, lines: &mut Lines) {
    let (hx, hy) = ((a.0 - b.0) / 2.0, (a.1 - b.1) / 2.0);
    let far = ((hx / rx).powi(2) + (hy / ry).powi(2)).sqrt();
    if far > 1.0 {
        (rx, ry) = (rx * far, ry * far);
    }
    let across = (rx * hy).powi(2) + (ry * hx).powi(2);
    let away = (((rx * ry).powi(2) - across).max(0.0) / across).sqrt() * if large == sweep { -1.0 } else { 1.0 };
    let (cx, cy) = (away * rx * hy / ry, -away * ry * hx / rx);
    let centre = (cx + (a.0 + b.0) / 2.0, cy + (a.1 + b.1) / 2.0);
    let first = ((hy - cy) / ry).atan2((hx - cx) / rx);
    let mut turn = ((-hy - cy) / ry).atan2((-hx - cx) / rx) - first;
    let round = std::f32::consts::TAU;
    if sweep && turn < 0.0 {
        turn += round;
    } else if !sweep && turn > 0.0 {
        turn -= round;
    }
    let pieces = (turn.abs() / round * 36.0 - 0.01).ceil().max(1.0) as i32;
    let mut before = a;
    for i in 1..=pieces {
        let angle = first + turn * i as f32 / pieces as f32;
        let to = if i == pieces { b } else { (centre.0 + rx * angle.cos(), centre.1 + ry * angle.sin()) };
        lines.push((before, to));
        before = to;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const ALL: [(&str, &Icon); 9] =
        [("mic", &MIC), ("mic off", &MIC_OFF), ("camera", &CAMERA), ("video", &VIDEO), ("area", &AREA), ("window", &WINDOW), ("monitor", &MONITOR), ("lasso", &LASSO), ("cross", &CROSS)];

    fn drawn(icon: &Icon, size: i32) -> Vec<Vec<f32>> {
        let strokes = icon.at_size(size);
        (0..size).map(|y| (0..size).map(|x| strokes.cover((x as f32 + 0.5, y as f32 + 0.5))).collect()).collect()
    }

    #[test]
    fn path_data_is_read_with_and_without_spaces() {
        assert_eq!(commands("m6-1.5.25 3z"), [('m', vec![6.0, -1.5, 0.25, 3.0]), ('z', vec![])]);
        let (lines, straight) = read("M2 2h4v4H2z");
        assert_eq!(lines, [((2.0, 2.0), (6.0, 2.0)), ((6.0, 2.0), (6.0, 6.0)), ((6.0, 6.0), (2.0, 6.0)), ((2.0, 6.0), (2.0, 2.0))]);
        assert_eq!(lines, straight);
        // A quarter round the point 4,4 stays two units away from it.
        for (_, to) in read("M2 4a2 2 0 0 1 2-2").0 {
            assert!(((to.0 - 4.0).hypot(to.1 - 4.0) - 2.0).abs() < 0.001 && to.0 <= 4.0 && to.1 <= 4.0, "{to:?}");
        }
    }

    #[test]
    fn every_icon_stays_in_its_square_and_symmetrical_ones_stay_so_at_every_scaling() {
        for size in [18, 22, 26, 36] {
            for (name, icon) in ALL {
                let picture = drawn(icon, size);
                let ink: f32 = picture.iter().flatten().sum();
                assert!(ink > size as f32 * 2.0, "{name} at {size}: {ink}");
                let (left, right) = icon.at_size(size).ink();
                assert!(left >= 0.0 && right <= size as f32, "{name} at {size}: {left} to {right}");
                if ["camera", "area", "monitor", "mic", "cross"].contains(&name) {
                    for row in &picture {
                        assert!(row.iter().zip(row.iter().rev()).all(|(a, b)| (a - b).abs() < 0.02), "{name} at {size}");
                    }
                }
            }
        }
    }

    /// The long lines of the window icon: whole pixels, not two grey rows.
    #[test]
    fn straight_lines_are_sharp_at_every_scaling() {
        for (size, full, faint) in [(18, 1, 2), (22, 2, 0), (26, 2, 0), (36, 3, 0)] {
            let picture = drawn(&WINDOW, size);
            // Up through the lower line, in the middle.
            let column = picture.iter().rev().map(|row| row[size as usize / 2]);
            let lower: Vec<f32> = column.skip_while(|ink| *ink == 0.0).take_while(|ink| *ink > 0.0).collect();
            assert_eq!(lower.iter().filter(|ink| **ink > 0.99).count(), full, "{size}: {lower:?}");
            assert_eq!(lower.len(), full + faint, "{size}: {lower:?}");
        }
    }
}
