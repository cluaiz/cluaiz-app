//! What the user sees while recording: a line round the area and a bar with the time, the
//! microphone, Stop and Cancel.
//! The line stands outside the area. Both windows are also left out of every picture of the screen by Windows.
use super::area::{px, Area};
use super::draw::{swapped, PAPER, QUIET, RED};
use super::icon::CROSS;
use super::row::{microphone, Face, Look, Mark, Mic, Press, Row};
use super::screen;
use super::strip::Strip;
use windows::core::w;
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::WindowsAndMessaging::*;

const NO_ROOM: &str = "There is no room for the Stop button outside this area. Select a smaller area.";

/// From here on the time stands on red.
const LAST: f64 = 5.0;
/// The line under the bar moves in so many steps.
const STEPS: f64 = 400.0;

/// What the bar shows; it is drawn again only when this changes.
#[derive(Clone, Copy, PartialEq)]
pub struct Shown {
    seconds: u32,
    limit: u32,
    step: u32,
    last: bool,
    mic: Mic,
}

impl Shown {
    pub fn new(now: f64, limit: f64, mic: Mic) -> Self {
        Self {
            seconds: now as u32,
            limit: limit.ceil() as u32,
            step: (now / limit * STEPS) as u32,
            // For a very short limit only the second half.
            last: limit - now <= LAST.min(limit / 2.0),
            mic,
        }
    }
}

/// The red dot, the time and its limit; the microphone, Stop, Cancel; a line that shows how much is over.
pub fn row(dpi: u32, shown: Shown) -> Row {
    let time = |seconds: u32| format!("{}:{:02}", seconds / 60, seconds % 60);
    let mut row = Row::new(dpi);
    row.dot();
    row.w += px(8, dpi);
    row.text(time(shown.seconds), "0:00", PAPER);
    row.w += px(4, dpi);
    row.text(format!("/ {}", time(shown.limit)), "/ 0:00", if shown.last { PAPER } else { QUIET });
    if shown.last {
        let (side, high) = (px(8, dpi), px(24, dpi));
        let left = px(super::row::SIDE, dpi) - side;
        for mark in &mut row.marks {
            if let Mark::Dot(place) = mark {
                *mark = Mark::Pale(*place);
            }
        }
        row.marks.insert(0, Mark::Alarm(Area::new(left, (row.h - high) / 2, row.w + side - left, high)));
    }
    row.marks.push(Mark::Progress(shown.step as f32 / STEPS as f32));
    row.gap();
    row.divider();
    row.gap();
    row.group(true, microphone(shown.mic));
    // The room of Stop begins a little beside the ground of the microphone.
    row.w += px(14, dpi);
    row.group(false, vec![
        (Press::Stop, Face::Square, Look::Plain, "Stop".into()),
        (Press::Cancel, Face::Icon(&CROSS), Look::Plain, "Cancel".into()),
    ]);
    row.end()
}

/// Where the bar stands: below the area, above, right or left of it, or, when there is no room, inside at the bottom.
/// The second value is false when it covers the area.
fn place(area: Area, monitor: Area, (w, h): (i32, i32), gap: i32) -> (Area, bool) {
    let x = (area.x + (area.w - w) / 2).clamp(monitor.x, (monitor.right() - w).max(monitor.x));
    let y = (area.y + (area.h - h) / 2).clamp(monitor.y, (monitor.bottom() - h).max(monitor.y));
    [(x, area.bottom() + gap), (x, area.y - gap - h), (area.right() + gap, y), (area.x - gap - w, y)]
        .into_iter()
        .map(|(x, y)| Area::new(x, y, w, h))
        .find(|bar| bar.clip(monitor) == Some(*bar) && bar.clip(area).is_none())
        .map(|bar| (bar, true))
        .unwrap_or((Area::new(x, area.bottom().min(monitor.bottom()) - gap - h, w, h), false))
}

pub struct Bar {
    strip: Strip,
    /// Only held, to close with the bar.
    _line: Line,
    shown: Shown,
}

/// Closes with the value.
struct Line(HWND);

impl Drop for Line {
    fn drop(&mut self) {
        let _ = unsafe { DestroyWindow(self.0) };
    }
}

impl Bar {
    pub fn open(area: Area, shown: Shown) -> Result<Self, String> {
        let (monitor, dpi) = screen::monitor_at((area.x + area.w / 2, area.y + area.h / 2));
        let mut strip = Strip::new(w!("CluaizCaptureBar"), w!("Recording"), dpi, None, move |dpi| row(dpi, shown))?;
        let (at, outside) = place(area, monitor, strip.size(), px(10, dpi));
        // Windows before 10 version 2004 cannot leave a window out.
        if !strip.leave_out_of_pictures() && !outside {
            return Err(NO_ROOM.into());
        }
        let line = unsafe { line_round(area, px(3, dpi)) }?;
        strip.appear((at.x, at.y));
        Ok(Self { strip, _line: line, shown })
    }

    /// Answers waiting clicks and paints; gives what the user pressed.
    pub fn listen(&mut self) -> Option<Press> {
        unsafe {
            let mut message = MSG::default();
            while PeekMessageW(&mut message, None, 0, 0, PM_REMOVE).as_bool() {
                DispatchMessageW(&message);
            }
        }
        self.strip.pressed()
    }

    pub fn show(&mut self, shown: Shown) {
        if self.shown != shown {
            self.shown = shown;
            self.strip.change(move |dpi| row(dpi, shown));
        }
    }
}

unsafe fn line_round(area: Area, thick: i32) -> Result<Line, String> {
    unsafe extern "system" fn procedure(window: HWND, message: u32, wide: WPARAM, long: LPARAM) -> LRESULT {
        DefWindowProcW(window, message, wide, long)
    }
    let instance = GetModuleHandleW(None).map_err(|error| error.message())?.into();
    let name = w!("CluaizCaptureLine");
    let class = WNDCLASSW { lpfnWndProc: Some(procedure), hInstance: instance, lpszClassName: name, hbrBackground: CreateSolidBrush(swapped(RED)), ..Default::default() };
    if RegisterClassW(&class) == 0 {
        let _ = DeleteObject(class.hbrBackground.into());
    }
    let at = area.grow(thick);
    let line = CreateWindowExW(
        WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, name, w!("Recording"), WS_POPUP,
        at.x, at.y, at.w, at.h, None, None, Some(instance), None,
    )
    .map(Line)
    .map_err(|error| error.message())?;
    let ring = CreateRectRgn(0, 0, at.w, at.h);
    let hole = CreateRectRgn(thick, thick, thick + area.w, thick + area.h);
    CombineRgn(Some(ring), Some(ring), Some(hole), RGN_DIFF);
    let _ = DeleteObject(hole.into());
    SetWindowRgn(line.0, Some(ring), true);
    let _ = SetWindowDisplayAffinity(line.0, WDA_EXCLUDEFROMCAPTURE);
    let _ = ShowWindow(line.0, SW_SHOWNOACTIVATE);
    let _ = UpdateWindow(line.0);
    Ok(line)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_bar_stands_outside_the_area_wherever_there_is_room() {
        let monitor = Area::new(-1920, 0, 1920, 1080);
        let size = (260, 40);
        for (area, expected) in [
            (Area::new(-1500, 200, 600, 400), Area::new(-1330, 610, 260, 40)),
            (Area::new(-1500, 600, 600, 480), Area::new(-1330, 550, 260, 40)),
            (Area::new(-1920, 0, 600, 1080), Area::new(-1310, 520, 260, 40)),
            (Area::new(-600, 0, 600, 1080), Area::new(-870, 520, 260, 40)),
            (Area::new(-1920, 100, 50, 50), Area::new(-1920, 160, 260, 40)),
        ] {
            assert_eq!(place(area, monitor, size, 10), (expected, true));
        }
        assert_eq!(place(monitor, monitor, size, 10), (Area::new(-1090, 1030, 260, 40), false));
    }
}
