//! H.264 in MP4 through Media Foundation, from memory to memory.
use super::picture::{memory_stream, read_all};
use windows::core::{w, Error, Result, PCWSTR};
use windows::Win32::Media::MediaFoundation::*;
use windows::Win32::System::Com::{CoCreateInstance, IStream, CLSCTX_INPROC_SERVER};
use windows::Win32::System::LibraryLoader::LoadLibraryW;

pub const TICKS: f64 = 10_000_000.0;
const MISSING: &str = "Recording needs the media features of Windows, which are not installed here. A screenshot works.";

/// Media Foundation, for as long as this lives. Some editions of Windows come without it, so its libraries are loaded
/// only now (see build.rs), not with the App.
pub struct Media;

impl Media {
    pub fn start() -> std::result::Result<Self, String> {
        unsafe {
            for library in [w!("mfplat.dll"), w!("mfreadwrite.dll")] {
                LoadLibraryW(library).map_err(|_| MISSING)?;
            }
            MFStartup(MF_VERSION, MFSTARTUP_LITE).map_err(|_| MISSING)?;
        }
        Ok(Self)
    }
    /// Also makes sure that the encoder is there.
    pub fn check() -> std::result::Result<(), String> {
        let _media = Self::start()?;
        let encoder: Result<IMFTransform> = unsafe { CoCreateInstance(&CLSID_MSH264EncoderMFT, None, CLSCTX_INPROC_SERVER) };
        encoder.map(|_| ()).map_err(|_| MISSING.into())
    }
}

impl Drop for Media {
    fn drop(&mut self) {
        let _ = unsafe { MFShutdown() };
    }
}

pub fn plain(error: Error) -> String {
    format!("The video could not be made: {}", error.message())
}

pub unsafe fn attributes() -> Result<IMFAttributes> {
    let mut made = None;
    MFCreateAttributes(&mut made, 4)?;
    made.ok_or_else(Error::empty)
}

unsafe fn video_type(kind: &windows::core::GUID, w: i32, h: i32, fps: u32) -> Result<IMFMediaType> {
    let made = MFCreateMediaType()?;
    let pair = |a: u32, b: u32| (a as u64) << 32 | b as u64;
    made.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Video)?;
    made.SetGUID(&MF_MT_SUBTYPE, kind)?;
    made.SetUINT64(&MF_MT_FRAME_SIZE, pair(w as u32, h as u32))?;
    made.SetUINT64(&MF_MT_FRAME_RATE, pair(fps, 1))?;
    made.SetUINT64(&MF_MT_PIXEL_ASPECT_RATIO, pair(1, 1))?;
    made.SetUINT32(&MF_MT_INTERLACE_MODE, MFVideoInterlace_Progressive.0 as u32)?;
    made.SetUINT32(&MF_MT_YUV_MATRIX, MFVideoTransferMatrix_BT601.0 as u32)?;
    made.SetUINT32(&MF_MT_VIDEO_NOMINAL_RANGE, MFNominalRange_16_235.0 as u32)?;
    Ok(made)
}

pub struct Encoder {
    writer: IMFSinkWriter,
    stream: IStream,
}

impl Encoder {
    /// `quality` from 1 to 100: a still or simple picture then takes few bytes, whatever the length.
    pub fn new(w: i32, h: i32, fps: u32, quality: u32) -> std::result::Result<Self, String> {
        unsafe { Self::open(w, h, fps, quality) }.map_err(plain)
    }

    unsafe fn open(w: i32, h: i32, fps: u32, quality: u32) -> Result<Self> {
        let stream = memory_stream(None)?;
        let how = attributes()?;
        how.SetGUID(&MF_TRANSCODE_CONTAINERTYPE, &MFTranscodeContainerType_MPEG4)?;
        how.SetUINT32(&MF_SINK_WRITER_DISABLE_THROTTLING, 1)?;
        let writer = MFCreateSinkWriterFromURL(PCWSTR::null(), &MFCreateMFByteStreamOnStream(&stream)?, &how)?;
        let out = video_type(&MFVideoFormat_H264, w, h, fps)?;
        out.SetUINT32(&MF_MT_MPEG2_PROFILE, eAVEncH264VProfile_High.0 as u32)?;
        out.SetUINT32(&MF_MT_AVG_BITRATE, 2_000_000)?;
        let index = writer.AddStream(&out)?;
        let settings = attributes()?;
        settings.SetUINT32(&CODECAPI_AVEncCommonRateControlMode, eAVEncCommonRateControlMode_Quality.0 as u32)?;
        settings.SetUINT32(&CODECAPI_AVEncCommonQuality, quality)?;
        settings.SetUINT32(&CODECAPI_AVEncMPVGOPSize, fps * 10)?;
        // Frames out of order would shift the times, because our frames differ in length.
        settings.SetUINT32(&CODECAPI_AVEncMPVDefaultBPictureCount, 0)?;
        let source = video_type(&MFVideoFormat_NV12, w, h, fps)?;
        source.SetUINT32(&MF_MT_DEFAULT_STRIDE, w as u32)?;
        writer.SetInputMediaType(index, &source, &settings)?;
        writer.BeginWriting()?;
        Ok(Self { writer, stream })
    }

    pub fn add(&mut self, nv12: &[u8], start: f64, length: f64) -> std::result::Result<(), String> {
        unsafe {
            (|| {
                let buffer = MFCreateMemoryBuffer(nv12.len() as u32)?;
                let mut to = std::ptr::null_mut();
                buffer.Lock(&mut to, None, None)?;
                std::ptr::copy_nonoverlapping(nv12.as_ptr(), to, nv12.len());
                buffer.Unlock()?;
                buffer.SetCurrentLength(nv12.len() as u32)?;
                let sample = MFCreateSample()?;
                sample.AddBuffer(&buffer)?;
                let begin = (start * TICKS).round() as i64;
                sample.SetSampleTime(begin)?;
                sample.SetSampleDuration(((start + length) * TICKS).round() as i64 - begin)?;
                self.writer.WriteSample(0, &sample)
            })()
        }
        .map_err(plain)
    }

    pub fn finish(self) -> std::result::Result<Vec<u8>, String> {
        unsafe {
            self.writer.Finalize().map_err(plain)?;
            read_all(&self.stream).map_err(plain)
        }
    }
}

pub struct Frame<'a> {
    pub time: f64,
    pub nv12: &'a [u8],
    /// Bytes per row and number of rows in memory; more than the picture has.
    pub line: usize,
    pub lines: usize,
}

/// Gives every frame of a clip to `each`, until that answers `false`.
pub fn decode(mp4: &[u8], mut each: impl FnMut(Frame) -> std::result::Result<bool, String>) -> std::result::Result<(), String> {
    unsafe {
        let first = MF_SOURCE_READER_FIRST_VIDEO_STREAM.0 as u32;
        let reader = (|| {
            let stream = memory_stream(Some(mp4))?;
            let reader = MFCreateSourceReaderFromByteStream(&MFCreateMFByteStreamOnStream(&stream)?, None)?;
            let wanted = MFCreateMediaType()?;
            wanted.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Video)?;
            wanted.SetGUID(&MF_MT_SUBTYPE, &MFVideoFormat_NV12)?;
            reader.SetCurrentMediaType(first, None, &wanted)?;
            Ok(reader)
        })()
        .map_err(plain)?;
        loop {
            let (mut flags, mut time, mut sample) = (0, 0, None);
            reader.ReadSample(first, 0, None, Some(&mut flags), Some(&mut time), Some(&mut sample)).map_err(plain)?;
            if let Some(sample) = sample {
                // Read after every frame: the decoder corrects its first answer when it has seen the stream.
                let size = reader.GetCurrentMediaType(first).and_then(|now| now.GetUINT64(&MF_MT_FRAME_SIZE)).map_err(plain)?;
                let buffer = sample.ConvertToContiguousBuffer().map_err(plain)?;
                let (mut from, mut length) = (std::ptr::null_mut(), 0);
                buffer.Lock(&mut from, None, Some(&mut length)).map_err(plain)?;
                let (line, lines) = ((size >> 32) as usize, (size & 0xffff_ffff) as usize);
                let nv12 = std::slice::from_raw_parts(from, length as usize);
                let go_on = if nv12.len() >= line * lines * 3 / 2 {
                    each(Frame { time: time as f64 / TICKS, nv12, line, lines })
                } else {
                    Err("The video could not be read.".into())
                };
                let _ = buffer.Unlock();
                if !go_on? {
                    return Ok(());
                }
            }
            if flags & MF_SOURCE_READERF_ENDOFSTREAM.0 as u32 != 0 {
                return Ok(());
            }
        }
    }
}
