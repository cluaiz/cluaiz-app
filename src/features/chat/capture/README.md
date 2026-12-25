# Screenshot and screen recording for a chat message

"Capture screen" in the + menu of the message box. It opens a small bar on the screen that asks for a picture or a video,
and of what: an area, a window, the full screen or, for a picture, a free form. The bar stays while the user goes to another
chat, window or program. The picture or the short clip, with sound when the microphone is on, is attached to the message being written. The screen part is native
(`app/src-tauri/src/features/capture/`, its README is the contract); this folder asks for it, attaches the result and
chooses the form that goes to the model.

## Files

| File | What it does |
|---|---|
| `clipPlan.ts` | Pure rules: longest recording, number of pictures, MP4 or pictures. The Engine's video limits stand here only (`ENGINE_VIDEO`) |
| `clipSound.ts` | The words of a recording with their times, through speech-to-text |
| `nativeCapture.ts` | The native commands and their packet format |
| `clipParts.ts` | Turns the attachments of a message into request parts, recordings included |
| `useCapture.ts` | The menu row, what happens on a click, and which chat gets the result |
| `clipSetting.ts`, `ClipLengthSetting.tsx` | "Longest recording" in Settings > General: as long as the model allows (default), or at most 10, 15, 30 or 60 seconds. Also how the microphone was left |

The card is the SDK's `AttachmentCard`; `seconds` on an attachment makes it play (`RecordingPreview`), only while it can
be seen, without sound, and not with Reduce motion. A line on it says before sending what the chosen model gets of the
sound (`recordingNote` of the message box). Time, limit, microphone, Stop and Cancel are drawn by the native part on the screen, because the
App's window is out of the way while recording.

## What goes to the model

| Model | Form | Longest |
|---|---|---|
| Installed, reads pictures, `system.plan` lists `mp4` for video | MP4 up to 15 s and when its pictures fit the context, else pictures | 4 s for each picture that fits the context, 64 s at most |
| Installed, reads pictures, no media package in the Engine | pictures with their times in the text | the same |
| A connection that reads pictures | pictures with their times in the text | the same |
| Any of them with a small context | fewer pictures | the same, so shorter: 8 s with 8,192 tokens |
| Reads no pictures | the row is off, with a sentence | |

The limit of the chosen model stands on the video button and in the recording bar, and the recording stops by itself. The
setting can only make it shorter. When another model is chosen while the bar is open, the limit of that one counts.

At most 16 pictures. Half of the context is used, at 1,500 tokens for a picture (an estimate; models differ), and
32,768 tokens are assumed when a connection does not state its context.

### Sound

| Model | What it gets |
|---|---|
| Takes sound: the plan of an installed model lists `audio` as available, or a connection lists it | the MP4 with `include_audio`, or a WAV after the pictures |
| Does not, and there is a speech-to-text model | the words, "Said at 3.2 s: ...", before the picture that comes after them |
| Does not, and there is none | the pictures. The user reads why, and the message tells the model that sound is missing |
| Does not, and only some of the parts were recognised | the words there are, and one sentence that a part of what was said is missing |
| Any, when nobody was heard | nothing about sound |

Speech-to-text is the one of calls and dictation, on this computer or where the user put it in Settings; the sound goes
nowhere else, and only when the message is sent. If it fails or takes more than 90 seconds, the message goes without it.

When a chat goes on with another model, sound in older messages goes only to a model that takes it (`../utils/modelSound.ts`).
For any other the request leaves it out, because the Engine refuses a whole request for one part the model cannot read. The
saved chat keeps it.

## Decisions

- **Only the spoken parts go to speech-to-text, one by one.** The Engine gives a text without times (`segments` is empty),
  and the place of a sentence between the pictures is what makes it useful. The native part finds those parts. It also
  keeps silence away from the speech model, which would make up words. Alternative not taken: the whole sound at once,
  with all words behind the last picture.
- **A connection that lists no inputs counts as one without sound.** Words work everywhere; sound sent to a model that
  refuses it would lose the message.
- **Words are made when the message is sent, not after the recording.** Until then the user can remove the card, and the
  model may change to one that takes sound. They are kept for a second try.
- **Old sound is left out without a note in its place.** The Engine compares the messages of a request with its saved ones by
  place and text, and a new sentence in an old message would count as an edit. A message that was only sound stays, empty, so
  that the places stay the same. An upload in the message being sent is not left out: the Engine's refusal tells the user.
- **One send at a time for each chat** (`../utils/sendOnce.ts`). Making the words can take a minute, and the message box still
  holds the message; a second Enter would send it twice. It says that the recording is still being prepared. A message
  without files is held the same way while it waits (`../README.md`). When another chat
  is opened meanwhile, nothing is sent and the message box keeps the message.
- **Pictures are the normal form, not the video.** The Engine gives no model or provider a video: it takes one picture
  a second out of it itself, and without its media package it refuses the request. Pictures work in every case.
- **15 seconds for an MP4.** The Engine takes a picture at 0 s, 1 s, ... and the 17th is an error, not left out.
- **No GIF.** The Engine reads one picture of an animated GIF, so a model would see only the start.
- **MP4 and pictures are read at once and the native clip is freed.** The form can then change with the model until the
  message is sent, and a removed card leaves nothing behind. Alternative not taken: keeping the clip in the native part,
  which holds one clip for ten minutes only.
- **Recordings come after the other files of a message.** The progress line names a file by its place among the parts,
  and one recording can be up to 16 parts.
- **The row is hidden where nothing can be captured** (browser, macOS, Linux). If only recording is missing, the bar has no
  video button and the row says why.
- **Nothing is written to a file here.** A sent recording is kept in the chat's own history, as a sent picture is, so an
  old chat still shows it. A private chat keeps nothing.
- **One row, the choice is on the screen.** With a row for each kind the user had to know picture or video, area or window
  before seeing what they want to show.
- **One capture at a time.** The row again closes the open bar; a selection or a recording is not touched.
- **The chat that is open when the capture is done gets it.** The bar is meant to stay while the user moves on, also inside
  the App. When no chat is open, the capture waits for the next one, with a short note. Alternative not taken: only the
  chat where it began, which threw a finished recording away.

## Tests

`test/screen_capture.test.ts`, `test/screen_capture_support.test.ts` and `test/capture_send.test.ts` (sending twice, another
chat meanwhile, old sound and another model); how to run them is in `test/README.md`. The native
commands are replaced at the Tauri boundary (`test/helpers/fakeCapture.ts`).

Engine run, 2026-12-23, Linux, Qwen3.5 0.8B with its vision projector, and a local stand-in for a connection; a clip that
is red, green, blue:

| Sent | No media package | With media package |
|---|---|---|
| 3 pictures with times | "Red, Green, Blue", 118 prompt tokens | the same |
| MP4, 6 s | 400, video decoder unavailable | right order, 173 prompt tokens |
| MP4, 15 s | not run | right order, 394 prompt tokens |
| MP4, 16.5 s | 400, video decoder unavailable | 400, exceeds sampled frame limit |
| GIF as a picture | "red, red, red" | "red, red, red" |

The connection got PNG pictures and text in each case that worked, never a video.

## Pending

| Item | Why it matters |
|---|---|
| The Engine does not report its video limits | `ENGINE_VIDEO` has to be changed by hand with the Engine's defaults |
| A run with the real native part in the desktop App | The page was tested with a stand-in for the native commands |
| Try again after a model change | It sends the parts of the first try: an MP4 stays an MP4, and sound stays sound |
| A run of the sound with a real microphone, a real model that takes sound and a real speech model | The tests use stand-ins |
