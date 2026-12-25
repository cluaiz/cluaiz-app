//! One compact row of icons: what is in it, where, and how it looks. Every bar and the tooltip are drawn here; the
//! windows round them are in `strip.rs`. All sizes are for 100 % scaling.
use super::area::{px, Area};
use super::draw::{Canvas, Font, ALARM, INK, PAPER, QUIET, RED};
use super::icon::{Icon, MIC, MIC_OFF};
use super::sound::LEVELS;
use super::{Mode, Take};

pub const HEIGHT: i32 = 40;
/// A button, with the room round the icon that can be pressed as well.
pub const BUTTON: i32 = 32;
const ICON_ROOM: i32 = 7;
/// The same round the square of Stop.
const SQUARE_ROOM: i32 = 10;
/// From the edge of the bar to the first and from the last ink.
pub const SIDE: i32 = 15;
/// From the ink of a group to the next thing beside it.
pub const GAP: i32 = 12;
pub const CORNER: i32 = 8;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Press {
    Take(Take),
    Mode(Mode),
    Microphone,
    Close,
    Stop,
    Cancel,
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Look {
    Plain,
    Chosen,
    ChosenRed,
    /// Can be seen and explains itself, but cannot be pressed.
    Off,
}

#[derive(Clone, Copy)]
pub enum Face {
    Icon(&'static Icon),
    Microphone(Mic),
    /// The filled square of Stop.
    Square,
}

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Mic {
    /// With what it hears now, 0 to `LEVELS`.
    On(u8),
    Off,
    /// It should be on, but there is none, or Windows does not allow it.
    Missing(&'static str),
}

/// The button that says what the microphone does and switches it, on a ground of its own.
pub fn microphone(mic: Mic) -> Vec<(Press, Face, Look, String)> {
    let tip = match mic {
        Mic::On(_) => "Microphone on",
        Mic::Off => "Microphone off",
        Mic::Missing(why) => why,
    };
    vec![(Press::Microphone, Face::Microphone(mic), Look::Plain, tip.into())]
}

pub struct Button {
    pub means: Press,
    pub place: Area,
    pub face: Face,
    pub look: Look,
    pub tip: String,
}

pub enum Mark {
    /// Six dots: here the bar is held and moved.
    Grip(Area),
    /// The ground under buttons that belong together.
    Track(Area),
    Divider(Area),
    Dot(Area),
    Text(String, Area, u32),
    /// The dot on that red.
    Pale(Area),
    /// Behind the time when it is nearly over.
    Alarm(Area),
    /// How much of the time is over, 0 to 1, along the lower edge.
    Progress(f32),
}

/// Everything in the bar and where it is, from left to right.
pub struct Row {
    pub dpi: u32,
    pub w: i32,
    pub h: i32,
    pub marks: Vec<Mark>,
    pub buttons: Vec<Button>,
}

/// The corners of the tooltip.
pub const TIP_CORNER: i32 = 4;

fn icon_place(button: Area, dpi: u32) -> Area {
    button.grow(-px(ICON_ROOM, dpi))
}

/// The part of a microphone icon that `level` fills, from the foot of its head up.
fn filled(icon: Area, level: u8) -> Area {
    let (top, foot) = (icon.h * 2 / 24, icon.h * 15 / 24);
    let high = ((foot - top) * level.min(LEVELS) as i32 + LEVELS as i32 / 2) / LEVELS as i32;
    Area::new(icon.x, icon.y + foot - high, icon.w, high)
}

impl Row {
    pub fn new(dpi: u32) -> Self {
        Self { dpi, w: px(SIDE, dpi), h: px(HEIGHT, dpi), marks: Vec::new(), buttons: Vec::new() }
    }

    fn middle(&self, w: i32, h: i32) -> Area {
        Area::new(self.w, (self.h - h) / 2, w, h)
    }

    pub fn gap(&mut self) {
        self.w += px(GAP, self.dpi);
    }

    pub fn grip(&mut self) {
        let (dot, step) = (px(3, self.dpi), px(5, self.dpi));
        let place = self.middle(step + dot, 2 * step + dot);
        self.w = place.right();
        self.marks.push(Mark::Grip(place));
    }

    pub fn divider(&mut self) {
        let place = self.middle((self.dpi / 96) as i32, px(18, self.dpi));
        self.w = place.right();
        self.marks.push(Mark::Divider(place));
    }

    pub fn dot(&mut self) {
        let place = self.middle(px(8, self.dpi), px(8, self.dpi));
        self.w = place.right();
        self.marks.push(Mark::Dot(place));
    }

    /// `room` is the longest text that will stand here.
    pub fn text(&mut self, text: String, room: &str, colour: u32) {
        let place = self.middle(Font::new(13, true, self.dpi).width(room), self.h);
        self.w = place.right();
        self.marks.push(Mark::Text(text, place, colour));
    }

    /// Buttons side by side. The ink of the first begins here and the ink of the last ends the group; on a ground of
    /// their own (`track`) that ground does.
    pub fn group(&mut self, track: bool, buttons: Vec<(Press, Face, Look, String)>) {
        let side = px(BUTTON, self.dpi);
        let ink = |face: Face| -> (i32, i32) {
            let inner = icon_place(Area::new(0, 0, side, side), self.dpi);
            match face {
                Face::Square => (px(SQUARE_ROOM, self.dpi), side - px(SQUARE_ROOM, self.dpi)),
                // Always on its ground, which does not change with the icon.
                Face::Microphone(_) => (0, side),
                Face::Icon(icon) => {
                    let (left, right) = icon.at_size(inner.w).ink();
                    (inner.x + left.floor() as i32, inner.x + right.ceil() as i32)
                }
            }
        };
        let (Some(first), Some(last)) = (buttons.first(), buttons.last()) else { return };
        let (before, behind) = if track { (0, 0) } else { (ink(first.1).0, side - ink(last.1).1) };
        self.w -= before;
        let ground = self.middle(side * buttons.len() as i32, side);
        if track {
            self.marks.push(Mark::Track(ground));
        }
        for (i, (means, face, look, tip)) in buttons.into_iter().enumerate() {
            self.buttons.push(Button { means, place: Area::new(ground.x + side * i as i32, ground.y, side, side), face, look, tip });
        }
        self.w = ground.right() - behind;
    }

    pub fn end(mut self) -> Self {
        self.w += px(SIDE, self.dpi);
        self
    }

    pub fn button_at(&self, at: (i32, i32)) -> Option<usize> {
        self.buttons.iter().position(|button| button.place.contains(at))
    }

    /// `own_edge`: Windows does not round the window, so its line and corners are drawn here.
    pub fn draw(&self, over: Option<usize>, down: Option<usize>, own_edge: bool) -> Result<Canvas, String> {
        let p = |n: i32| px(n, self.dpi);
        let mut canvas = Canvas::new(self.w, self.h)?;
        let whole = Area::new(0, 0, self.w, self.h);
        canvas.round(whole, 0, INK, 255);
        if own_edge {
            canvas.surface(whole, p(CORNER), self.dpi);
        }
        for mark in &self.marks {
            match mark {
                Mark::Grip(place) => {
                    let (dot, step) = (p(3), p(5));
                    for (column, row) in (0..2).flat_map(|column| (0..3).map(move |row| (column, row))) {
                        canvas.round(Area::new(place.x + column * step, place.y + row * step, dot, dot), dot / 2, PAPER, 105);
                    }
                }
                Mark::Track(place) => canvas.round(*place, p(8), PAPER, 18),
                Mark::Divider(place) => canvas.round(*place, 0, PAPER, 48),
                Mark::Pale(place) => canvas.round(*place, place.w / 2, PAPER, 255),
                Mark::Dot(place) => canvas.round(*place, place.w / 2, RED, 255),
                Mark::Text(text, place, colour) => canvas.text(&Font::new(13, true, self.dpi).write(text), place.x, self.h / 2, *colour),
                Mark::Alarm(place) => canvas.round(*place, p(6), RED, 255),
                Mark::Progress(part) => {
                    let line = Area::new(0, self.h - p(2), self.w, p(2));
                    canvas.round(line, 0, PAPER, 36);
                    canvas.round(Area { w: (self.w as f32 * part).round() as i32, ..line }, 0, RED, 255);
                }
            }
        }
        for (i, button) in self.buttons.iter().enumerate() {
            let (over, down) = (over == Some(i), down == Some(i));
            let (colour, ground) = match button.look {
                Look::Off => (PAPER, 0),
                Look::ChosenRed => (RED, if down { 215 } else { 255 }),
                Look::Chosen => (PAPER, if down { 44 } else if over { 66 } else { 56 }),
                Look::Plain => (PAPER, if down { 14 } else if over { 26 } else { 0 }),
            };
            canvas.round(button.place.grow(-p(2)), p(6), colour, ground);
            let ink = match button.look {
                Look::Off => 70,
                _ if down => 190,
                Look::Plain if !over => 220,
                _ => 255,
            };
            match button.face {
                Face::Icon(icon) => canvas.icon(icon, icon_place(button.place, self.dpi), PAPER, ink),
                Face::Square => canvas.round(button.place.grow(-p(SQUARE_ROOM)), p(2), PAPER, ink),
                Face::Microphone(Mic::On(level)) => {
                    let place = icon_place(button.place, self.dpi);
                    canvas.icon(&MIC, place, PAPER, ink);
                    canvas.only(filled(place, level));
                    // The head of the microphone, 6 of 24 units wide and 13 high, from the top 2.
                    canvas.round(Area::new(place.x + place.w * 9 / 24, place.y, place.w - 2 * (place.w * 9 / 24), place.h * 15 / 24), place.w / 8, PAPER, 255);
                    canvas.only(whole);
                }
                Face::Microphone(Mic::Off) => canvas.icon(&MIC_OFF, icon_place(button.place, self.dpi), ALARM, 255),
                Face::Microphone(Mic::Missing(_)) => canvas.icon(&MIC_OFF, icon_place(button.place, self.dpi), QUIET, ink),
            }
        }
        Ok(canvas)
    }
}

pub fn draw_tip(text: &str, dpi: u32, own_edge: bool) -> Result<Canvas, String> {
    let text = Font::new(12, false, dpi).write(text);
    let whole = Area::new(0, 0, text.w + 2 * px(9, dpi), px(26, dpi));
    let mut canvas = Canvas::new(whole.w, whole.h)?;
    canvas.round(whole, 0, INK, 255);
    if own_edge {
        canvas.surface(whole, px(TIP_CORNER, dpi), dpi);
    }
    canvas.text(&text, px(9, dpi), whole.h / 2, PAPER);
    Ok(canvas)
}
