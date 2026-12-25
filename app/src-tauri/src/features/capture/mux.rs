//! Puts the sound into a finished MP4: AAC beside the pictures, which are copied as they are. Made after the recording,
//! because only then it is known whether anything was heard; without sound the clip has no sound track at all.
use super::picture::{memory_stream, read_all};
use super::sound::RATE;
use super::video::{attributes, plain, TICKS};
use windows::core::{Error, Result, PCWSTR};
use windows::Win32::Media::MediaFoundation::*;

/// The least the encoder of Windows offers: 96 kbit/s, clear for speech.
const BYTES_A_SECOND: u32 = 12_000;
/// Samples written at once.
const PIECE: usize = RATE / 10;

unsafe fn sound_type(kind: &windows::core::GUID, bytes_a_second: u32) -> Result<IMFMediaType> {
    let made = MFCreateMediaType()?;
    made.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Audio)?;
    made.SetGUID(&MF_MT_SUBTYPE, kind)?;
    made.SetUINT32(&MF_MT_AUDIO_BITS_PER_SAMPLE, 16)?;
    made.SetUINT32(&MF_MT_AUDIO_SAMPLES_PER_SECOND, RATE as u32)?;
    made.SetUINT32(&MF_MT_AUDIO_NUM_CHANNELS, 1)?;
    made.SetUINT32(&MF_MT_AUDIO_AVG_BYTES_PER_SECOND, bytes_a_second)?;
    Ok(made)
}

/// `samples` begin with the first picture.
pub fn with_sound(mp4: &[u8], samples: &[i16]) -> std::result::Result<Vec<u8>, String> {
    unsafe { put_in(mp4, samples) }.map_err(plain)
}

unsafe fn put_in(mp4: &[u8], samples: &[i16]) -> Result<Vec<u8>> {
    let pictures = MF_SOURCE_READER_FIRST_VIDEO_STREAM.0 as u32;
    let source = memory_stream(Some(mp4))?;
    let reader = MFCreateSourceReaderFromByteStream(&MFCreateMFByteStreamOnStream(&source)?, None)?;
    let as_it_is = reader.GetNativeMediaType(pictures, 0)?;

    let stream = memory_stream(None)?;
    let how = attributes()?;
    how.SetGUID(&MF_TRANSCODE_CONTAINERTYPE, &MFTranscodeContainerType_MPEG4)?;
    how.SetUINT32(&MF_SINK_WRITER_DISABLE_THROTTLING, 1)?;
    let writer = MFCreateSinkWriterFromURL(PCWSTR::null(), &MFCreateMFByteStreamOnStream(&stream)?, &how)?;
    let video = writer.AddStream(&as_it_is)?;
    writer.SetInputMediaType(video, &as_it_is, None)?;
    let sound = writer.AddStream(&sound_type(&MFAudioFormat_AAC, BYTES_A_SECOND)?)?;
    let raw = sound_type(&MFAudioFormat_PCM, RATE as u32 * 2)?;
    raw.SetUINT32(&MF_MT_AUDIO_BLOCK_ALIGNMENT, 2)?;
    writer.SetInputMediaType(sound, &raw, None)?;
    writer.BeginWriting()?;

    let mut written = 0;
    // Both in the order of time, so that a player finds them near each other.
    let mut sound_until = |time: i64| -> Result<()> {
        while written < samples.len() && ticks(written) <= time {
            let end = (written + PIECE).min(samples.len());
            writer.WriteSample(sound, &piece(&samples[written..end], written)?)?;
            written = end;
        }
        Ok(())
    };
    loop {
        let (mut flags, mut time, mut sample) = (0, 0, None);
        reader.ReadSample(pictures, 0, None, Some(&mut flags), Some(&mut time), Some(&mut sample))?;
        if let Some(sample) = sample {
            sound_until(time)?;
            writer.WriteSample(video, &sample)?;
        }
        if flags & MF_SOURCE_READERF_ENDOFSTREAM.0 as u32 != 0 {
            break;
        }
        if flags & MF_SOURCE_READERF_ERROR.0 as u32 != 0 {
            return Err(Error::empty());
        }
    }
    sound_until(i64::MAX)?;
    writer.Finalize()?;
    read_all(&stream)
}

fn ticks(samples: usize) -> i64 {
    (samples as f64 / RATE as f64 * TICKS).round() as i64
}

unsafe fn piece(samples: &[i16], first: usize) -> Result<IMFSample> {
    let bytes = samples.len() * 2;
    let buffer = MFCreateMemoryBuffer(bytes as u32)?;
    let mut to = std::ptr::null_mut();
    buffer.Lock(&mut to, None, None)?;
    std::ptr::copy_nonoverlapping(samples.as_ptr().cast::<u8>(), to, bytes);
    buffer.Unlock()?;
    buffer.SetCurrentLength(bytes as u32)?;
    let sample = MFCreateSample()?;
    sample.AddBuffer(&buffer)?;
    sample.SetSampleTime(ticks(first))?;
    sample.SetSampleDuration(ticks(first + samples.len()) - ticks(first))?;
    Ok(sample)
}

/// The sound of an MP4 again, each sample at its time; `None` without a sound track.
#[cfg(test)]
pub fn sound_of(mp4: &[u8]) -> Option<Vec<i16>> {
    unsafe {
        let first = MF_SOURCE_READER_FIRST_AUDIO_STREAM.0 as u32;
        let stream = memory_stream(Some(mp4)).unwrap();
        let reader = MFCreateSourceReaderFromByteStream(&MFCreateMFByteStreamOnStream(&stream).unwrap(), None).unwrap();
        reader.GetNativeMediaType(first, 0).ok()?;
        let wanted = MFCreateMediaType().unwrap();
        wanted.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Audio).unwrap();
        wanted.SetGUID(&MF_MT_SUBTYPE, &MFAudioFormat_PCM).unwrap();
        reader.SetCurrentMediaType(first, None, &wanted).unwrap();
        let now = reader.GetCurrentMediaType(first).unwrap();
        let about = [&MF_MT_AUDIO_SAMPLES_PER_SECOND, &MF_MT_AUDIO_NUM_CHANNELS, &MF_MT_AUDIO_BITS_PER_SAMPLE].map(|key| now.GetUINT32(key).unwrap());
        assert_eq!(about, [RATE as u32, 1, 16]);
        let mut samples: Vec<i16> = Vec::new();
        loop {
            let (mut flags, mut time, mut sample) = (0, 0, None);
            reader.ReadSample(first, 0, None, Some(&mut flags), Some(&mut time), Some(&mut sample)).unwrap();
            if let Some(sample) = sample {
                let buffer = sample.ConvertToContiguousBuffer().unwrap();
                let (mut from, mut length) = (std::ptr::null_mut(), 0);
                buffer.Lock(&mut from, None, Some(&mut length)).unwrap();
                let at = (time.max(0) as f64 / TICKS * RATE as f64).round() as usize;
                samples.resize(at, 0);
                samples.extend(std::slice::from_raw_parts(from.cast::<i16>(), length as usize / 2));
                buffer.Unlock().unwrap();
            }
            if flags & MF_SOURCE_READERF_ENDOFSTREAM.0 as u32 != 0 {
                return Some(samples);
            }
        }
    }
}
