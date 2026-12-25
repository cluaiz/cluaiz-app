//! PNG and JPEG through the encoders Windows has, so the App needs no picture library.
use windows::core::{Result, GUID};
use windows::Win32::Graphics::Imaging::*;
use windows::Win32::System::Com::StructuredStorage::{IPropertyBag2, PROPBAG2};
use windows::Win32::System::Com::{CoCreateInstance, IStream, CLSCTX_INPROC_SERVER, STATFLAG_NONAME, STATSTG, STREAM_SEEK_SET};
use windows::Win32::UI::Shell::SHCreateMemStream;

pub fn png(bgr: &[u8], w: i32, h: i32) -> std::result::Result<Vec<u8>, String> {
    unsafe { encode(&GUID_ContainerFormatPng, bgr, w, h, None) }.map_err(|error| format!("The picture could not be made: {}", error.message()))
}

/// `quality` from 0 to 1.
pub fn jpeg(bgr: &[u8], w: i32, h: i32, quality: f32) -> std::result::Result<Vec<u8>, String> {
    unsafe { encode(&GUID_ContainerFormatJpeg, bgr, w, h, Some(quality)) }.map_err(|error| format!("The picture could not be made: {}", error.message()))
}

unsafe fn encode(kind: &GUID, bgr: &[u8], w: i32, h: i32, quality: Option<f32>) -> Result<Vec<u8>> {
    let factory: IWICImagingFactory = CoCreateInstance(&CLSID_WICImagingFactory, None, CLSCTX_INPROC_SERVER)?;
    let stream = memory_stream(None)?;
    let encoder = factory.CreateEncoder(kind, std::ptr::null())?;
    encoder.Initialize(&stream, WICBitmapEncoderNoCache)?;
    let (mut frame, mut options): (Option<IWICBitmapFrameEncode>, Option<IPropertyBag2>) = (None, None);
    encoder.CreateNewFrame(&mut frame, &mut options)?;
    let frame = frame.ok_or_else(windows::core::Error::empty)?;
    if let (Some(quality), Some(options)) = (quality, options.as_ref()) {
        let mut name: Vec<u16> = "ImageQuality\0".encode_utf16().collect();
        let option = PROPBAG2 { pstrName: windows::core::PWSTR(name.as_mut_ptr()), ..Default::default() };
        options.Write(1, &option, &quality.into())?;
    }
    frame.Initialize(options.as_ref())?;
    frame.SetSize(w as u32, h as u32)?;
    let mut format = GUID_WICPixelFormat24bppBGR;
    frame.SetPixelFormat(&mut format)?;
    frame.WritePixels(h as u32, (w * 3) as u32, bgr)?;
    frame.Commit()?;
    encoder.Commit()?;
    read_all(&stream)
}

/// In memory, filled with `bytes`; it grows when more is written.
pub unsafe fn memory_stream(bytes: Option<&[u8]>) -> Result<IStream> {
    SHCreateMemStream(bytes).ok_or_else(windows::core::Error::from_win32)
}

pub unsafe fn read_all(stream: &IStream) -> Result<Vec<u8>> {
    let mut about = STATSTG::default();
    stream.Stat(&mut about, STATFLAG_NONAME)?;
    stream.Seek(0, STREAM_SEEK_SET, None)?;
    let mut bytes = vec![0u8; about.cbSize as usize];
    let mut done = 0;
    while done < bytes.len() {
        let mut read = 0;
        stream.Read(bytes[done..].as_mut_ptr().cast(), (bytes.len() - done) as u32, Some(&mut read)).ok()?;
        if read == 0 {
            break;
        }
        done += read as usize;
    }
    bytes.truncate(done);
    Ok(bytes)
}
