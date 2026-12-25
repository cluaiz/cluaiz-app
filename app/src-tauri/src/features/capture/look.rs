//! How the bars and the selection look, drawn without a window: spacing measured in the drawn pixels, the time one
//! movement of the pointer costs, and pictures of every state to look at (`CAPTURE_TEST_OUT` names their folder).
use super::area::{px, Area};
use super::draw::{Canvas, EDGE, INK};
use super::live::keep;
use super::overlay::{Now, Overlay};
use super::row::{draw_tip, Mark, Mic, Press, Row, TIP_CORNER};
use super::screen::{Picture, Session};
use super::sound::LEVELS;
use super::{bar, pick, Mode, Take};
use std::time::Instant;
use windows::Win32::Graphics::Gdi::{BitBlt, GdiFlush, SRCCOPY};

pub fn choice(dpi: u32, record: bool, take: Take) -> Row {
    pick::row(dpi, pick::Offer { record, seconds: Some(40.0) }, take, true)
}

fn recording(dpi: u32, now: f64, mic: Mic) -> Row {
    bar::row(dpi, bar::Shown::new(now, 40.0, mic))
}

const SCALINGS: [u32; 4] = [96, 120, 144, 192];

/// First and last column (exclusive) with something in it, its first and last row, for everything that stands apart.
fn things(mut row: Row) -> Vec<Area> {
    // Under everything, from end to end.
    row.marks.retain(|mark| !matches!(mark, Mark::Progress(_)));
    let canvas = row.draw(None, None, false).unwrap();
    unsafe { GdiFlush() }.ok().unwrap();
    let (w, h) = (canvas.picture.w, canvas.picture.h);
    let pixels = canvas.picture.pixels();
    let ground = [INK as u8, (INK >> 8) as u8, (INK >> 16) as u8];
    let seen = |x: i32, y: i32| (0..3).any(|c| pixels[((y * w + x) * 4) as usize + c].abs_diff(ground[c]) > 10);
    let mut list: Vec<Area> = Vec::new();
    for x in 0..w {
        let rows: Vec<i32> = (0..h).filter(|y| seen(x, *y)).collect();
        let (Some(top), Some(bottom)) = (rows.first(), rows.last()) else { continue };
        let column = Area::new(x, *top, 1, bottom + 1 - top);
        match list.last_mut() {
            // Dots, dashes and letters that belong together stand closer than this.
            Some(last) if x - last.right() < px(7, row.dpi) => *last = last.union(column),
            _ => list.push(column),
        }
    }
    list
}

fn check(name: &str, row: Row, count: usize, equal: &[usize]) {
    let (dpi, w, h) = (row.dpi, row.w, row.h);
    let list = things(row);
    assert_eq!(list.len(), count, "{name} at {dpi}: {list:?}");
    let (left, right) = (list[0].x, w - list[count - 1].right());
    let gaps: Vec<i32> = list.windows(2).map(|pair| pair[1].x - pair[0].right()).collect();
    let middles: Vec<i32> = list.iter().map(|thing| thing.y - (h - thing.bottom())).collect();
    println!("{name} {} %: {} x {}, left {left}, right {right}, gaps {gaps:?}, above minus below {middles:?}", dpi * 100 / 96, w, h);
    assert!((left - right).abs() <= 1, "left {left}, right {right}");
    let between: Vec<i32> = equal.iter().map(|i| gaps[*i]).collect();
    assert!(between.iter().max().unwrap() - between.iter().min().unwrap() <= 1, "between groups: {between:?}");
    // The slash between time and limit goes a little lower than the digits do.
    let slash = |i: usize| (name == "recording" && i == 1) as i32;
    assert!(middles.iter().enumerate().all(|(i, off)| off.abs() <= 1 + slash(i)), "not in the middle: {middles:?}");
}

#[test]
fn the_room_at_both_ends_and_between_the_groups_is_equal_at_every_scaling() {
    for dpi in SCALINGS {
        // Grip | camera and video | line | area, window, screen, free | line | close
        check("bar", choice(dpi, true, Take::Screenshot), 9, &[0, 1, 2, 6, 7]);
        // Grip | camera and video | microphone | line | ...
        check("video chosen", choice(dpi, true, Take::Record), 10, &[0, 1, 2, 3, 7, 8]);
        check("without video", choice(dpi, false, Take::Screenshot), 9, &[0, 1, 2, 6, 7]);
        // Dot | time and limit | line | microphone | stop | cancel
        for (now, mic) in [(9.0, Mic::On(3)), (28.0, Mic::Off), (31.0, Mic::Missing("No microphone found"))] {
            check("recording", recording(dpi, now, mic), 6, &[1, 2]);
        }
        for (row, most) in [(choice(dpi, true, Take::Screenshot), 320), (choice(dpi, true, Take::Record), 350), (recording(dpi, 3.0, Mic::Off), 280)] {
            assert!(row.buttons.iter().all(|button| (button.place.w, button.place.h) == (px(32, dpi), px(32, dpi))));
            assert_eq!(row.h, px(40, dpi));
            assert!(row.w <= px(most, dpi), "compact: {}", row.w);
        }
    }
}

#[test]
fn the_tooltip_says_why_a_video_has_no_free_form() {
    let tip = |take| choice(96, true, take).buttons.into_iter().find(|button| button.means == Press::Mode(Mode::Free)).unwrap().tip;
    assert_eq!(tip(Take::Screenshot), "Free form");
    assert!(tip(Take::Record).contains("video is always a rectangle"));
    assert!(!choice(96, false, Take::Screenshot).buttons.iter().any(|button| button.means == Press::Take(Take::Record)));
}

#[test]
fn the_video_button_says_how_long_and_only_a_video_has_a_microphone() {
    let tip = |row: Row, means| row.buttons.into_iter().find(|button| button.means == means).map(|button| button.tip);
    let video = Press::Take(Take::Record);
    assert_eq!(tip(choice(96, true, Take::Screenshot), video).unwrap(), "Record video, up to 40 s");
    let unknown = pick::Offer { record: true, seconds: None };
    assert_eq!(tip(pick::row(96, unknown, Take::Screenshot, true), video).unwrap(), "Record video");
    assert_eq!(tip(choice(96, true, Take::Screenshot), Press::Microphone), None);
    assert_eq!(tip(pick::row(96, unknown, Take::Record, true), Press::Microphone).unwrap(), "Microphone on");
    assert_eq!(tip(pick::row(96, unknown, Take::Record, false), Press::Microphone).unwrap(), "Microphone off");
}

#[test]
fn the_recording_bar_shows_time_and_limit_and_warns_in_the_last_five_seconds() {
    let show = |now: f64, limit: f64| {
        let row = bar::row(96, bar::Shown::new(now, limit, Mic::On(0)));
        let texts: Vec<String> = row.marks.iter().filter_map(|mark| if let Mark::Text(text, ..) = mark { Some(text.clone()) } else { None }).collect();
        let part = row.marks.iter().find_map(|mark| if let Mark::Progress(part) = mark { Some(*part) } else { None }).unwrap();
        (texts.join(" "), part, row.marks.iter().any(|mark| matches!(mark, Mark::Alarm(_))), row.w)
    };
    let (texts, part, alarm, w) = show(12.4, 40.0);
    assert_eq!((texts.as_str(), alarm), ("0:12 / 0:40", false));
    assert!((part - 0.31).abs() < 0.005);
    assert!(!show(34.9, 40.0).2);
    let (texts, part, alarm, late) = show(35.0, 40.0);
    assert_eq!((texts.as_str(), alarm), ("0:35 / 0:40", true));
    assert!(part < 0.9 && late == w, "nothing moves when the colour changes");
    assert_eq!(show(61.0, 120.0).0, "1:01 / 2:00");
    // A very short limit warns in its second half only.
    assert!(!show(1.9, 4.0).2 && show(2.0, 4.0).2);
}

/// The microphone looks different with every level, and off is not on.
#[test]
fn the_microphone_shows_its_level() {
    let seen = |mic| {
        let canvas = recording(96, 5.0, mic).draw(None, None, false).unwrap();
        unsafe { GdiFlush() }.ok().unwrap();
        canvas.picture.pixels().iter().map(|part| *part as u64).sum::<u64>()
    };
    let levels: Vec<u64> = (0..=LEVELS).map(|level| seen(Mic::On(level))).collect();
    assert!(levels.windows(2).all(|pair| pair[1] > pair[0]), "{levels:?}");
    assert!(![Mic::Off, Mic::Missing("")].map(seen).iter().any(|sum| levels.contains(sum)));
}

fn save(name: &str, canvas: &Canvas) {
    unsafe { GdiFlush() }.ok().unwrap();
    let (w, h) = (canvas.picture.w, canvas.picture.h);
    let bgr = super::area::crop_bgr(canvas.picture.pixels(), w, Area::new(0, 0, w, h));
    keep(name, &super::picture::png(&bgr, w, h).unwrap());
}

/// Puts a window on a sheet the way Windows 11 does: smooth round corners with a line, and a soft shadow.
fn put(sheet: &mut Canvas, window: &Canvas, at: (i32, i32), corner: i32, dpi: u32) {
    let (w, h) = (window.picture.w, window.picture.h);
    let place = Area::new(at.0, at.1, w, h);
    for i in (1..=px(8, dpi)).rev() {
        sheet.round(place.moved(0, px(3, dpi)).grow(i), corner + i, 0, 5);
    }
    // What the corners will not cover
    let before = Canvas::new(w, h).unwrap();
    unsafe {
        BitBlt(before.picture.dc, 0, 0, w, h, Some(sheet.picture.dc), at.0, at.1, SRCCOPY).unwrap();
        BitBlt(sheet.picture.dc, at.0, at.1, w, h, Some(window.picture.dc), 0, 0, SRCCOPY).unwrap();
        GdiFlush().ok().unwrap();
    }
    let (r, sheet_w) = (corner as f32, sheet.picture.w);
    let out = sheet.picture.pixels_mut();
    for (y, x) in (0..h).flat_map(|y| (0..w).map(move |x| (y, x))) {
        let dx = (r - (x as f32 + 0.5).min(w as f32 - x as f32 - 0.5)).max(0.0);
        let dy = (r - (y as f32 + 0.5).min(h as f32 - y as f32 - 0.5)).max(0.0);
        let cover = if dx > 0.0 && dy > 0.0 { (r + 0.5 - dx.hypot(dy)).clamp(0.0, 1.0) } else { 1.0 };
        for c in 0..3 {
            let pixel = (((at.1 + y) * sheet_w + at.0 + x) * 4) as usize + c;
            let old = before.picture.pixels()[((y * w + x) * 4) as usize + c] as f32;
            // The line fades with the corner, it does not mix with the black under the window.
            let new = if cover < 1.0 { (EDGE >> (8 * c)) as u8 as f32 } else { out[pixel] as f32 };
            out[pixel] = (old + (new - old) * cover).round() as u8;
        }
    }
}

#[test]
#[ignore = "writes pictures to look at"]
fn pictures_of_every_state() {
    let _session = Session::start().unwrap();
    for dpi in SCALINGS {
        for (ground, colour) in [("light", 0xf3f3f3), ("dark", 0x202020)] {
            let p = |n: i32| px(n, dpi);
            let mut sheet = Canvas::new(p(760), p(570)).unwrap();
            let whole = Area::new(0, 0, p(760), p(570));
            sheet.round(whole, 0, colour, 255);
            let mut place = |column: i32, line: i32, row: Row, over: Option<Press>, down: bool| {
                let at = (p(24 + column * 368), p(20 + line * 92));
                let over = over.map(|means| row.buttons.iter().position(|button| button.means == means).unwrap());
                put(&mut sheet, &row.draw(over, over.filter(|_| down), true).unwrap(), at, p(8), dpi);
                if let Some(button) = over.filter(|_| !down).map(|over| &row.buttons[over]) {
                    let tip = draw_tip(&button.tip, dpi, true).unwrap();
                    let x = (at.0 + button.place.x + (button.place.w - tip.picture.w) / 2).max(p(6));
                    put(&mut sheet, &tip, (x, at.1 + row.h + p(6)), p(TIP_CORNER), dpi);
                }
            };
            let pick = |take| choice(dpi, true, take);
            place(0, 0, pick(Take::Screenshot), None, false);
            place(1, 0, pick(Take::Record), None, false);
            place(0, 1, pick(Take::Screenshot), Some(Press::Mode(Mode::Window)), false);
            place(1, 1, pick(Take::Record), Some(Press::Mode(Mode::Free)), false);
            place(0, 2, pick(Take::Screenshot), Some(Press::Mode(Mode::Area)), true);
            place(1, 2, pick(Take::Screenshot), Some(Press::Take(Take::Record)), false);
            place(0, 3, choice(dpi, false, Take::Screenshot), Some(Press::Close), false);
            place(1, 3, pick::row(dpi, pick::Offer { record: true, seconds: Some(40.0) }, Take::Record, false), Some(Press::Microphone), false);
            place(0, 4, recording(dpi, 12.4, Mic::On(4)), Some(Press::Stop), false);
            place(1, 4, recording(dpi, 24.0, Mic::Off), Some(Press::Microphone), false);
            place(0, 5, recording(dpi, 36.2, Mic::On(2)), None, false);
            place(1, 5, recording(dpi, 3.0, Mic::Missing("No microphone found")), Some(Press::Microphone), false);
            save(&format!("bar-{ground}-{}.png", dpi * 100 / 96), &sheet);
        }
        for mode in [Mode::Area, Mode::Window, Mode::Free] {
            for dark in [false, true] {
                let mut overlay = selection(mode, desktop(px(1280, dpi), px(720, dpi), dpi, dark), dpi);
                let at = |x: i32, y: i32| (px(x, dpi), px(y, dpi));
                let name = format!("select-{mode:?}-{}-{}", if dark { "dark" } else { "light" }, dpi * 100 / 96).to_lowercase();
                if mode == Mode::Window {
                    overlay.moved(at(500, 400));
                    save(&format!("{name}.png"), &overlay.shown);
                    continue;
                }
                save(&format!("{name}-hint.png"), &overlay.shown);
                draw(&mut overlay, mode, at);
                save(&format!("{name}.png"), &overlay.shown);
            }
        }
    }
}

fn draw(overlay: &mut Overlay, mode: Mode, at: impl Fn(i32, i32) -> (i32, i32)) {
    if mode == Mode::Area {
        overlay.start(at(300, 220));
        overlay.moved(at(700, 420));
        overlay.moved(at(860, 540));
        return;
    }
    let form = |i: i32| {
        let turn = i as f32 / 200.0 * std::f32::consts::TAU;
        let far = 1.0 + 0.16 * (3.0 * turn).sin();
        at((560.0 + 270.0 * far * turn.cos()) as i32, (390.0 + 170.0 * far * turn.sin()) as i32)
    };
    overlay.start(form(0));
    for i in 1..165 {
        overlay.moved(form(i));
    }
}

fn selection(mode: Mode, screen: Canvas, dpi: u32) -> Overlay {
    let (w, h) = (screen.picture.w, screen.picture.h);
    let p = |n: i32| px(n, dpi);
    let windows = vec![Area::new(p(260), p(180), p(620), p(400))];
    Overlay::new(mode, screen.picture, windows, vec![Area::new(0, 0, w, h)], (Area::new(0, 0, w, h), dpi), 1).unwrap()
}

/// Something like a desktop with a program on it.
fn desktop(w: i32, h: i32, dpi: u32, dark: bool) -> Canvas {
    use super::draw::Font;
    let p = |n: i32| px(n, dpi);
    let (ground, paper, bar, ink) = if dark { (0x14213d, 0x1f1f1f, 0x2b2b2b, 0xdedede) } else { (0xa9c4e6, 0xffffff, 0xeeeeee, 0x222222) };
    let mut canvas = Canvas::new(w, h).unwrap();
    canvas.round(Area::new(0, 0, w, h), 0, ground, 255);
    canvas.round(Area::new(p(260), p(180), p(620), p(400)), p(8), paper, 255);
    canvas.round(Area::new(p(260), p(180), p(620), p(36)), p(8), bar, 255);
    let font = Font::new(14, false, dpi);
    canvas.text(&font.write("Notes"), p(280), p(198), ink);
    for line in 0..11 {
        canvas.text(&font.write("The quick brown fox jumps over the lazy dog, and nobody minds."), p(290), p(244 + line * 28), ink);
    }
    canvas
}

/// One movement of the pointer on a 4K monitor: working out and drawing what changed, and copying it to the window.
#[test]
#[ignore = "measures time"]
fn a_movement_on_a_4k_monitor_costs_little() {
    let _session = Session::start().unwrap();
    let (w, h) = (3840, 2160);
    let area = |i: i32| (300 + i * 8, 200 + i * 4 + i % 7 * 3);
    let turn = |i: i32| {
        let angle = i as f32 / 1200.0 * std::f32::consts::TAU;
        ((1920.0 + 1700.0 * angle.cos()) as i32, (1080.0 + 950.0 * angle.sin()) as i32)
    };
    let ways: [(&str, Mode, i32, &dyn Fn(i32) -> (i32, i32)); 3] =
        [("area", Mode::Area, 420, &area), ("free form", Mode::Free, 1180, &turn), ("window", Mode::Window, 60, &|i| (1000 + i % 2 * 2500, 900))];
    for (name, mode, count, way) in ways {
        let (screen, window) = (desktop(w, h, 192, false), Canvas::new(w, h).unwrap());
        let begun = Instant::now();
        let mut overlay = selection(mode, screen, 192);
        let opened = begun.elapsed().as_secs_f64() * 1000.0;
        overlay.start(way(0));
        let mut times: Vec<f64> = (1..count)
            .map(|i| {
                let start = Instant::now();
                for part in overlay.moved(way(i)) {
                    unsafe { BitBlt(window.picture.dc, part.x, part.y, part.w, part.h, Some(overlay.shown.picture.dc), part.x, part.y, SRCCOPY) }.unwrap();
                }
                unsafe { GdiFlush() }.ok().unwrap();
                start.elapsed().as_secs_f64() * 1000.0
            })
            .collect();
        let same = window_shows(&window.picture, &overlay.shown.picture);
        let start = Instant::now();
        overlay.finish(way(count - 1));
        let finish = start.elapsed().as_secs_f64() * 1000.0;
        assert!(matches!(overlay.now, Now::Done(_)), "{name}");
        times.sort_by(f64::total_cmp);
        let average = times.iter().sum::<f64>() / times.len() as f64;
        println!(
            "{name}: {} moves on {w} x {h}: average {average:.2} ms, 95 of 100 under {:.2} ms, longest {:.2} ms; ready after {opened:.0} ms, end {finish:.0} ms",
            times.len(), times[times.len() * 95 / 100], times[times.len() - 1]
        );
        assert!(same, "{name}: the window shows something else than it should");
        assert!(name == "window" || average < 16.0, "{name} is slower than a monitor with 60 pictures a second");
    }
}

/// Everything that was reported as changed is in the window; where nothing was reported the window is still empty.
fn window_shows(window: &Picture, shown: &Picture) -> bool {
    let differ = window.pixels().chunks_exact(4).zip(shown.pixels().chunks_exact(4)).position(|(a, b)| a[..3] != b[..3] && a[..3] != [0; 3]);
    if let Some(at) = differ.map(|at| at as i32) {
        println!("different at {},{}: {:?} and not {:?}", at % window.w, at / window.w, &window.pixels()[at as usize * 4..][..3], &shown.pixels()[at as usize * 4..][..3]);
    }
    differ.is_none()
}
