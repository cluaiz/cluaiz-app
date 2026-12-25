//! The sentence at the top of the frozen screen.
use super::area::{px, Area};
use super::draw::{Canvas, Font, PAPER, QUIET};
use super::icon::{Icon, AREA, LASSO, MONITOR, WINDOW};
use super::row::{CORNER, GAP, HEIGHT, SIDE};
use super::Mode;

/// What the user can do now, for the top of the frozen screen: an icon, a sentence and two keys.
pub struct Hint {
    icon: &'static Icon,
    text: &'static str,
    pub place: Area,
    dpi: u32,
}

const KEYS: [(&str, &str); 2] = [("Enter", "Full screen"), ("Esc", "Cancel")];

impl Hint {
    pub fn new(mode: Mode, monitor: Area, dpi: u32) -> Self {
        let (icon, text) = match mode {
            Mode::Area => (&AREA, "Drag over an area"),
            Mode::Window => (&WINDOW, "Click a window"),
            Mode::Free => (&LASSO, "Draw around something"),
            Mode::Screen => (&MONITOR, ""),
        };
        let mut hint = Self { icon, text, place: Area::default(), dpi };
        let w = hint.lay_out(&mut |_, _| {});
        hint.place = Area::new(monitor.x + (monitor.w - w) / 2, monitor.y + px(20, dpi), w, px(HEIGHT, dpi));
        hint
    }

    /// Names every part with its place, counted from the left edge; gives the whole width.
    fn lay_out(&self, each: &mut dyn FnMut(Part, i32)) -> i32 {
        let p = |n: i32| px(n, self.dpi);
        let (font, small) = (Font::new(13, false, self.dpi), Font::new(11, false, self.dpi));
        let mut x = p(SIDE);
        each(Part::Icon, x);
        x += p(18) + p(8);
        each(Part::Text(self.text, PAPER), x);
        x += font.width(self.text) + p(GAP);
        each(Part::Divider, x);
        x += (self.dpi / 96) as i32 + p(GAP);
        for (i, (key, means)) in KEYS.into_iter().enumerate() {
            if i > 0 {
                x += p(GAP + 2);
            }
            let w = small.width(key) + 2 * p(6);
            each(Part::Key(key, w), x);
            x += w + p(7);
            each(Part::Text(means, QUIET), x);
            x += font.width(means);
        }
        x + p(SIDE)
    }

    pub fn draw(&self, canvas: &mut Canvas) {
        let p = |n: i32| px(n, self.dpi);
        let (font, small) = (Font::new(13, false, self.dpi), Font::new(11, false, self.dpi));
        let (left, middle) = (self.place.x, self.place.y + self.place.h / 2);
        canvas.surface(self.place, p(CORNER), self.dpi);
        self.lay_out(&mut |part, x| {
            let x = left + x;
            match part {
                Part::Icon => canvas.icon(self.icon, Area::new(x, middle - p(18) / 2, p(18), p(18)), PAPER, 255),
                Part::Text(text, colour) => canvas.text(&font.write(text), x, middle, colour),
                Part::Divider => canvas.round(Area::new(x, middle - p(9), (self.dpi / 96) as i32, p(18)), 0, PAPER, 48),
                Part::Key(key, w) => {
                    canvas.round(Area::new(x, middle - p(10), w, p(20)), p(4), PAPER, 30);
                    canvas.text(&small.write(key), x + p(6), middle, PAPER);
                }
            }
        });
    }
}

enum Part {
    Icon,
    Text(&'static str, u32),
    Divider,
    Key(&'static str, i32),
}
