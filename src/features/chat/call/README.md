# Voice call

A push-to-talk call on the open chat, over the Engine's `voice.*` methods (`src/api/engine/voice`). The strip and the
talk button are `@cluaiz/ui/chat`; `hooks/useVoiceCall.ts` joins them with the files here.

| File | Owns |
|---|---|
| `openCall.ts` | The settings of a call, `voice.start` with its repeat and take-over, and the Engine's refusals in the user's words |
| `callClient.ts` | One open call without React: the open `voice.events` request, lost connections, the end |

The states of the strip are in `utils/callState.ts`; what is checked before `voice.start` is in `utils/callRefusal.ts`.

## Decisions

| Decision | Why | Alternative not taken |
|---|---|---|
| The strip shows a call only after `voice.start` was answered, and every later state comes from an event or a reply | The user must be able to trust it | Show the call at once and correct it later |
| A new chat is created by the call, after all checks passed | A refused call leaves no empty chat behind | Create it first |
| Language: the first one the user speaks (Settings), else that of the voice, else the system's | A call takes one language; the user already chose these | A language field in the strip |
| One `voice.events` request is always open, also while paused | It brings the events and renews the lease (40 s at least; a request waits 15 s) | A timer of its own |
| A request without an answer is sent again as it was | The Engine recognises repeats, so nothing is done twice. The first repeat is silent, then the strip says the connection is lost | End the call at the first error |
| After a reload the same window takes its call over; another window asks "Move it here" | A mark in `sessionStorage` (the chat's ID, no lease) tells the two apart. Without the question a second window would cut off the first | Always take over |
| Another chat, a private switch, leaving the screen and closing the page end the call | A call that nobody sees holds the microphone and the models | Keep it running in the background |

## Tests

`test/call_open.test.ts` runs the real hook and API client against `test/helpers/fakeVoiceEngine.ts`, which follows the
Engine's contract without models. How to run: `test/README.md`.
