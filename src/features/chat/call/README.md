# Voice call

A push-to-talk call on the open chat, over the Engine's `voice.*` methods (`src/api/engine/voice`). The strip and the
talk button are `@cluaiz/ui/chat`; `hooks/useVoiceCall.ts` joins them with the files here.

| File | Owns |
|---|---|
| `openCall.ts` | The settings of a call, `voice.start` with its repeat and take-over, and the Engine's refusals in the user's words |
| `callClient.ts` | One open call without React: the open `voice.events` request, microphone packets, numbered commands, the turn and its sound, lost connections, the end |
| `callMicrophone.ts` | The microphone as PCM16 at 16 kHz, and its loudness |
| `recording.ts` | One press of the talk button, cut into packets |
| `callPlayer.ts` | Plays the parts of an answer back to back, and its loudness |
| `callNotes.ts` | What the strip says after a turn that did not go to its end |
| `spokenTurns.ts` | The spoken texts in the chat: read from the Engine's log, shown and saved once |
| `freeToType.ts` | Whether a typed or repeated message may go into the open chat now, the wait for spoken words, and what the user is told |
| `../hooks/useCallKeys.ts` | The dictation shortcut as a talk button, Escape |

The states of the strip are in `utils/callState.ts`; what is checked before `voice.start` is in `utils/callRefusal.ts`.

## Decisions

| Decision | Why | Alternative not taken |
|---|---|---|
| The strip shows a call only after `voice.start` was answered, and every later state comes from an event or a reply | The user must be able to trust it | Show the call at once and correct it later |
| A new chat is created by the call, after all checks passed | A refused call leaves no empty chat behind | Create it first |
| Language: the first one the user speaks (Settings), else that of the voice, else the system's | A call takes one language; the user already chose these | A language field in the strip |
| One `voice.events` request is always open, also while paused | It brings the events and renews the lease (40 s at least; a request waits 15 s) | A timer of its own |
| A request without an answer is sent again as it was | The Engine recognises repeats, so nothing is done twice. The first repeat is silent, then the strip says the connection is lost and asks for an answer at once, so it knows within one retry (5 s at most) that the Engine is back | End the call at the first error |
| After an outage the strip shows what the user did last here: paused, a turn that runs, or ready | The Engine's state is a moment of its own: a dropped recording pauses it for an instant, and a pause pressed in the outage is still on its way. Resume works whenever a pause is shown | Show the state of the first reply |
| After a reload the same window takes its call over; another window asks "Move it here" | A mark in `sessionStorage` tells the two apart: the chat and the lease of the call that was open when the page closed. The reloaded page ends exactly that call and opens a new one; when it was over already, the open call is another window's and the user is asked. The mark is removed when a call opens, so a duplicated window has none. Without the question a second window would cut off the first | Always take over; a mark without the lease, which cannot tell whose call is open |
| Packets go out one at a time, while the user talks | They must arrive in order, and the Engine has nearly everything when the button is released | Send the whole recording at the end |
| The microphone stays open during the call, its samples are dropped unless the user talks | Opening it takes a moment, in which the first word is lost | Open it at each press |
| Pause closes the microphone at once and stops the turn; Resume opens it again and shows Ready on the Engine's answer. An unplugged microphone is a pause with a note | The system's microphone sign must go out with the click. A lost device can come back in the same call | Mute only; end the call |
| Cancel sends `voice.pause` and `voice.resume` when packets were sent | The contract has no "forget this recording"; a new epoch drops it | Send it and stop the answer |
| `packet_gap` goes back to the packet the Engine names; `stale_epoch` and `not_listening` lose the recording and say so | The Engine keeps the rest of the recording in the first case only | Repeat the whole recording |
| Playing starts with the first part; the turn is over at `voice.listen`, not at a silence or at `last` | Parts arrive while the speech is still being made, so a pause between them is normal. They may come before `answer.final` | Wait for the whole answer |
| `voice.played` is sent when a part was heard to its end, never for a stopped one | The Engine counts what the user heard | Report it on arrival |
| Talking over the answer stops the sound at once and starts recording at once; the packets wait for `voice.interrupt` | No word is lost and no old sound is heard. Sound and events of the old turn are dropped by its generation | Record after the Engine has answered |
| `answer.delta` grows a row in the chat that is never saved; the logged answer takes its place | The user reads along. An Engine without these events shows the answer when it is complete | Save the growing text |
| The Engine writes the spoken turn. In a chat where only the Engine wrote, its messages are read; in a chat with messages of the App, the logged message is saved as an App message with the ID `voice-<event ID>` | `sessions.messages` shows the App's messages only, once there is one. The ID from the log keeps a message from being there twice | Write the texts from the events: two writers of the same message |
| A typed message is answered in the chat, not aloud, and the strip says so; talking waits for that answer | The Engine speaks the answers to spoken words only | Read it aloud with the message reader, outside the call |
| A message can be typed once the answer is written, not while it is | It takes its place behind the spoken turn, in the chat and in the log | Queue it |
| The App looks for the logged question until the turn has ended, then for about 8 s more | The Engine logs it when the chat model has loaded, which can take minutes; typing stays closed for that time | A fixed time from the recognised words |
| A logged text over 8 KB is read with `sessions.get_blob`; when that fails, the sentences that arrived are shown | The log holds a reference for it, and a stopped answer has no `answer.final` | Show the last known text only |
| A failed message is tried again under the same check as a typed one | It would be written into the middle of the spoken turn | Check it in the composer only |
| A message that waits for spoken words belongs to the chat it was written in. When another chat is opened, it is not sent; its text, chips and files are in the message box, also when the whole view was replaced (`store/chat/useUnsentMessages.ts`). What was added during the wait stays when it goes out | After the wait the open chat is another one, and a retry would remove messages there | Send it into the first chat, out of sight; a comparison of texts to see whether the box still has it, which takes "book" for "ok" |
| Words on the way hold up their own chat only | Other chats have no turn to wait for | One wait for all chats |
| While the Engine does not answer, the shown part of an answer stays, and messages do not wait for it | It may be logged and is saved when the Engine is back | Remove it after 8 s |
| When events were missed (`cursor_expired`) and the Engine listens again, the turn is over | Its end was among them | Wait for an event that does not come |
| An event the App does not know changes nothing | A newer Engine keeps working | Fail the call |
| "Call ended" with the length closes after 4 s; an end with a reason stays until it is closed | A normal end needs no answer from the user, a reason must be read. Neither is saved in the chat | A message in the chat |
| The wave and the glow follow the microphone while the user talks and the player while the answer sounds | They prove that something is heard; silence and pauses are flat | An animation |
| Another chat, a private switch, leaving the screen and closing the page end the call | A call that nobody sees holds the microphone and the models | Keep it running in the background |

## Tests

`test/call_open.test.ts` (start, lease, take-over, end), `test/call_talk.test.ts` (packets, refusals, cancel),
`test/call_turn.test.ts` (events, sound, interrupt, the texts in the chat), `test/call_pause.test.ts` (pause, resume, a
lost microphone), `test/call_lost.test.ts` (outages of 0.1 to 2.5 s while talking, in a pause and in silence, missed events),
`test/call_texts.test.ts` (a chat model that loads for 10 s, End and Stop during a save, answers over 8 KB) and
`test/call_type.test.ts` (when a message may be typed) and `test/chat_waiting_send.test.ts` (Send and Retry of the real
`ChatWorkspace` during the wait: another chat, New chat, a deleted chat, a replaced view, words and files added meanwhile) run the real hook and API client against `test/helpers/fakeVoiceEngine.ts`, which follows the Engine's
contract and timing without models. How to run: `test/README.md`.

## Pending

| Item | Why it is open |
|---|---|
| Background jobs in the strip | The App starts no `work.start` job, and the Engine has no method that lists the jobs of a chat, so there is nothing to show yet |
| Spoken turns of a chat with typed messages when the page closes before they are saved | They stay in the Engine's log, but `sessions.messages` does not show them. The place for it is the Engine |
| The words of a turn that was stopped before the chat model was asked | They are in no log, so the chat does not show them. The place for it is the Engine |
| Spoken words in a chat with typed messages when the user presses Stop or ends the call while the chat model still loads for more than 8 s | The Engine logs them later; the App has stopped looking then |
| The shown part of an answer that the Engine never logs, e.g. because it was restarted | It is removed about 8 s after the Engine answers again. Keeping it needs a row that is neither temporary (automatic compaction waits for those) nor saved by the App (that would change who keeps the view of a chat with Engine messages only) |
| A run with real models | `test/README.md` says how |
