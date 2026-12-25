//! The default microphone of Windows (WASAPI, shared with other programs), on a thread of its own: opening one can take
//! a second, and the pictures must not wait for it. It is open only as long as the value lives.
use super::sound::RATE;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, Receiver, RecvTimeoutError, Sender};
use std::sync::Arc;
use std::time::Duration;
use windows::Win32::Foundation::E_ACCESSDENIED;
use windows::Win32::Media::Audio::*;
use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED};
use windows::Win32::System::Performance::{QueryPerformanceCounter, QueryPerformanceFrequency};

/// Seconds on the clock Windows also gives the samples their times with.
pub fn clock() -> f64 {
    let (mut now, mut a_second) = (0, 0);
    unsafe {
        let _ = QueryPerformanceCounter(&mut now);
        let _ = QueryPerformanceFrequency(&mut a_second);
    }
    now as f64 / a_second.max(1) as f64
}

/// Why there is no sound.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Reason {
    NotThere,
    Blocked,
    Unplugged,
    Failed,
}

impl Reason {
    /// For the user, after the recording.
    pub fn sentence(self) -> &'static str {
        match self {
            Self::NotThere => "No microphone was found, so the recording has no sound.",
            Self::Blocked => "Windows does not let this App use the microphone, so the recording has no sound. You can allow it in Windows Settings, Privacy & security, Microphone.",
            Self::Unplugged => "The microphone was disconnected while recording. The sound ends there.",
            Self::Failed => "The microphone could not be used, so the recording has no sound.",
        }
    }
    /// For the button in the bar.
    pub fn tip(self) -> &'static str {
        match self {
            Self::NotThere => "No microphone found",
            Self::Blocked => "Windows blocks the microphone",
            Self::Unplugged => "Microphone disconnected",
            Self::Failed => "The microphone does not work",
        }
    }
}

pub enum News {
    /// `at`: when the first sample was heard, on `clock`.
    Heard { at: f64, samples: Vec<i16> },
    /// The microphone is closed and nothing more comes.
    Gone(Reason),
}

/// An open microphone. Dropping it closes the device.
pub trait Listen {
    fn news(&mut self) -> Vec<News>;
    /// Closes the device and gives what was heard until now.
    fn end(&mut self) -> Vec<News>;
}

pub type Open<'a> = dyn Fn() -> Box<dyn Listen> + 'a;

pub struct Microphone {
    news: Receiver<News>,
    end: Arc<AtomicBool>,
}

impl Microphone {
    pub fn open() -> Self {
        let (send, news) = channel();
        let end = Arc::new(AtomicBool::new(false));
        let asked = end.clone();
        let tell = send.clone();
        let thread = std::thread::Builder::new().name("microphone".into()).spawn(move || {
            let result = unsafe {
                let session = CoInitializeEx(None, COINIT_MULTITHREADED).is_ok();
                let result = listen(&send, &asked);
                if session {
                    CoUninitialize();
                }
                result
            };
            if let Err(reason) = result {
                let _ = send.send(News::Gone(reason));
            }
        });
        if thread.is_err() {
            let _ = tell.send(News::Gone(Reason::Failed));
        }
        Self { news, end }
    }
}

impl Listen for Microphone {
    fn news(&mut self) -> Vec<News> {
        self.news.try_iter().collect()
    }

    fn end(&mut self) -> Vec<News> {
        self.end.store(true, Ordering::SeqCst);
        let mut rest = Vec::new();
        // The thread answers within a few milliseconds. One that Windows still holds in opening closes it as soon as
        // that returns; nobody has to wait for it.
        loop {
            match self.news.recv_timeout(Duration::from_millis(500)) {
                Ok(news) => rest.push(news),
                Err(RecvTimeoutError::Disconnected | RecvTimeoutError::Timeout) => return rest,
            }
        }
    }
}

impl Drop for Microphone {
    /// Only asks: the thread closes the device by itself, and `end` was already waited for.
    fn drop(&mut self) {
        self.end.store(true, Ordering::SeqCst);
    }
}

fn reason(error: windows::core::Error, or: Reason) -> Reason {
    if error.code() == E_ACCESSDENIED { Reason::Blocked } else { or }
}

unsafe fn listen(tell: &Sender<News>, end: &AtomicBool) -> Result<(), Reason> {
    let failed = |error| reason(error, Reason::Failed);
    let devices: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).map_err(failed)?;
    let device = devices.GetDefaultAudioEndpoint(eCapture, eConsole).map_err(|error| reason(error, Reason::NotThere))?;
    let client: IAudioClient = device.Activate(CLSCTX_ALL, None).map_err(failed)?;
    // Windows turns the format of the device into ours.
    let format = WAVEFORMATEX {
        wFormatTag: WAVE_FORMAT_PCM as u16,
        nChannels: 1,
        nSamplesPerSec: RATE as u32,
        nAvgBytesPerSec: RATE as u32 * 2,
        nBlockAlign: 2,
        wBitsPerSample: 16,
        cbSize: 0,
    };
    let convert = AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY;
    // Windows keeps up to a second, should this thread have to wait.
    client.Initialize(AUDCLNT_SHAREMODE_SHARED, convert, 10_000_000, 0, &format, None).map_err(failed)?;
    let sound: IAudioCaptureClient = client.GetService().map_err(failed)?;
    if end.load(Ordering::SeqCst) {
        return Ok(());
    }
    client.Start().map_err(failed)?;
    let result = loop {
        // First whether to end, then once more what is there: the last words before the button belong to the clip.
        let last = end.load(Ordering::SeqCst);
        if read(&sound, tell).is_err() {
            break Err(Reason::Unplugged);
        }
        if last {
            break Ok(());
        }
        std::thread::sleep(Duration::from_millis(15));
    };
    let _ = client.Stop();
    result
}

unsafe fn read(sound: &IAudioCaptureClient, tell: &Sender<News>) -> windows::core::Result<()> {
    while sound.GetNextPacketSize()? > 0 {
        let (mut from, mut count, mut flags, mut ticks) = (std::ptr::null_mut(), 0, 0, 0);
        sound.GetBuffer(&mut from, &mut count, &mut flags, None, Some(&mut ticks))?;
        let quiet = flags & AUDCLNT_BUFFERFLAGS_SILENT.0 as u32 != 0 || from.is_null();
        let samples = if quiet { vec![0; count as usize] } else { std::slice::from_raw_parts(from.cast::<i16>(), count as usize).to_vec() };
        sound.ReleaseBuffer(count)?;
        let (now, told) = (clock(), ticks as f64 / 10_000_000.0);
        // A driver that gives no usable time: what is here now was heard just before.
        let usable = flags & AUDCLNT_BUFFERFLAGS_TIMESTAMP_ERROR.0 as u32 == 0 && (0.0..2.0).contains(&(now - told));
        let at = if usable { told } else { now - count as f64 / RATE as f64 };
        let _ = tell.send(News::Heard { at, samples });
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Instant;

    #[test]
    fn one_that_windows_holds_is_waited_for_once() {
        // A thread that does not answer: it still has the sender.
        let (_held, news) = channel();
        let end = Arc::new(AtomicBool::new(false));
        let mut open = Microphone { news, end: end.clone() };
        let start = Instant::now();
        assert!(open.end().is_empty());
        let once = start.elapsed();
        drop(open);
        assert!(start.elapsed() - once < Duration::from_millis(100), "again {:?} after {once:?}", start.elapsed() - once);
        // Never asked for its last sounds, after Cancel: it is told to close, and nobody waits.
        end.store(false, Ordering::SeqCst);
        let start = Instant::now();
        drop(Microphone { news: channel().1, end: end.clone() });
        assert!(end.load(Ordering::SeqCst) && start.elapsed() < Duration::from_millis(100));
    }
}
