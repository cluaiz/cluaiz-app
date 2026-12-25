//! Rectangles in real screen pixels.
//!
//! The capture thread is per-monitor DPI aware, so Windows gives every monitor its place in one shared grid of real
//! pixels, whatever its scaling. A monitor left of or above the main one has negative coordinates. Scaling is
//! therefore needed only for the size of our own text and buttons (`px`), never for the picture.

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Area {
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
}

impl Area {
    pub fn new(x: i32, y: i32, w: i32, h: i32) -> Self {
        Self { x, y, w, h }
    }
    /// The rectangle between two pixels the pointer was on, both included, in any direction.
    pub fn between(a: (i32, i32), b: (i32, i32)) -> Self {
        Self::new(a.0.min(b.0), a.1.min(b.1), (a.0 - b.0).abs() + 1, (a.1 - b.1).abs() + 1)
    }
    pub fn right(&self) -> i32 {
        self.x + self.w
    }
    pub fn bottom(&self) -> i32 {
        self.y + self.h
    }
    pub fn moved(self, x: i32, y: i32) -> Self {
        Self::new(self.x + x, self.y + y, self.w, self.h)
    }
    /// Wider by `by` on every side; a negative value makes it smaller.
    pub fn grow(self, by: i32) -> Self {
        Self::new(self.x - by, self.y - by, self.w + 2 * by, self.h + 2 * by)
    }
    /// Moved as little as needed to stand whole in `to`; one that is too large begins at its left and top edge.
    pub fn inside(self, to: Area) -> Self {
        let along = |at: i32, size: i32, begin: i32, end: i32| at.min(end - size).max(begin);
        Self::new(along(self.x, self.w, to.x, to.right()), along(self.y, self.h, to.y, to.bottom()), self.w, self.h)
    }
    pub fn clip(self, to: Area) -> Option<Self> {
        let (x, y) = (self.x.max(to.x), self.y.max(to.y));
        let (w, h) = (self.right().min(to.right()) - x, self.bottom().min(to.bottom()) - y);
        (w > 0 && h > 0).then_some(Self::new(x, y, w, h))
    }
    /// What is left without `hole`, in up to four rectangles that do not overlap.
    pub fn without(self, hole: Option<Area>) -> Vec<Area> {
        let Some(hole) = hole.and_then(|hole| hole.clip(self)) else { return vec![self] };
        [
            Area::new(self.x, self.y, self.w, hole.y - self.y),
            Area::new(self.x, hole.bottom(), self.w, self.bottom() - hole.bottom()),
            Area::new(self.x, hole.y, hole.x - self.x, hole.h),
            Area::new(hole.right(), hole.y, self.right() - hole.right(), hole.h),
        ]
        .into_iter()
        .filter(|part| part.w > 0 && part.h > 0)
        .collect()
    }
    #[cfg(test)]
    pub fn union(self, other: Area) -> Self {
        let (x, y) = (self.x.min(other.x), self.y.min(other.y));
        Self::new(x, y, self.right().max(other.right()) - x, self.bottom().max(other.bottom()) - y)
    }
    pub fn contains(&self, point: (i32, i32)) -> bool {
        point.0 >= self.x && point.0 < self.right() && point.1 >= self.y && point.1 < self.bottom()
    }
    /// At least `side` pixels wide and high, moved as little as needed to stay inside `inside`.
    pub fn at_least(self, side: i32, inside: Area) -> Self {
        let (w, h) = (self.w.max(side).min(inside.w), self.h.max(side).min(inside.h));
        let x = (self.x - (w - self.w) / 2).clamp(inside.x, inside.right() - w);
        let y = (self.y - (h - self.h) / 2).clamp(inside.y, inside.bottom() - h);
        Self::new(x, y, w, h)
    }
}

/// A size given for 100 % scaling, in the pixels of a monitor with `dpi` (96 is 100 %).
pub fn px(size: i32, dpi: u32) -> i32 {
    (size * dpi as i32 + 48) / 96
}

/// Copies `area` out of a picture with four bytes per pixel (blue, green, red, unused) and `width` pixels per row
/// into three bytes per pixel.
pub fn crop_bgr(pixels: &[u8], width: i32, area: Area) -> Vec<u8> {
    let mut out = Vec::with_capacity((area.w * area.h * 3) as usize);
    for y in area.y..area.bottom() {
        let start = ((y * width + area.x) * 4) as usize;
        for pixel in pixels[start..start + (area.w * 4) as usize].chunks_exact(4) {
            out.extend_from_slice(&pixel[..3]);
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    // Main monitor 1920x1080 at 100 %; left of it and 200 pixels higher one of 2560x1440 at 150 %.
    const MAIN: Area = Area { x: 0, y: 0, w: 1920, h: 1080 };
    const LEFT: Area = Area { x: -2560, y: -200, w: 2560, h: 1440 };

    #[test]
    fn a_bar_moves_only_as_far_as_it_must() {
        let bar = |x, y| Area::new(x, y, 224, 40);
        for (from, to) in [((100, 50), (100, 50)), ((1900, 1070), (1696, 1040)), ((5000, -900), (1696, 0)), ((-30, 500), (0, 500))] {
            assert_eq!(bar(from.0, from.1).inside(MAIN), bar(to.0, to.1));
        }
        assert_eq!(bar(9000, 9000).inside(LEFT), bar(-224, 1200));
        assert_eq!(Area::new(700, 700, 3000, 40).inside(MAIN), Area::new(0, 700, 3000, 40), "its left end is there");
    }

    #[test]
    fn the_drag_direction_does_not_matter_and_both_end_pixels_count() {
        let expected = Area::new(-10, 5, 21, 11);
        for (a, b) in [((-10, 5), (10, 15)), ((10, 15), (-10, 5)), ((-10, 15), (10, 5)), ((10, 5), (-10, 15))] {
            assert_eq!(Area::between(a, b), expected);
        }
        assert_eq!(Area::between((3, 3), (3, 3)), Area::new(3, 3, 1, 1));
    }

    #[test]
    fn a_selection_over_two_monitors_is_found_in_the_frozen_picture() {
        let screen = MAIN.union(LEFT);
        assert_eq!(screen, Area::new(-2560, -200, 4480, 1440));
        let chosen = Area::between((-100, -50), (99, 49));
        assert_eq!(chosen, Area::new(-100, -50, 200, 100));
        assert_eq!(chosen.moved(-screen.x, -screen.y), Area::new(2460, 150, 200, 100));
        assert_eq!(chosen.clip(MAIN), Some(Area::new(0, 0, 100, 50)));
        assert_eq!(chosen.clip(LEFT), Some(Area::new(-100, -50, 100, 100)));
    }

    #[test]
    fn a_selection_is_cut_at_the_edge_and_nothing_is_left_outside() {
        assert_eq!(Area::new(1900, 1000, 500, 500).clip(MAIN), Some(Area::new(1900, 1000, 20, 80)));
        assert_eq!(Area::new(1920, 0, 10, 10).clip(MAIN), None);
        assert_eq!(Area::new(-10, 0, 10, 10).clip(MAIN), None);
    }

    #[test]
    fn a_small_area_grows_but_stays_on_the_screen() {
        assert_eq!(Area::new(100, 100, 10, 60).at_least(48, MAIN), Area::new(81, 100, 48, 60));
        assert_eq!(Area::new(0, 0, 10, 10).at_least(48, MAIN), Area::new(0, 0, 48, 48));
        assert_eq!(Area::new(1915, 1075, 5, 5).at_least(48, MAIN), Area::new(1872, 1032, 48, 48));
        assert_eq!(Area::new(-2560, -200, 5, 5).at_least(48, LEFT), Area::new(-2560, -200, 48, 48));
    }

    #[test]
    fn a_hole_leaves_everything_round_it_once() {
        let area = Area::new(-2, 3, 9, 7);
        for hole in [Area::new(0, 5, 3, 2), Area::new(-2, 3, 9, 7), Area::new(-9, 0, 9, 5), Area::new(5, 8, 20, 20), Area::new(50, 50, 2, 2)] {
            let parts = area.without(Some(hole));
            for (x, y) in (-12..30).flat_map(|x| (-3..30).map(move |y| (x, y))) {
                let times = parts.iter().filter(|part| part.contains((x, y))).count();
                assert_eq!(times, (area.contains((x, y)) && !hole.contains((x, y))) as usize, "{hole:?}: {x},{y}");
            }
        }
        assert_eq!(area.without(None), [area]);
    }

    #[test]
    fn our_own_controls_follow_the_scaling() {
        assert_eq!([96, 120, 144, 192].map(|dpi| px(28, dpi)), [28, 35, 42, 56]);
        assert_eq!(px(1, 120), 1);
    }

    #[test]
    fn a_crop_holds_exactly_the_chosen_pixels() {
        let (w, h) = (7, 5);
        let pixels: Vec<u8> = (0..w * h).flat_map(|i| [i as u8, 100 + i as u8, 200, 255]).collect();
        assert_eq!(crop_bgr(&pixels, w, Area::new(5, 3, 2, 2)), [26, 126, 200, 27, 127, 200, 33, 133, 200, 34, 134, 200]);
        assert_eq!(crop_bgr(&pixels, w, Area::new(0, 0, w, h)).len(), 105);
    }
}
