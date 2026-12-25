# Screen capture for chat attachments

A picture or a short clip, with sound, of an area, a window or a whole monitor; a picture also of a free form. The bytes
go to the page that asked and are never written to disk.

## Commands (contract with the web part)

Only the App's `main` webview may call these. One capture runs at a time.

| Command | Arguments | Answer |
|---|---|---|
| `capture_support` | none | JSON `{ screenshot, record, formats, reason }` |
| `capture_choose` | `{ options: { record, seconds?, microphone } }` | `{ take, mode, microphone }`, or `null` when the bar was closed |
| `capture_screenshot` | `{ mode }` | packet (below) |
| `capture_record` | `{ mode, options: { max_seconds, microphone, fps?, max_side? } }` | JSON `{ cancelled: true }` or the clip (below) |
| `capture_stop` | `{ cancel }` | nothing. Ends a running recording: `cancel: false` keeps it, `true` throws it away. Closes the bar and an open selection. No error when nothing runs |
| `capture_take` | `{ options: { id, as, count?, max_bytes? } }` | packet. May be called several times for one clip |
| `capture_drop` | `{ id }` | nothing. Frees the clip. No error when it is already gone |

`capture_support`: `formats` is a subset of `["mp4", "gif", "frames", "sound"]`. `reason` is a sentence to show when
something is not possible here, else `null`. macOS and Linux answer `false`, `false`, `[]` and a reason; the other
commands then fail with the same sentence.

`capture_choose`:

- `record: false` leaves the video button out. `seconds` is the longest recording the chosen model takes; the video button
  says it. `microphone` is the state the bar opens with.
- `take` is `"screenshot"` or `"record"`; `mode` is `"area"`, `"window"`, `"screen"` or `"free"`; `microphone` says whether
  a video gets sound. `"free"` never comes with `"record"`.

`mode` is what the user then does on the screen. `"screen"` asks nothing more: it takes the monitor on which the bar was
pressed. `capture_record` refuses `"free"` with a sentence.

`capture_record`:

- `max_seconds` 1 to 120, `fps` 1 to 15 (default 10), `max_side` 160 to 1920 pixels (default 1280). Values outside
  are moved to the nearest limit.
- `microphone: true` opens the default microphone when the recording begins. The user can switch it while recording.
- The clip: `{ cancelled: false, id, seconds, width, height, ended, sound, notice, sizes: { mp4 } }`. `ended` is `"stop"`
  or `"max"`. `sound` is true when something was heard. `notice` is a sentence for the user when sound they wanted is
  missing, else `null`: no microphone, blocked by Windows, unplugged. The clip itself is never lost for that. `sizes.mp4` is exact. A GIF has no size before it is made; ask with `max_bytes`.
- The promise answers when the recording has ended, so it can take `max_seconds` plus the time of the selection.

`capture_take`:

- `as: "mp4"` is H.264, with AAC sound when `sound` is true and without a sound track otherwise. `as: "sound"` is the
  sound alone as WAV, 16 kHz, one channel, 16 bits; without sound it is an error. `as: "gif"` is an animated GIF that repeats, `as: "frames"` is up to `count`
  (1 to 32, default 8) JPEG pictures, evenly spaced. A picture that shows the same as the one before is left out, so
  a still screen gives one.
- `max_bytes` is the limit for the whole answer. Quality, then size, then frame rate are lowered until it fits. If the
  smallest version is still larger, the command fails with a sentence and the clip stays.

### Packet

`capture_screenshot` and `capture_take` answer with one `ArrayBuffer`: four bytes (unsigned, little endian) with the
length of a JSON header, the header, then the bytes.

```ts
function openPacket(buffer: ArrayBuffer) {
  const size = new DataView(buffer).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)));
  return { header, bytes: new Uint8Array(buffer, 4 + size) };
}
```

| Answer | Header |
|---|---|
| cancelled screenshot | `{ cancelled: true }`, no bytes |
| screenshot | `{ cancelled: false, mime: "image/png", width, height }` |
| `mp4`, `gif` | `{ mime, width, height, seconds }` |
| `sound` | `{ mime: "audio/wav", seconds, spoken: [{ start, end }] }`; `spoken` are the parts, in seconds, that stand out from the noise of the room, none longer than 10 s |
| `frames` | `{ mime: "image/jpeg", width, height, frames: [{ time, offset, length }] }`; `offset` counts from the first byte after the header, `time` is in seconds |

### Events

`capture-recording`, sent to `main` only: `{ phase, seconds, max_seconds }`.

- `start`: the area is chosen and recording begins. `seconds` is 0.
- `second`: once per full second.
- `end`: recording is over, also after a cancel or an error. Always follows a `start`.

`capture-microphone`, sent to `main` only: `{ on }`, at the moment the user switches the microphone, in the bar or while
recording. The page keeps the last one, however the capture ends.

### Errors

Errors are plain sentences for the user. The one to test for starts with `A capture is already running`.

A clip that nobody takes or drops is freed by the next capture, by a reload of the page and after 10 minutes.

## What the user sees

1. `capture_choose` opens one row of icons at the top of the monitor under the pointer: a grip, camera and video, Area,
   Window, Full screen, Free form, and a cross. Camera and video only switch; Area, Window, Full screen and Free form
   begin at once. With video chosen the row also has the microphone, and Free form is dimmed, because a video is always a
   rectangle. Resting on an icon shows its name. The bar stays above every program, takes no focus and is moved by its
   grip or any place between the icons. Nothing is frozen yet, and no microphone is open.
2. Then all monitors freeze and the picture is dimmed (not for Full screen), with one short line on what to do.
   - Area: drag; the size in pixels stands beside it. A click takes nothing.
   - Window: the window under the pointer is marked, a click takes it.
   - Free form: draw round something; letting go closes the line. The picture is the smallest rectangle round the form,
     white outside it. A form that is too small takes nothing.
   - Enter takes the whole monitor in every mode. By keyboard: arrows move the pointer (with Ctrl by one pixel), Space
     begins an area and Space or Enter ends it, or takes the marked window.
3. Escape, a right click, a page reload, a change of monitors and two minutes without input all cancel. That is never an
   error.
4. A recording has a red line round the area and a bar with the time and its limit, the microphone with a small level,
   Stop and Cancel, and a thin line that fills. In the last five seconds the time stands on red; then the recording stops
   by itself and is kept. Switching the microphone off closes it: the clip is silent from there and goes on in time. The
   program the user came from has the keyboard again.
5. When something was captured, the App comes to the front with it. An App that was closed to the tray
   meanwhile is shown again, also when the capture failed, so that the error is seen. After a cancel everything stays
   as it is.

## Files

| File | Holds |
|---|---|
| `mod.rs` | commands, one capture at a time, who may call, the kept clip |
| `area.rs` | rectangles and scaling, no Windows calls |
| `row.rs` | what stands in a bar, where, and how it is drawn; the tooltip |
| `strip.rs` | the window round a row: hover, press, tooltip, moving, scaling |
| `pick.rs`, `bar.rs` | the bar that asks; the bar and the line while recording |
| `icon.rs`, `draw.rs` | icons as distances to their lines; shapes and text |
| `screen.rs` | copy of the screen, monitors, windows, bringing the App to the front |
| `overlay.rs`, `hint.rs`, `lasso.rs` | the selection; its line of help; the free form |
| `recorder.rs` | the recording loop, with the microphone going on and off |
| `microphone.rs`, `sound.rs`, `mux.rs` | the microphone (WASAPI); the sound in time with the pictures, and where somebody speaks; sound into the MP4 |
| `film.rs`, `image.rs` | change detection, scaling, colours |
| `video.rs`, `picture.rs`, `animation.rs` | MP4; PNG and JPEG; GIF |
| `output.rs` | what `capture_take` answers, and the steps down to `max_bytes` |
| `look.rs`, `live.rs`, `clips.rs` | tests of the drawn bars; on a desktop; of finished clips |

## Decisions

- **All monitors, not the one under the pointer.** The pointer is on the App when the user clicks, and what they want
  to show is often on the other monitor.
- **Real pixels.** The capture thread is per-monitor DPI aware, so Windows gives one grid of real pixels for all
  monitors, negative left of or above the main one. The picture needs no scaling factor. Only our own text and
  buttons are scaled.
- **The App stays where it is.** It used to hide during a capture, so a question about the App itself needed an extra
  key, and the user could not first go to what they wanted to show. Now they arrange the screen while the bar waits.
- **The bar is a command of its own**, not a part of the two captures. The page asks for the longest recording only after
  the choice, so a model or chat changed meanwhile counts.
- **The bar moves itself** instead of telling Windows that it is held by a title. Windows would activate it for the move,
  and the program behind would lose the keyboard. It takes the scaling of another monitor when it is let go; before, a new
  size at the edge between two monitors could throw it back and forth.
- **Icons are drawn, not stored as pictures.** They are the shapes of lucide, the App's icon set, as the distance of every
  pixel to the nearest line. Upright and level lines are first moved onto whole pixels, so an icon is sharp at 100, 125,
  150 and 200 % and keeps its symmetry.
- **Spacing is measured from ink to ink, not from button to button.** Icons fill their square differently, so equal boxes
  look uneven. A test finds everything in the drawn bar and compares the room at both ends and between the groups.
- **Text is written four times larger and averaged.** GDI pushes small letters onto whole pixels, which looks rough beside
  the rest of Windows 11.
- **A change of the bar's length keeps its left end**, so the button just pressed stays under the pointer.
- **The free form is drawn as it grows.** A new point only changes the triangle between it, the last and the first point;
  redrawing the whole form would cost more with every point.
- **The microphone has its own thread, and is closed when it is off.** Opening one can take a second. Closed, not muted:
  then Windows shows that nobody listens. The end of a recording waits for a microphone that Windows holds once, for half a
  second, and then goes on without it.
- **A change of monitors moves the recording bar, it does not end the recording.** The bar goes to the nearest monitor that is
  still there and takes its scaling, because Stop and Cancel stand only on the bar.
- **Every packet of sound carries its time** on the clock the pictures use. A gap becomes silence, so a microphone that
  starts late, goes off or is unplugged never shifts the rest. Sound after the longest recording is ignored: a packet whose
  time is far ahead, as after the computer slept, would otherwise be filled up with gigabytes of silence.
- **Sound is put in after the recording.** Only then it is known whether anything was heard; a clip without sound has no
  empty sound track. The pictures are copied, not encoded again. If this fails, the clip without sound is kept.
- **Silence, an even noise and single clicks count as no sound.** Speech recognition makes up words out of them. What
  stands 9 dB above the noise of the room for a tenth of a second counts.
- **A click takes a window.** Its place is asked from Windows (DWM) without the invisible border and shadow.
- **The selection is a plain window, not a webview.** It opens without loading a page, and no page ever holds the
  picture of the whole screen.
- **GDI copies the screen, not Windows.Graphics.Capture.** That one draws its own border on Windows 10 and needs one
  session per monitor. GDI does one copy for any area, at 10 a second.
- **Bar and line stay out of the clip twice.** They stand outside the area, and Windows leaves them out of copies of
  the screen (`WDA_EXCLUDEFROMCAPTURE`). When the area leaves no room for the bar, it stands inside and only the second
  holds. Windows before 10 version 2004 cannot do that; there the user is asked to select a smaller area.
- **The software encoder of Windows, not the one of the graphics card.** Measured cost is about a tenth of one core.
  Card encoders have different smallest sizes and treat the quality setting differently.
- **Constant quality, not constant bit rate.** A still screen then costs almost nothing. A picture equal to the last
  one is not encoded; it is repeated once a second so that players can seek.
- **No reordered frames (B-frames).** Frames differ in length here, and reordering shifted all times by one frame.
- **BT.601 colours.** The encoder writes no colour label, and ffmpeg reads unlabelled video this way. With BT.709 a red
  of 220, 30, 30 was read as 201, 8, 30; now it is 219, 29, 30. A browser may show a clip of 720 rows or more slightly
  different.
- **GIF and pictures are made from the MP4 when asked.** Only the small MP4 stays in memory.
- **MP4 is the better default.** See the numbers: a GIF of scrolling text is more than ten times larger.
- **Media libraries load on first use** (`build.rs`, `/DELAYLOAD`). Windows N has none, and the App must start there.
  `capture_support` then answers `record: false` with a reason.
- **Nothing on disk.** Every encoder writes to a stream in memory. No temporary file is used.
- **Dependencies.** `gif` 0.13 with `weezl` 0.1 (both MIT or Apache-2.0). `windows` 0.61 was already compiled for
  Tauri; more of its parts are switched on (`Win32_Media_Audio` and `Win32_System_Performance` for the microphone and its
  clock).

## Who may call

`commands.rs` puts the commands into the permission list of the `main` webview only, and each command checks the
caller again. A test resolves the App's real permission list: extension webviews and remote pages are refused.

## Measured

Windows Server 2022, AMD EPYC (c2d-standard-8), release build, 1280 x 720 at 10 frames a second, drawn pictures
instead of a screen. Processor share is of one core, for comparing, scaling, converting and encoding; the copy of the
screen itself is not in it. GIFs are 800 x 450 without a limit.

| Picture | Seconds | MP4 | Processor | GIF | GIF made in |
|---|---|---|---|---|---|
| Still page, blinking cursor | 5 | 315 kB | 0.9 % | 112 kB | 0.4 s |
| | 10 | 315 kB | 1.7 % | 112 kB | 0.6 s |
| | 30 | 318 kB | 1.1 % | 114 kB | 1.7 s |
| Scrolling small text | 5 | 640 kB | 8.8 % | 6.5 MB | 1.7 s |
| | 10 | 969 kB | 10.2 % | 13.1 MB | 3.4 s |
| | 30 | 2.9 MB | 9.2 % | 39.3 MB | 10.0 s |
| Every pixel moving | 5 | 826 kB | 10.0 % | 3.7 MB | 1.7 s |
| | 10 | 1.6 MB | 11.2 % | 7.5 MB | 3.4 s |
| | 30 | 4.9 MB | 10.8 % | 22.6 MB | 10.0 s |

One movement of the pointer during a selection on 3840 x 2160, release build on the same computer, drawn into memory:

| | Average | 95 % are below | Longest |
|---|---|---|---|
| Area | 1.9 ms | 3.2 ms | 3.9 ms |
| Free form | 1.1 ms | 2.0 ms | 2.4 ms |
| Window, when another one is under the pointer | 13.4 ms | 18.0 ms | 18.5 ms |

The selection is ready to draw after 57 to 74 ms, and the end of a free form takes 6 ms.

Sound, with a test source of tones instead of a microphone: in a clip of 60 s every tone, from 2.0 s to 59.0 s, stands
0.1 ms from its picture after decoding the MP4 again. The sound track adds 70 kB to that clip, and putting it in takes
128 ms (debug build).

## Tests

```
cargo test --lib capture                                              any system
cargo test --lib capture::clips -- --ignored --test-threads=1         Windows with media features
cargo test --lib capture::look -- --ignored --test-threads=1          Windows: pictures of every state
cargo test --lib capture::live -- --ignored --test-threads=1          a desktop nobody uses: it moves the pointer
```

`CAPTURE_TEST_OUT=<folder>` keeps the results of the last three. The two measurements need `--release`.

| Proven | Where |
|---|---|
| Maths, one at a time, permission list, GIF frames and times, the clock of the sound, stretches with speech, what each bar shows | Windows, 53 tests |
| The room between the groups and at both ends differs by at most 1 pixel at 100, 125, 150 and 200 %, measured in the drawn picture | Windows |
| MP4, GIF and JPEG out of drawn pictures: colours, times, limits; the sound in the MP4 and alone: length, level, place; sizes, lengths and frame counts read again with ffprobe and Pillow | Windows Server 2022 |
| The bar: above another program in the order of the windows, leaves it the keyboard also while it is moved, every button with camera and with video, microphone, tooltip, a scaling of 200 % sent to it | the Windows program under Wine 9 on a virtual display: one monitor at 100 % and 150 %, two monitors with negative coordinates |
| The selection: PNG pixel by pixel, free form white outside, full screen, a click is no area, the keyboard alone, every way to cancel in every mode | the same |
| The recording: bar and line not in the frames, Stop, Cancel, longest time, pointer, microphone off and on with a test source, no microphone, the bar back on a monitor when its own is gone (the message of Windows is sent, no monitor is removed), nothing left on the screen | the same |

A window that stays after a failed test breaks the next one, so the live tests end their bar before they report.

## First check on a real desktop

1. Open the bar, go to another program, press Area and drag: the picture in the chat shows exactly that area. Press
   Window and click one: the picture is that window without its shadow.
2. Press Free form and draw round something: outside the line the picture is white.
3. Press Full screen with the bar on the second monitor: the picture is that monitor.
4. Press Escape during the selection, then close the bar with its cross: nothing is attached.
5. Open a menu in another program that stays open, then capture: the menu is in the picture.
6. Set Windows scaling to 125 or 150 %: bar and small text in a capture are sharp. Move the bar to a monitor with
   another scaling.
7. Record ten seconds while speaking, switch the microphone off for some of them, and press Stop. Then record until it
   stops by itself: no bar and no red line in the clip, and the voice fits the pictures.
8. Unplug the microphone during a recording: the pictures go on, and one sentence says it.
9. Record a whole monitor (Enter): the bar stands inside the area and must still not be in the clip.

## Pending

| Open | Why |
|---|---|
| The rounded corners, line and shadow that Windows 11 draws round the bar | Wine and Windows Server 2022 have none |
| Any run on a real Windows desktop, including recording and encoding in one run | the build machine has no desktop session; Wine has no H.264 encoder |
| A real microphone: its delay, blocked by Windows, unplugged | the build machine has none; the tests feed the recorder themselves |
| Seeing the bar above a program that is opened later | without a window manager the virtual display draws the newer window on top, whatever the order says |
| A monitor that is really unplugged, and a computer that really sleeps, during a recording | the virtual display and the tests only imitate both |
| Two monitors with different scaling | Wine has one scaling for all monitors |
| Leaving the bar out when it stands inside the area | Wine does not do it |
| Processor share of the screen copy | needs a real desktop |
| Stop by keyboard while recording | the keyboard belongs to the program being recorded; a global key could collide with it |
| macOS and Linux | the commands answer that capture is not supported |
