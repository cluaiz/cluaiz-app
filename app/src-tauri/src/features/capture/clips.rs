//! Tests of the way from pictures to a finished MP4, GIF or JPEG list, with drawn pictures instead of a screen.
//! They need the media features of Windows. `CAPTURE_TEST_OUT` names a folder for the results, to open them with
//! other programs.
use super::film::Film;
use super::image::{fit, from_nv12};
use super::microphone::{Listen, Microphone, News};
use super::mux::{sound_of, with_sound};
use super::output::{Clip, QUALITY};
use super::screen::Session;
use super::sound::{tests::tone, Track, RATE};
use super::video::{decode, Encoder, Media};
use std::time::Instant;

#[derive(Clone, Copy, Debug)]
enum Show {
    /// A page with a blinking text cursor.
    Still,
    /// Lines of small black text moving up.
    Scroll,
    /// Every pixel changes with every frame.
    Moving,
}

/// Four bytes per pixel, like a copy of the screen.
fn draw(show: Show, w: usize, h: usize, frame: usize, to: &mut [u8]) {
    let glyph = |x: usize, y: usize| {
        // 6x10 letters out of a fixed noise, on lines 18 pixels apart.
        let (line, row) = (y / 18, y % 18);
        let word = (x / 6 + line * 31).wrapping_mul(2654435761) >> 7;
        row < 10 && x < w * 4 / 5 && word % 6 != 0 && (word >> (x % 6 + row / 2 * 3) & 1) == 1
    };
    for y in 0..h {
        for x in 0..w {
            let [b, g, r] = match show {
                Show::Still => {
                    let cursor = frame / 5 % 2 == 0 && (200..202).contains(&x) && (100..118).contains(&y);
                    if cursor || glyph(x, y) { [30, 30, 30] } else { [250, 250, 250] }
                }
                Show::Scroll => if glyph(x, y + frame * 9) { [30, 30, 30] } else { [250, 250, 250] },
                Show::Moving => {
                    let wave = |a: usize, b: usize| (((a as f32 * 0.021 + b as f32 * 0.013 + frame as f32 * 0.4).sin() + 1.0) * 120.0) as u8;
                    [wave(x, y), wave(y, x), wave(x + y, 300)]
                }
            };
            to[(y * w + x) * 4..][..4].copy_from_slice(&[b, g, r, 0]);
        }
    }
}

struct Cost {
    /// Processor time of comparing, scaling, converting and encoding, in seconds.
    work: f64,
}

/// The clip a recording of `show` gives, frame by frame as the recorder does it.
fn make(show: Show, area: (usize, usize), max_side: i32, fps: u32, seconds: usize) -> (Clip, Cost) {
    let (w, h) = fit(area.0 as i32, area.1 as i32, max_side);
    let mut encoder = Encoder::new(w, h, fps, QUALITY).unwrap();
    let mut picture = vec![0; area.0 * area.1 * 4];
    let mut write = |frame: &[u8], start: f64, length: f64| encoder.add(frame, start, length);
    let mut film = Film::new((area.0 as i32, area.1 as i32), (w, h), &mut write);
    let mut drawing = 0.0;
    let begun = processor_seconds();
    for frame in 0..seconds * fps as usize {
        let before = processor_seconds_thread();
        draw(show, area.0, area.1, frame, &mut picture);
        drawing += processor_seconds_thread() - before;
        film.add(&picture, frame as f64 / fps as f64).unwrap();
    }
    film.finish(seconds as f64).unwrap();
    let mp4 = encoder.finish().unwrap();
    let work = processor_seconds() - begun - drawing;
    (Clip { id: "test".into(), mp4, sound: None, w, h, seconds: seconds as f64, fps }, Cost { work })
}

fn ticks(read: impl FnOnce(&mut [windows::Win32::Foundation::FILETIME; 4])) -> f64 {
    let mut times = Default::default();
    read(&mut times);
    let [_, _, kernel, user] = times;
    [kernel, user].iter().map(|t| ((t.dwHighDateTime as u64) << 32 | t.dwLowDateTime as u64) as f64 / 1e7).sum()
}

fn processor_seconds() -> f64 {
    use windows::Win32::System::Threading::{GetCurrentProcess, GetProcessTimes};
    ticks(|[a, b, c, d]| unsafe { GetProcessTimes(GetCurrentProcess(), a, b, c, d) }.unwrap())
}

fn processor_seconds_thread() -> f64 {
    use windows::Win32::System::Threading::{GetCurrentThread, GetThreadTimes};
    ticks(|[a, b, c, d]| unsafe { GetThreadTimes(GetCurrentThread(), a, b, c, d) }.unwrap())
}

fn keep(name: &str, bytes: &[u8]) {
    if let Ok(folder) = std::env::var("CAPTURE_TEST_OUT") {
        std::fs::write(std::path::Path::new(&folder).join(name), bytes).unwrap();
    }
}

fn start() -> (Session, Media) {
    (Session::start().unwrap(), Media::start().unwrap())
}

#[test]
#[ignore = "needs the media features of Windows"]
fn a_clip_shows_the_right_colours_at_the_right_times() {
    let _on = start();
    Media::check().unwrap();
    // One colour per second, at a size whose rows the decoder pads.
    let colours = [[30u8, 30, 220, 0], [30, 200, 30, 0], [220, 60, 30, 0]];
    let mut encoder = Encoder::new(322, 182, 10, QUALITY).unwrap();
    let mut write = |frame: &[u8], start: f64, length: f64| encoder.add(frame, start, length);
    let mut film = Film::new((322, 182), (322, 182), &mut write);
    for i in 0..30 {
        film.add(&colours[i / 10].repeat(322 * 182), i as f64 / 10.0).unwrap();
    }
    film.finish(3.0).unwrap();
    let clip = Clip { id: "c".into(), mp4: encoder.finish().unwrap(), sound: None, w: 322, h: 182, seconds: 3.0, fps: 10 };
    keep("colours.mp4", &clip.mp4);
    let mut seen = Vec::new();
    decode(&clip.mp4, |frame| {
        println!("frame at {} s, {}x{} in memory", frame.time, frame.line, frame.lines);
        let picture = from_nv12(frame.nv12, frame.line, frame.lines, 322, 182);
        for (i, pixel) in picture.chunks_exact(3).enumerate() {
            let wanted = colours[frame.time.round() as usize];
            assert!(pixel.iter().zip(wanted).all(|(a, b)| a.abs_diff(b) <= 12), "{} s, pixel {i}: {pixel:?}", frame.time);
        }
        seen.push(frame.time);
        Ok(true)
    })
    .unwrap();
    assert_eq!(seen.len(), 3, "{seen:?}");
    let (header, bytes) = clip.take("frames", 3, usize::MAX).unwrap();
    let list = header["frames"].as_array().unwrap();
    assert_eq!(list.iter().map(|f| f["time"].as_f64().unwrap()).collect::<Vec<_>>(), [0.0, 1.5, 3.0]);
    let end = list.last().unwrap();
    assert_eq!((end["offset"].as_u64().unwrap() + end["length"].as_u64().unwrap()) as usize, bytes.len());
    for frame in list {
        assert_eq!(bytes[frame["offset"].as_u64().unwrap() as usize..][..2], [0xff, 0xd8]);
    }
}

#[test]
#[ignore = "needs the media features of Windows"]
fn every_answer_keeps_to_the_limit_or_says_no() {
    let _on = start();
    let (clip, _) = make(Show::Moving, (800, 450), 1280, 10, 4);
    for (kind, limits) in [("mp4", [200_000, 60_000]), ("gif", [2_000_000, 300_000]), ("frames", [150_000, 40_000])] {
        for most in limits {
            let (header, bytes) = clip.take(kind, 6, most).unwrap();
            println!("{kind} limit {most}: {} bytes {}x{}", bytes.len(), header["width"], header["height"]);
            assert!(bytes.len() <= most);
            keep(&format!("limit-{most}.{}", if kind == "frames" { "jpgs" } else { kind }), &bytes);
        }
        assert!(clip.take(kind, 6, 500).unwrap_err().starts_with("The clip does not fit"));
    }
    assert!(clip.take("webm", 1, usize::MAX).is_err());
}

#[test]
#[ignore = "needs the media features of Windows"]
fn a_still_clip_gives_one_picture() {
    let _on = start();
    let (clip, _) = make(Show::Still, (400, 300), 1280, 10, 1);
    let (header, _) = clip.take("frames", 8, usize::MAX).unwrap();
    println!("{header}");
    assert!(header["frames"].as_array().unwrap().len() <= 3);
}

/// A minute in which the picture jumps from black to white and a tone begins at the same moment, seven times.
#[test]
#[ignore = "needs the media features of Windows"]
fn the_sound_stays_with_the_pictures_for_a_minute() {
    let _on = start();
    let flashes = [2.0, 10.3, 21.7, 30.0, 41.5, 52.1, 59.0];
    let white = |time: f64| flashes.iter().any(|flash| (*flash..flash + 0.5).contains(&(time + 0.001)));
    let mut encoder = Encoder::new(320, 180, 10, QUALITY).unwrap();
    let mut write = |frame: &[u8], start: f64, length: f64| encoder.add(frame, start, length);
    let mut film = Film::new((320, 180), (320, 180), &mut write);
    for i in 0..600 {
        let time = i as f64 / 10.0;
        film.add(&vec![if white(time) { 240 } else { 16 }; 320 * 180 * 4], time).unwrap();
    }
    film.finish(60.0).unwrap();
    let mut track = Track::new(60.0);
    for flash in flashes {
        // In packets of 10 ms, as a microphone gives them.
        for (i, packet) in tone(440.0, 0.4, 0.5).chunks(RATE / 100).enumerate() {
            track.add(flash + i as f64 / 100.0, packet);
        }
    }
    let sound = track.finish(60.0).unwrap();
    let silent = encoder.finish().unwrap();
    assert!(sound_of(&silent).is_none());
    let begun = Instant::now();
    let both = with_sound(&silent, &sound.samples).unwrap();
    println!("{} bytes and with sound {}, put in after {:.0} ms", silent.len(), both.len(), begun.elapsed().as_secs_f64() * 1000.0);
    keep("sound.mp4", &both);

    // Every picture is still there, at its time.
    let frames = |mp4: &[u8]| {
        let mut list = Vec::new();
        decode(mp4, |frame| {
            list.push((frame.time, frame.nv12[frame.line * 90 + 160]));
            Ok(true)
        })
        .unwrap();
        list
    };
    let pictures = frames(&both);
    assert_eq!(pictures, frames(&silent));
    let heard = sound_of(&both).unwrap();
    let seconds = heard.len() as f64 / RATE as f64;
    assert!((seconds - 60.0).abs() < 0.06, "{seconds} s of sound");
    let mut seen: Vec<f64> = pictures.windows(2).filter(|pair| pair[0].1 < 100 && pair[1].1 > 100).map(|pair| pair[1].0).collect();
    seen.dedup();
    assert_eq!(seen.len(), flashes.len());
    for (flash, seen) in flashes.iter().zip(seen) {
        let from = ((flash - 0.3) * RATE as f64) as usize;
        let first = from + heard[from..].iter().position(|sample| sample.unsigned_abs() > 3000).unwrap();
        let apart = first as f64 / RATE as f64 - seen;
        println!("picture at {seen:.3} s, sound {:+.1} ms", apart * 1000.0);
        assert!(apart.abs() < 0.1, "{apart} s apart");
        let loudest = heard[first..first + RATE / 4].iter().map(|sample| sample.unsigned_abs()).max().unwrap() as f64 / 32767.0;
        assert!((loudest - 0.4).abs() < 0.05, "as loud as it was: {loudest}");
    }
    let quiet = heard[RATE * 5..RATE * 9].iter().map(|sample| sample.unsigned_abs()).max().unwrap();
    assert!(quiet < 60, "silence stays silent: {quiet}");
}

#[test]
#[ignore = "needs the media features of Windows"]
fn a_clip_with_sound_keeps_it_at_every_size_and_gives_it_alone() {
    let _on = start();
    let (mut clip, _) = make(Show::Moving, (800, 450), 1280, 10, 4);
    assert!(clip.take("sound", 0, usize::MAX).unwrap_err().contains("no sound"));
    let mut track = Track::new(60.0);
    track.add(1.5, &tone(440.0, 0.3, 1.0));
    clip.sound = track.finish(4.0);
    clip.mp4 = with_sound(&clip.mp4, &clip.sound.as_ref().unwrap().samples).unwrap();
    for most in [usize::MAX, 200_000, 110_000] {
        let (header, bytes) = clip.take("mp4", 0, most).unwrap();
        println!("limit {most}: {} bytes {}x{}", bytes.len(), header["width"], header["height"]);
        assert!(bytes.len() <= most);
        let heard = sound_of(&bytes).unwrap();
        assert!((heard.len() as f64 / RATE as f64 - 4.0).abs() < 0.06);
        assert!(heard[RATE * 2].unsigned_abs().max(heard[RATE * 2 + 27].unsigned_abs()) > 3000);
    }
    // The pictures are read from the same file.
    assert!(!clip.take("frames", 6, usize::MAX).unwrap().0["frames"].as_array().unwrap().is_empty());
    let (header, wav) = clip.take("sound", 0, usize::MAX).unwrap();
    println!("{header}");
    assert_eq!((header["mime"].as_str().unwrap(), wav.len()), ("audio/wav", 44 + 4 * 32_000));
    let spoken = header["spoken"].as_array().unwrap();
    assert_eq!(spoken.len(), 1);
    assert!((1.2..=1.5).contains(&spoken[0]["start"].as_f64().unwrap()) && (2.5..=2.8).contains(&spoken[0]["end"].as_f64().unwrap()));
    assert!(clip.take("sound", 0, 1000).is_err());
}

/// Says what this computer has. Where there is a microphone it must give samples with sensible times, and be closed
/// again; where there is none, the reason must come soon.
#[test]
#[ignore = "opens the microphone"]
fn the_microphone_of_this_computer_or_why_there_is_none() {
    let mut open = Microphone::open();
    let begun = super::microphone::clock();
    std::thread::sleep(std::time::Duration::from_millis(2500));
    let mut news = open.news();
    let ending = Instant::now();
    news.extend(open.end());
    println!("closed after {} ms", ending.elapsed().as_millis());
    assert!(ending.elapsed().as_millis() < 400);
    let (mut count, mut first) = (0, None);
    for piece in &news {
        match piece {
            News::Heard { at, samples } => {
                count += samples.len();
                first.get_or_insert(at - begun);
            }
            News::Gone(reason) => println!("no sound: {reason:?}: {}", reason.sentence()),
        }
    }
    println!("{count} samples, the first after {first:?} s");
    assert!(count > RATE || matches!(news.last(), Some(News::Gone(_))));
}

/// Prints the table of the README. Slow without `--release`.
#[test]
#[ignore = "a measurement"]
fn measure_sizes_and_processor_time() {
    let _on = start();
    println!("show, seconds, mp4 bytes, processor share of one core while recording, gif bytes, gif size, gif seconds to make");
    for show in [Show::Still, Show::Scroll, Show::Moving] {
        for seconds in [5, 10, 30] {
            let (clip, cost) = make(show, (1280, 720), 1280, 10, seconds);
            let name = format!("{show:?}-{seconds}").to_lowercase();
            keep(&format!("{name}.mp4"), &clip.mp4);
            let begun = Instant::now();
            let (header, gif) = clip.take("gif", 0, usize::MAX).unwrap();
            let took = begun.elapsed().as_secs_f64();
            keep(&format!("{name}.gif"), &gif);
            println!(
                "{show:?}, {seconds}, {}, {:.1} %, {}, {}x{}, {took:.1}",
                clip.mp4.len(), cost.work / seconds as f64 * 100.0, gif.len(), header["width"], header["height"]
            );
        }
    }
}
