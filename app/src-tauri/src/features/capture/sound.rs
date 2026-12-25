//! The sound of a recording: one line of samples that keeps the time of the pictures, where in it somebody speaks, and
//! the small WAV for speech recognition. No Windows calls.
use std::ops::Range;

/// Samples a second, one channel, 16 bits. What the AAC encoder of Windows takes.
pub const RATE: usize = 48_000;
/// Speech models work with this rate.
const SPEECH_RATE: usize = 16_000;
/// The clock of a microphone and the one of the computer differ a little. Below this the samples just follow each
/// other; above it silence is put in or samples are left out. A tenth of this is already hard to notice.
const APART: usize = RATE * 30 / 1000;

/// Everything that was heard, from the first picture on.
pub struct Track {
    samples: Vec<i16>,
    /// Samples in the longest recording. After sleep, or from a driver with a wrong clock, a time can be hours away.
    most: usize,
}

impl Track {
    pub fn new(max_seconds: f64) -> Self {
        Self { samples: Vec::new(), most: (max_seconds * RATE as f64).ceil() as usize }
    }

    /// `at`: seconds after the first picture at which the first of `heard` was heard; below zero when the microphone
    /// was there earlier. Time without sound becomes silence. What is later than the longest recording is not kept.
    pub fn add(&mut self, at: f64, heard: &[i16]) {
        let place = (at * RATE as f64).round() as i64;
        if place >= self.most as i64 {
            return;
        }
        let ahead = self.samples.len() as i64 - place;
        // Also the very first samples stand where they were heard.
        if self.samples.is_empty() || ahead.unsigned_abs() as usize > APART {
            if ahead >= heard.len() as i64 {
                return;
            }
            if ahead < 0 {
                self.samples.resize(place as usize, 0);
            }
            self.samples.extend(&heard[ahead.max(0) as usize..]);
        } else {
            self.samples.extend(heard);
        }
        self.samples.truncate(self.most);
    }

    /// As long as the pictures; nothing when nobody could be heard.
    pub fn finish(mut self, seconds: f64) -> Option<Sound> {
        self.samples.resize((seconds * RATE as f64).round() as usize, 0);
        let spoken = stretches(&self.samples);
        (!spoken.is_empty()).then_some(Sound { samples: self.samples, spoken })
    }
}

/// The sound of a finished recording in which something can be heard.
pub struct Sound {
    pub samples: Vec<i16>,
    /// Where something stands out from the noise of the room, in seconds.
    pub spoken: Vec<Range<f64>>,
}

/// Loudness of some samples, in decibels below the loudest possible.
fn loudness(samples: &[i16]) -> f32 {
    let sum: f64 = samples.iter().map(|sample| (*sample as f64 / 32768.0).powi(2)).sum();
    (10.0 * (sum / samples.len().max(1) as f64).max(1e-12).log10()) as f32
}

/// Steps of the small level on the microphone.
pub const LEVELS: u8 = 6;

/// How loud `samples` are, as a step from 0 to `LEVELS`: a quiet room is 0, speech near the microphone is high.
pub fn level(samples: &[i16]) -> u8 {
    ((loudness(samples) + 50.0) / 36.0 * LEVELS as f32).ceil().clamp(0.0, LEVELS as f32) as u8
}

const STEP: f64 = 0.02;
/// Quieter than this is nothing, however quiet the rest is.
const NOTHING: f32 = -55.0;
/// So much louder than the room is somebody.
const ABOVE_ROOM: f32 = 9.0;
/// A room is never taken for louder than this: a recording that is loud from end to end is not a noise.
const LOUD_ROOM: f32 = -40.0;
/// Shorter is a key or a mouse button.
const SHORTEST: usize = 5;
/// Two sounds nearer than this belong to one sentence.
const PAUSE: usize = 40;
/// Kept before and after, for the soft begin and end of words.
const EDGE: usize = 12;
/// A longer stretch is divided at its quietest place, so that the words stand near their picture.
const LONGEST: usize = 500;

/// Where something stands out from the noise of the room, in seconds. Empty for silence, for an even noise and for
/// single clicks: a speech model makes up words out of those.
fn stretches(samples: &[i16]) -> Vec<Range<f64>> {
    let loud: Vec<f32> = samples.chunks((RATE as f64 * STEP) as usize).map(loudness).collect();
    let mut room: Vec<f32> = loud.iter().copied().filter(|loud| *loud > -100.0).collect();
    room.sort_by(f32::total_cmp);
    let Some(room) = room.get(room.len() / 10) else { return Vec::new() };
    let least = (room.min(LOUD_ROOM) + ABOVE_ROOM).max(NOTHING);

    let mut found: Vec<Range<usize>> = Vec::new();
    let mut begun = None;
    for i in 0..=loud.len() {
        if loud.get(i).is_some_and(|loud| *loud > least) {
            begun.get_or_insert(i);
        } else if let Some(begin) = begun.take().filter(|begin| i - begin >= SHORTEST) {
            match found.last_mut() {
                Some(last) if begin - last.end < PAUSE => last.end = i,
                _ => found.push(begin..i),
            }
        }
    }
    let mut parts = Vec::new();
    for stretch in found {
        let (mut begin, end) = (stretch.start.saturating_sub(EDGE), (stretch.end + EDGE).min(loud.len()));
        while end - begin > LONGEST {
            let quiet = |i: &usize| loud[i - 3..i + 4].iter().map(|loud| loud.max(-80.0)).sum::<f32>();
            let cut = (begin + LONGEST / 2..begin + LONGEST).filter(|i| i + 4 <= loud.len()).min_by(|a, b| quiet(a).total_cmp(&quiet(b)));
            let cut = cut.unwrap_or(begin + LONGEST);
            parts.push(begin..cut);
            begin = cut;
        }
        parts.push(begin..end);
    }
    let last = samples.len() as f64 / RATE as f64;
    parts.into_iter().map(|part| part.start as f64 * STEP..(part.end as f64 * STEP).min(last)).collect()
}

impl Sound {
    /// 16 kHz, one channel, 16 bits: a third of the bytes, and all that speech models use.
    pub fn wav(&self) -> Vec<u8> {
        let small = thirds(&self.samples);
        let bytes = small.len() as u32 * 2;
        let mut out = Vec::with_capacity(44 + bytes as usize);
        out.extend(b"RIFF");
        out.extend((36 + bytes).to_le_bytes());
        out.extend(b"WAVEfmt ");
        out.extend(16u32.to_le_bytes());
        out.extend(1u16.to_le_bytes());
        out.extend(1u16.to_le_bytes());
        out.extend((SPEECH_RATE as u32).to_le_bytes());
        out.extend((SPEECH_RATE as u32 * 2).to_le_bytes());
        out.extend(2u16.to_le_bytes());
        out.extend(16u16.to_le_bytes());
        out.extend(b"data");
        out.extend(bytes.to_le_bytes());
        out.extend(small.iter().flat_map(|sample| sample.to_le_bytes()));
        out
    }
}

/// Every third sample, after everything above 7.2 kHz was taken out, which would come back as a wrong tone.
fn thirds(samples: &[i16]) -> Vec<i16> {
    const HALF: isize = 30;
    let cut = 7_200.0 / RATE as f64;
    let mut filter: Vec<f64> = (-HALF..=HALF)
        .map(|i| {
            let (x, turn) = (i as f64, std::f64::consts::TAU);
            let wave = if i == 0 { 2.0 * cut } else { (turn * cut * x).sin() / (std::f64::consts::PI * x) };
            wave * (0.5 + 0.5 * (std::f64::consts::PI * x / (HALF + 1) as f64).cos())
        })
        .collect();
    let sum: f64 = filter.iter().sum();
    filter.iter_mut().for_each(|part| *part /= sum);
    (0..samples.len() / 3)
        .map(|i| {
            let middle = i as isize * 3;
            let sum: f64 = filter
                .iter()
                .enumerate()
                .filter_map(|(k, part)| samples.get(usize::try_from(middle + k as isize - HALF).ok()?).map(|sample| *sample as f64 * part))
                .sum();
            sum.round().clamp(-32768.0, 32767.0) as i16
        })
        .collect()
}

#[cfg(test)]
pub mod tests {
    use super::*;

    /// A tone of `pitch` with this height, from 0 to 1.
    pub fn tone(pitch: f64, height: f64, seconds: f64) -> Vec<i16> {
        (0..(seconds * RATE as f64) as usize)
            .map(|i| ((i as f64 / RATE as f64 * pitch * std::f64::consts::TAU).sin() * height * 32767.0) as i16)
            .collect()
    }

    /// An even noise like a fan.
    fn noise(height: f64, seconds: f64) -> Vec<i16> {
        let mut seed = 7u32;
        (0..(seconds * RATE as f64) as usize)
            .map(|_| {
                seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
                (((seed >> 16) as f64 / 32768.0 - 1.0) * height * 32767.0) as i16
            })
            .collect()
    }

    fn mixed(mut ground: Vec<i16>, at: f64, sound: &[i16]) -> Vec<i16> {
        let begin = (at * RATE as f64) as usize;
        for (a, b) in ground[begin..].iter_mut().zip(sound) {
            *a = a.saturating_add(*b);
        }
        ground
    }

    #[test]
    fn sound_stands_where_it_was_heard_and_gaps_are_silent() {
        let mut track = Track::new(3.0);
        // There a tenth of a second before the first picture, then off from 1.0 to 2.5 s.
        track.add(-0.1, &[5; RATE / 5]);
        for i in 0..9 {
            // Packets come a little early and late; that must not make holes.
            track.add(0.1 + i as f64 * 0.1 + [0.0, 0.004, -0.003][i % 3], &[5; RATE / 10]);
        }
        track.add(2.5, &[7; RATE / 2]);
        assert_eq!(track.samples.len(), RATE * 3);
        let kind = |at: f64| track.samples[(at * RATE as f64) as usize];
        assert!((0..100).all(|i| kind(i as f64 / 100.0) == 5), "no hole");
        assert_eq!([kind(1.01), kind(2.49), kind(2.51), kind(2.99)], [0, 0, 7, 7]);
    }

    #[test]
    fn a_microphone_with_another_clock_stays_near_the_pictures() {
        // 0.2 % too slow: a minute would end 120 ms apart.
        let mut track = Track::new(61.0);
        let packet = RATE / 100;
        for i in 0..6000 {
            track.add(i as f64 * packet as f64 / RATE as f64 * 1.002, &[1; RATE / 100]);
        }
        let apart = track.samples.len() as f64 / RATE as f64 - 60.0 * 1.002;
        assert!(apart.abs() < 0.04, "{apart} s apart");
    }

    #[test]
    fn a_track_is_as_long_as_the_pictures() {
        for heard in [1.0, 3.0] {
            let mut track = Track::new(4.0);
            track.add(0.0, &tone(300.0, 0.3, heard));
            assert_eq!(track.finish(2.0).unwrap().samples.len(), 2 * RATE);
        }
    }

    #[test]
    fn nothing_after_the_longest_recording_is_kept() {
        let mut track = Track::new(2.0);
        track.add(0.0, &[5; RATE]);
        for at in [60.0, 1e6, f64::INFINITY] {
            track.add(at, &[7; RATE / 10]);
            assert_eq!(track.samples.len(), RATE, "a packet from after sleep, at {at} s");
        }
        track.add(1.0, &[6; RATE * 3 / 2]);
        assert_eq!(track.samples.len(), 2 * RATE, "a long last packet is cut");
        track.add(2.0, &[6; RATE / 10]);
        assert_eq!(track.samples.len(), 2 * RATE);
        assert_eq!([track.samples[RATE - 1], track.samples[RATE], track.samples[2 * RATE - 1]], [5, 6, 6]);
    }

    #[test]
    fn nobody_speaks_in_silence_noise_or_clicks() {
        assert!(Track::new(3.0).finish(3.0).is_none(), "never on");
        let quiet = |samples: Vec<i16>| stretches(&samples).is_empty();
        assert!(quiet(vec![0; RATE * 3]));
        assert!(quiet(vec![]));
        assert!(quiet(noise(0.0005, 5.0)), "a quiet microphone");
        assert!(quiet(noise(0.01, 5.0)), "a fan");
        let mut typing = noise(0.001, 5.0);
        for i in 0..20 {
            typing = mixed(typing, 0.2 + i as f64 * 0.21, &noise(0.3, 0.03));
        }
        assert!(quiet(typing), "a keyboard");
    }

    #[test]
    fn speech_is_found_with_its_times() {
        let mut heard = noise(0.002, 12.0);
        // Two words of one sentence, then another sentence.
        for (at, long) in [(3.0, 0.4), (3.8, 0.6), (8.0, 1.0)] {
            heard = mixed(heard, at, &tone(220.0, 0.1, long));
        }
        let found = stretches(&heard);
        println!("{found:?}");
        assert_eq!(found.len(), 2);
        for (part, (begin, end)) in found.iter().zip([(3.0, 4.4), (8.0, 9.0)]) {
            assert!((begin - 0.3..=begin).contains(&part.start) && (end..=end + 0.3).contains(&part.end), "{part:?}");
        }
        // Somebody who never stops is divided at the pauses for breath and nothing is lost.
        let mut long = noise(0.002, 26.0);
        for i in 0..8 {
            long = mixed(long, i as f64 * 3.2, &tone(220.0, 0.1, 2.9));
        }
        let found = stretches(&long);
        println!("{found:?}");
        assert!(found.len() >= 3 && found.iter().all(|part| part.end - part.start <= 10.1));
        assert!(found.windows(2).all(|pair| pair[0].end == pair[1].start && (pair[0].end % 3.2 > 2.85 || pair[0].end % 3.2 < 0.05)));
        // Loud from beginning to end is a sound, too.
        assert_eq!(stretches(&tone(220.0, 0.2, 5.0)).len(), 1);
    }

    #[test]
    fn the_small_wav_keeps_speech_and_drops_what_it_cannot_hold() {
        let height = |pitch: f64| {
            let small = thirds(&tone(pitch, 0.5, 1.0));
            assert_eq!(small.len(), SPEECH_RATE);
            small[500..15_500].iter().map(|sample| sample.unsigned_abs()).max().unwrap() as f64 / 32767.0
        };
        assert!((height(1000.0) - 0.5).abs() < 0.01 && (height(5000.0) - 0.5).abs() < 0.02);
        assert!(height(11_000.0) < 0.005, "{}", height(11_000.0));
        let sound = Sound { samples: tone(440.0, 0.5, 2.0), spoken: vec![] };
        let wav = sound.wav();
        assert_eq!(wav.len(), 44 + 2 * 2 * SPEECH_RATE);
        assert_eq!((&wav[..4], &wav[8..12], &wav[36..40]), (&b"RIFF"[..], &b"WAVE"[..], &b"data"[..]));
        assert_eq!(u32::from_le_bytes(wav[40..44].try_into().unwrap()) as usize, wav.len() - 44);
    }

    #[test]
    fn the_level_is_nothing_in_a_quiet_room_and_full_for_a_loud_voice() {
        assert_eq!([level(&[]), level(&noise(0.002, 0.1)), level(&tone(200.0, 0.5, 0.1))], [0, 0, LEVELS]);
        let speech = level(&tone(200.0, 0.05, 0.1));
        assert!(speech > 1 && speech < LEVELS, "{speech}");
    }
}
