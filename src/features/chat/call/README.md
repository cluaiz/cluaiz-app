# Voice call

A hands-free call on the open chat, over the Engine's `voice.*` methods (`src/api/engine/voice`): the user talks, stops,
and is answered; talking over the answer stops it, and what is said before the answer is heard waits for its end. `CallClient` can also be driven by a talk button (`handsFree` off). What the
user sees of a call is `@cluaiz/ui/chat`; `hooks/useVoiceCall.ts` joins them with the files here.

| File | Owns |
|---|---|
| `openCall.ts` | The settings of a call, `voice.start` with its repeat and take-over, and the Engine's refusals in the user's words |
| `callClient.ts` | One open call without React: the open `voice.events` request, microphone packets, numbered commands, the turn and its sound, lost connections, the end |
| `callMicrophone.ts` | The microphone as PCM16 at 16 kHz, and its loudness |
| `speechCheck.ts`, `speechWorker.ts` | Whether each 32 ms of the microphone are speech, asked in a worker that lives as long as the call |
| `silero.ts`, `silero_vad_16k.safetensors` | The network of Silero VAD v6.3 and its weights (MIT, `silero_vad_16k.LICENSE.txt`) |
| `turnDetector.ts` | When the user begins and ends to talk, from the loudness of the microphone and the speech check |
| `recording.ts` | One utterance, cut into packets |
| `callPlayer.ts` | Plays the parts of an answer back to back, and its loudness |
| `callNotes.ts` | What the strip says while the model is waited for, and after a turn that did not go to its end |
| `spokenTurns.ts` | The spoken texts in the chat: shown as they come, read from the Engine's log, saved once |
| `loggedRows.ts` | The messages of the chat's log as rows of the chat; also used by `../jobs` |
| `spokenWord.ts` | Which word is heard now, from the sound that was played |
| `../../../services/audio/appSound.ts` | Every sound the App makes itself, how loud it is, and the moment it is lowered |
| `freeToType.ts` | Whether a typed or repeated message may go into the open chat now, the wait for spoken words, and what the user is told |
| `../hooks/useCallKeys.ts` | The dictation shortcut (microphone off and on), Escape (stops the answer; with the keyboard in the chat it first closes the settings of the voice, then makes the large form small) |

On macOS the system asks before a program opens the microphone, with the text `NSMicrophoneUsageDescription` of `app/src-tauri/Info.plist`. Tauri puts that
file into the macOS App only; Windows and Linux builds do not read it. It serves dictation too. `node --test test/macos_permissions.test.mjs` checks it.

The states of the strip are in `utils/callState.ts`; what is checked before `voice.start` is in `utils/callRefusal.ts`.

## Decisions

| Decision | Why | Alternative not taken |
|---|---|---|
| The strip shows a call only after `voice.start` was answered, and every later state comes from an event or a reply | The user must be able to trust it | Show the call at once and correct it later |
| A new chat is created by the call, after all checks passed | A refused call leaves no empty chat behind | Create it first |
| Language: the first one the user speaks (Settings), else that of the voice, else the system's | A call takes one language; the user already chose these | A language field in the strip |
| One `voice.events` request is always open, also while muted or paused | It brings the events and renews the lease (40 s at least; a request waits 15 s) | A timer of its own |
| A request without an answer is sent again as it was | The Engine recognises repeats, so nothing is done twice. The first repeat is silent, then the strip says the connection is lost and asks for an answer at once, so it knows within one retry (5 s at most) that the Engine is back | End the call at the first error |
| After an outage the strip shows what the user did last here: paused, a turn that runs, or ready | The Engine's state is a moment of its own: a dropped recording pauses it for an instant, and a pause pressed in the outage is still on its way. Resume works whenever a pause is shown | Show the state of the first reply |
| After a reload the same window takes its call over; another window asks "Move it here" | A mark in `sessionStorage` tells the two apart: the chat and the lease of the call that was open when the page closed. The reloaded page ends exactly that call and opens a new one; when it was over already, the open call is another window's and the user is asked. The mark is removed when a call opens, so a duplicated window has none. Without the question a second window would cut off the first | Always take over; a mark without the lease, which cannot tell whose call is open |
| Packets go out one at a time, while the user talks | They must arrive in order, and the Engine has nearly everything when the button is released | Send the whole recording at the end |
| The microphone stays open during the call, its samples are dropped unless the user talks | Opening it takes a moment, in which the first word is lost | Open it at each press |
| Microphone off (`mute`) closes the device, and what was said so far goes to the message box, behind what is typed there, and is not sent (`onUnsent`); the answer, its sound and words, and the reports of agents go on. The Engine is not told, because to it a muted user is a silent one, and the open `voice.events` request keeps the call | Off means "do not listen to me", and not "forget what I said". It was a `voice.pause` before, which ends the turn in the Engine, so the voice stopped in the middle of an answer | `voice.pause` after the answer: reports would wait until the microphone is on |
| While it is off, the phase is that of the answer, with `muted`; a call that waits is `paused` | The strip shows who has the word, and the button shows the microphone | A phase of its own for each state of the answer |
| An unplugged microphone is a pause of the call (`voice.pause`, `device_lost`) with a note, and stops the answer. The words so far go to the message box, as they do when the call ends or fails | A headset is often the microphone and the speaker at once: the answer would go on aloud from the loudspeaker. The device can come back in the same call | Go on as after `mute`; end the call |
| Cancel sends `voice.pause` and `voice.resume` when packets were sent | The contract has no "forget this recording"; a new epoch drops it | Send it and stop the answer |
| `packet_gap` goes back to the packet the Engine names; `stale_epoch` and `not_listening` lose the recording and say so | The Engine keeps the rest of the recording in the first case only | Repeat the whole recording |
| Playing starts with the first part; the turn is over at `voice.listen`, not at a silence or at `last` | Parts arrive while the speech is still being made, so a pause between them is normal. They may come before `answer.final` | Wait for the whole answer |
| `voice.played` is sent when a part was heard to its end, never for a stopped one | The Engine counts what the user heard | Report it on arrival |
| Talking over the answer stops the sound at once and starts recording at once; the packets wait for `voice.interrupt` | No word is lost and no old sound is heard. Sound and events of the old turn are dropped by its generation | Record after the Engine has answered |
| `transcript.partial` and `answer.delta` grow rows in the chat that are never saved; the logged message takes the place of each, in the same drawn row (`rowKey`) | The user sees the own words and the answer as they come, and nothing fades or jumps when a row is saved. An Engine without these events shows the texts when they are complete | Save the growing text; a new row for the logged one |
| Growing words are drawn every 80 ms at most (`DRAW_MS`), and only what shows them is drawn | A fast model writes more pieces than a screen shows pictures. Each new word drew the whole chat page twice (the second time for the token count), the list of chats, every message row, the closed dialogs and the scroll map. Now the token count waits for the end of the spoken row, the list of chats takes `useListedChats`, `MessageRows` in ChatWindow keeps the rows that did not change, a dialog is made when it is first opened, and the scroll map keeps its lines. Measured in a development build with 120 messages on a cloud machine without a graphics card, main thread per second: user talks 789 to 187 ms, answer written 913 to 488 ms, answer spoken 359 to 163 ms, one whole turn 432 to 215 ms; tasks over 50 ms in that turn 44 to 4 | Every 33 ms: the words came in smaller steps (4 letters instead of 8), for more work each second |
| The dim colour of the words not yet spoken is a CSS rule for that one row (`speechHighlight.ts`) | A `::highlight` rule for the whole page makes the browser work out the style of every element again: 70 to 85 ms for each new colour with 120 messages, 7 to 13 ms for a rule that names the row | One rule for the page |
| What the voice says by itself (`voice.say`: a greeting, an update) is a message of the assistant without a question. The Engine logs it with the next question or at the end of the call, and the App saves it then | A greeting that nobody answers leaves the chat empty | Save it from the event |
| What the App read aloud during a recording goes with its last packet (`heard`), to an Engine that has the field | The Engine can tell the App's words from the user's | Always send it: an older Engine refuses the packet |
| The Engine writes the spoken turn. In a chat where only the Engine wrote, its messages are read; in a chat with messages of the App, the logged message is saved as an App message with the ID `voice-<event ID>` | `sessions.messages` shows the App's messages only, once there is one. The ID from the log keeps a message from being there twice | Write the texts from the events: two writers of the same message |
| A typed message is answered in the chat, not aloud, and the strip says so; talking waits for that answer | The Engine speaks the answers to spoken words only | Read it aloud with the message reader, outside the call |
| A typed message stops the spoken answer (`answerInstead`), and that of words which were kept behind it. Words that are just being said are waited for, 15 s at most, and stand before the message | There is no other button that stops the answer, and nobody writes to an answer and wants to hear the rest | Refuse it while the answer is written. That is still so with a talk button |
| The App looks for the logged question until the turn has ended, then for about 8 s more | The Engine logs it when the chat model has loaded, which can take minutes; typing stays closed for that time | A fixed time from the recognised words |
| A logged text over 8 KB is read with `sessions.get_blob`; when that fails, the sentences that arrived are shown | The log holds a reference for it, and a stopped answer has no `answer.final` | Show the last known text only |
| A failed message is tried again under the same check as a typed one | It would be written into the middle of the spoken turn | Check it in the composer only |
| A message that waits for spoken words belongs to the chat it was written in. When another chat is opened, it is not sent; its text, chips and files are in the message box, also when the whole view was replaced (`store/chat/useUnsentMessages.ts`). What was added during the wait stays when it goes out | After the wait the open chat is another one, and a retry would remove messages there | Send it into the first chat, out of sight; a comparison of texts to see whether the box still has it, which takes "book" for "ok" |
| Words on the way hold up their own chat only | Other chats have no turn to wait for | One wait for all chats |
| While the Engine does not answer, the shown part of an answer stays, and messages do not wait for it | It may be logged and is saved when the Engine is back | Remove it after 8 s |
| When events were missed (`cursor_expired`) and the Engine listens again, the turn is over | Its end was among them | Wait for an event that does not come |
| An event the App does not know changes nothing | A newer Engine keeps working | Fail the call |
| "That was not clear" is said only after real speech (`SPOKE_MS`) that began while the App was silent, and goes away after 4 s. An empty answer is "No answer came", not a failure | A noise or an echo is nobody who asked something | Say it after every recording without words |
| "Call ended" with the length closes after 4 s; an end with a reason stays until it is closed | A normal end needs no answer from the user, a reason must be read. Neither is saved in the chat | A message in the chat |
| The wave and the glow follow the microphone while the user talks and the player while the answer sounds | They prove that something is heard; silence and pauses are flat | An animation |
| Another chat, a private switch, leaving the screen and closing the page end the call | A call that nobody sees holds the microphone and the models. Words of it that were not sent are dropped and never go into another chat | Keep it running in the background |

## When the user talks

`turnDetector.ts` works by loudness against the room, and what is loud must also be speech (next section). It needs no language. A turn
begins after 140 ms of voice and ends after 700 ms of silence; 300 ms from before it are kept.

The hard part is the App's own voice in the microphone. The browser's echo canceller is asked for, but how much it takes away
depends on the device, so nothing counts on it:

1. `appSound` knows how loud the App is at every moment. The detector learns how much of that comes back, and only what is
   louder than that can be the user.
2. After 140 ms of such voice the App lowers its own voice to 12 % (`LOW`). An echo gets quieter with it, a person does not.
   The user has the turn after 440 ms of voice, 140 ms of it above anything the echo can be by then.
3. When that does not come within 1.2 s, it was the echo: the voice goes back to normal and the new strength is known.
4. A voice eight times louder than the known echo needs no proof.

Measured on 2026-12-23 with 26 recordings of synthetic voices (English and Hindi, four voices), mixed with an echo of six reflections and played to
the real `turnDetector.ts`. "Echo 0.3" means that a third of the App's loudness comes back in the strongest reflection. The user talks with a
loudness (root mean square) of 0.05, 0.1 and 0.2:

| Echo | Heard within 3 s | Voice of 0.1 and 0.2 | Quiet voice, 0.05 | Median | App alone taken for the user |
|---|---|---|---|---|---|
| none to 0.1 | 117 of 117 | 78 of 78 | 39 of 39 | 0.6 s | 0 of 130 |
| 0.3 | 102 of 117 | 76 of 78 | 26 of 39 | 0.8 s | 0 of 130 |
| 0.7 | 86 of 117 | 66 of 78 | 20 of 39 | 0.9 s | 0 of 130 |

The App alone in four rooms (near, laptop, hall, a wireless loudspeaker 250 ms late), 78 answers each: never taken for the user up to an
echo of 0.3; at 0.7 in 2 of 312, at 1 in 1 of 312; with an echo louder than the voice itself in 11 of 312; when the loudspeaker is turned up four
times in the middle of an answer in 3 of 312. Before step 2 the last case was 11 of 26 in the hall alone.

Other cases, one turn each and rightly ended: voices down to a loudness of 0.03 in 26 of 26, 0.012 in 25 of 26; a pause of 0.65 s
in 13 of 13 (after 0.9 s it is two turns; the Engine joins them when the chat model has not got the first one yet); 87 s without a stop; a user who talks in
the first instant 26 of 26. Keyboard clicks of 25 to 90 ms start nothing. "Hmm" up to 0.4 s does not stop an answer, 0.45 s does. A loud fan that runs from the
first moment is one noise that is thrown away, then the user is heard.

| Decision | Why | Alternative not taken |
|---|---|---|
| The lowered voice is the proof | With a shorter time alone (360 ms, no proof) the user was heard in 0.4 s, but the App took its own voice for the user in up to 26 of 26 answers in the hall | Only a longer time: slower, and still wrong when the volume changes |
| 12 % and not 25 % | At an echo of 0.7 it finds 86 instead of 75 of 117; 5 % finds no more | Silence: a word would be missing each time |
| `maybe` only above 1.3 times the echo | At 0.9 times it finds 106 instead of 102 at an echo of 0.3, but the voice dips four to thirteen times as often, 5 to 8 times in an answer | Dip at every sound |
| What is measured of the echo while a voice is being tried counts only when it was nobody, and is dropped when the user gets the turn (`doubted`) | It holds the user's own voice. At the beginning of the first answers there are few other measurements, so the user was learned as an echo up to 2.8 times as loud as the App, and then nothing the user said was louder than "the echo": the voice talked over whole sentences | A limit for the strength of an echo: a loudspeaker near the microphone really is louder than the voice in the sound file |
| Escape, typing and the microphone button are the ways out where the echo is too strong | They work without the microphone | A button that is only needed on few devices |

The tables above were measured before `doubted`. With and without it, on 2026-12-24, with made-up loudness curves of speech (random syllables
and pauses, no recordings) at an echo of 0 to 0.3, heard within 3 s (the second row: 2.5 s):

| The user talks | Before | With `doubted` |
|---|---|---|
| 0.1 s after the first answer begins | 46 to 47 of 60 | 54 of 60 |
| 0.1 s after the beginning of each of five answers | 34 of 50 | 45 of 50 |
| after three "hmm" in the first 2.4 s | 17 to 19 of 30 | 25 to 27 of 30 |
| 1.5 s after the first answer begins | 60 of 60 | 60 of 60 |

The App alone was taken for the user in 64 instead of 59 of 3200 answers of 15 s (echo 0.02 to 1.4 and a loudspeaker turned up). At an echo of
0.3 and more the voice dips more often, e.g. 1.57 instead of 1.35 times in such an answer at 0.3.

Echo canceller, measured in Chromium on Linux with the sound output fed back: 0.02 to 0.06 of loudness without it, 0.0017 at most with it. Then the voice does not dip at all.

### Speech or noise

Loudness alone took every noise for a user. In a real call on 2026-12-24 nobody spoke, and seven messages such as "you" and "Thank you."
were in the chat after 77 s: the App sent the noise, the recogniser invented words for it, and the same noise stopped the answers before
they were heard. A `voice.interrupt` for an answer that the chat model has begun cannot be taken back. So nothing begins a turn, lowers the
App's voice or stops an answer before Silero VAD has called it speech:

| While | Likely speech (0 to 1) | For at least |
|---|---|---|
| nobody is answered | 0.65 | 160 ms |
| an answer is made | 0.8 | 200 ms |
| an answer is heard | 0.8 | 160 ms to lower the voice, 300 ms to stop it |

Speech goes on down to 0.15 below that, and a moment of no speech takes back as much as a moment of speech gave. Up to 500 ms from before
the first speech are kept. A turn also ends after 1 s without speech, however loud the room is. For comparison: LiveKit begins at 0.5 for
50 ms, Pipecat at 0.7 for 200 ms, `@ricky0123/vad` at 0.3 with 400 ms at least (their sources, read on 2026-12-24).

Measured on 2026-12-24 on the real `turnDetector.ts` with public recordings (ESC-50, Free Music Archive, FLEURS, Speech Commands), Kokoro
words, and the noise generator of a call with a real Engine that made up messages. Noises at a loudness of 0.1. "Before" is loudness alone:

| Sound | Nobody answered: turns before, now | Answer made: before, now | Answer heard, stopped: before, now |
|---|---|---|---|
| 184 noises (typing, claps, doors, fans, engines, coughs, dogs, rain ...) | 183, 14 | 183, 4 | 163, 3 |
| 129 bumps and rustles in a quiet room | 86, 0 | 86, 0 | 18, 0 |
| 12 times hiss that is turned up, as a gain control does | 10, 0 | 10, 0 | 9, 0 |
| 30 pieces of music, some with singing | 30, 12 | 30, 10 | 30, 8 |
| 15 times six people who talk at once | 15, 15 | 15, 15 | 15, 15 |

The rows count clips; the row of bumps counts turns. `test/call_speech_measure.mjs` counts the same for a folder of recordings; those above are not in the repository. What is left of the noises is mostly coughs, sneezes, snores, sips, a dog and a clock.

| Speech, heard | Nobody answered: before, now | Median delay from the first sound |
|---|---|---|
| 60 sentences, Hindi and English, loudness 0.1 | 60, 60 | 158 to 160 ms, now 186 ms |
| the same, 0.03 | 60, 60 | 248 to 278 ms, now 326 to 440 ms |
| 44 short words ("haan", "ji", "ruko", "yes", "stop" ...), 0.1 | 44, 44 | 156 ms, now 168 ms |
| the same, 0.03 | 43, 42 | 190 ms, now 200 ms |
| 80 recordings of "yes" and "no", 0.1 | 77, 76 | 148 to 156 ms, now 160 to 162 ms |
| 30 Hindi sentences in a loud fan | 24, 30 | 326 ms, now 382 ms |

Where a recording begins with a breath, the turn now begins at the first word, so the slowest tenth comes up to 0.8 s later than before (0.4 to 1.25 s) with
nothing of the words lost at 0.1. While an answer is made it takes about 40 ms more and misses 2 of 44 short words. Over an answer 60 of
60 sentences stop it, before and now, 28 to 146 ms later; short words do so in 52 of 124 cases instead of 58, as "hmm" is not meant to.

The network costs 1.24 MB on the disk and about 3 KB of code. One window takes 1.3 ms of the worker, and in Chromium on a laptop its
answer comes 1.5 ms after the window is full (99 of 100 within 2.7 ms). Its first answer comes 0.4 to 0.9 s after the call opens; what is said until then waits and is not lost.
In the development server on a laptop without free memory it took 4 and 5.5 s.

| Decision | Why | Alternative not taken |
|---|---|---|
| The network is worked out in `silero.ts` | It is a Fourier transform, four convolutions and one LSTM cell. On 60 s of the authors' test recording it differs from their ONNX model by 0.0000008 at most | `onnxruntime-web` 1.31.1: 14.8 MB of WebAssembly for a model of 1.24 MB, and a new dependency |
| The weights are a file of the App, loaded with the call | Nothing goes to an outside service, and an App without a call loads nothing | A CDN, as `@ricky0123/vad` does by default |
| The network starts anew after 2 s in which surely nobody spoke | Music leaves it half deaf to a voice after it (Pipecat does the same) | Never: it was no worse in 60 cases here, but costs nothing |
| Without the check the call goes on by loudness, and the console says so. Sound waits 8 s for the model and 3 s for an answer; a worker that is later is asked again once it has caught up | A call that listens too easily is better than none, and a busy computer is not a missing model | Refuse the call; give up at the first delay, which left a whole call without the check |
| A noise that stopped a turn is sent, not dropped (`cut`) | Dropping is a `voice.pause`, and with it the Engine forgets the question that waits. When it finds no words in the noise, it answers that question after all | Drop it as other noises |
| No list of invented words | "Thank you" is also what people say | Filter the texts |

Another person, a television or another assistant in the room is speech, and is taken for the user as before.

The same in the desktop App on Windows Server with a real Engine (Qwen3.5 4B, whisper-base, Kokoro), a sound file as the microphone of WebView2,
and knocks, rustles and bumps every 3 to 7 s, on 2026-12-24:

| Scene | Loudness alone | With the check |
|---|---|---|
| Nobody speaks for 90 s | 9 and 4 invented messages in 2 calls | none in 3 calls |
| A question, then the noise | The answer never spoken in 2 of 2; the question mixed with invented words, or missing | The question alone in the chat and its answer spoken in 3 of 3 |

### Check by hand on a computer (2 minutes)

Loudspeaker at normal volume, no headphones. Start a call.

1. Ask "Tell me a long story" and stay silent for 30 s. The answer must be spoken to its end: no new message of yours, no "Listening", no "not clear". A
   short dip of the voice is allowed.
2. Ask again, and talk over the answer five times in a normal voice ("Stop, tell me something else"). Each time the voice gets quieter at once,
   stops within about a second, the state is "Listening", and your words appear in the chat from the first one on.
3. Say "hmm" once: the voice may dip, and goes on.

When 1 fails or 2 works less than four times, note the device, the volume and what happened: these numbers are the ones to tune with.

## The user talks again before the answer

A cloud model can take 20 s for its first word. Until 2026-12-27 every new sound of the user stopped the turn, so a second "hello" threw the
answer away, the third one threw the next answer away, and the user heard nothing. In hands-free calls the time since the last recording ended decides now (`GOES_ON_MS`, 1.5 s):

| The user talks again | What happens |
|---|---|
| within 1.5 s | The user goes on with the sentence: the turn is stopped, and the Engine asks both parts as one question (next section) |
| later, before any sound of the answer | The turn runs on. The new words are recorded and kept (`kept`), and go out as the next turn when this one is over: after its answer, an error, or a stop |
| while the answer is heard | The answer stops, and kept words go out in front of the new ones, as one recording |

| Decision | Why | Alternative not taken |
|---|---|---|
| Keep the words and answer both, in their order | A stop begins the wait again, however often the user speaks. A changed request is not lost, and the model has the first question and its answer before it. The price: a changed request is answered after the first one. Escape goes to it at once | Stop the turn and let the model answer all at once: right for a changed request, but who asks "can you hear me?" every few seconds never hears anything |
| Time decides, not the words | It needs no language. The App cannot know the new words either: the Engine takes no sound while it answers (`not_listening`) | Compare the words, or a list of greetings |
| 1.5 s after the end of the recording, which is 2.2 s after the last word | A pause in a sentence is shorter. In the call that showed the problem the user spoke again about 3 s after the first word was written | Always keep: "I want to go" and "to Delhi" would be two questions |
| The voice waits while the user still talks when its first sound arrives (`unheard`) | Nobody is talked over, and the answer is not lost | Play it at once: the user would interrupt it with the words that already run |
| Kept words are sent as far as they were said when the microphone goes off or the connection breaks | Nothing of them was understood yet, so there is no text for the message box | Drop them |
| A press of the talk button (`handsFree` off) still stops the turn at any time | It is meant as an interruption | The same rule for both |

The call says "Waiting for the model" from 1.5 s after the recording, once its words are known, and "Your words come next" beside it when some are kept. It goes with
the first text or sound of the answer, an error, a stop and the end of the call. It is a note of the call (`waitNote`, the event `waits` in `utils/callState.ts`), so it stands where the
other notes do and a screen reader says it. Shown from the first moment, it would flash in every turn of a fast model.

## The user goes on after a stop

A stop of 700 ms ends a turn, and people often go on after it. Within 1.5 s the App then stops the turn with `voice.interrupt` and the reason `speech`, and sends
only the new words. The Engine keeps what the chat does not have yet, the sound or the recognised words, and puts it before the next turn. So:

| Decision | Why | Alternative not taken |
|---|---|---|
| The App never sends the first part again | The Engine would recognise it twice | The App joins the parts: two owners of the same words |
| `spokenTurns.ts` takes a logged question for several turns when its text is their texts joined by a space, and draws one row for them | "one" and "two" are logged as "one two". Turns that wait for a question of their own would hold up every later turn, and those would not be saved | Join the rows at once: whether the Engine joins them is known only from its log |
| A turn that never reaches the log is left as soon as a later one is found there. A cut-off one is remembered for the next question | The next words can take longer than the App looks for the first ones | Wait for it |
| When only a noise stopped a turn, the Engine answers its question after all: the turn goes on with the first text of that answer | It tells nothing of the noise, so there is no new question | Leave it closed: the answer has no row |

## Agents of a call

The approval mode of the chat goes with `voice.start` and holds for the agents that the voice sends out. When the App cannot ask whether the Engine
has agents, no call opens and "Try again" is offered: a call without the field would use the Engine's own mode, which may allow more than the user
chose. A mode that is changed while the call is opened is the one it begins with. The Engine takes no other mode during a call, so a change is told in one line and counts from the next call.

A call that was ended, also while it was still being opened, is over in the Engine before the next one is asked for: there is room for one call in a chat.

An Engine that knows it can start no agent in this call answers `voice.start` with `no_jobs` (an installed chat model and `serving.slots` 1).
The line of the call then says "This call cannot start agents" and what they need (`noJobsNote`), while the call waits for the user. It goes after 8 s
without a break; who talks before that finds it again after the turn. An Engine without the field shows nothing. The App changes no setting for it.
Alternative not taken: a message that floats over the page, which is gone while the user talks.

## Memory of a long call

`test/long_call_browser.mjs` held each call once in Chrome on Windows with React for production, 20 times as fast as it is spoken, with the fake Engine and
one turn every 12 s. The heap is the JavaScript heap after a garbage collection; the process is the private memory of the page's process.

| Run | Before | At the end of the call | After the call | The same chat alone, in a new page |
|---|---|---|---|---|
| 60 minutes, 602 messages: heap | 35 MB | 59 MB | 58 MB | 51 MB |
| 60 minutes: process | 134 MB | 547 MB | 489 MB | 235 MB |
| 20 minutes: process | 134 MB | 326 MB | 277 MB | 192 MB |
| 10 minutes without the chat window: process | 129 MB | 259 MB | 199 MB | 154 MB |
| 10 minutes without the speech check: process | 132 MB | 207 MB | 196 MB | 180 MB |
| 20 minutes of the sound alone, no call: process | 137 MB | 147 MB | 148 MB | - |

- The JavaScript objects grow with the messages of the chat. After 60 minutes 7 MB more are there than for the same chat without a call.
- The process grows by about 5 MB a minute in the last 40 minutes, and not for the sound or the test page: with these alone it stays the same.
- 49 to 59 MB go when the call and the worker of its speech check end, 11 MB without that check. The rest stays until the page closes, also when the browser is told that memory is short.
- What holds the rest is not found. It is not in the JavaScript heap. The growth is smaller without the speech check, which makes new arrays for each 32 ms.

React for development keeps a measurement of each drawn part in the browser (`performance.measure`), so the App under `npm run dev:desktop` needs more:
heap 109 MB and process 887 MB after the same 60 minutes, measured in Edge on another computer. React for production makes none.

## Tests

`test/call_joined.test.ts` (two and three turns that are one question, a noise in between, words the Engine forgot), `test/call_open.test.ts` (start, lease, take-over, end, call again, the approval mode, a call that can start no agents), `test/call_talk.test.ts` (packets, refusals, cancel),
`test/call_turn.test.ts` (events, sound, interrupt, the texts in the chat), `test/call_pause.test.ts` (microphone off and on, the words that go to the message box, also while an answer is made or spoken and when an agent is done, a
lost microphone), `test/call_lost.test.ts` (outages of 0.1 to 2.5 s while talking, in a pause and in silence, missed events),
`test/call_texts.test.ts` (a chat model that loads for 10 s, End and Stop during a save, answers over 8 KB) and
`test/call_type.test.ts` (when a message may be typed), `test/call_detector.test.ts` (the detector alone: echo, loudspeaker turned up, "hmm", fan, typing, long turns, a user who talks as soon as an answer begins),
`test/call_waiting.test.ts` (words said while the model is waited for, with an answer, an error, a stop, a typed message, the microphone off, an outage and the end of the call; what the call says meanwhile),
`test/call_speech.test.ts` (noises and real words with the real network: nothing sent, no answer stopped, lowered or lost, and calls without the check), `test/speech_check_browser.mjs` (the same in a real browser),
`test/call_hands_free.test.ts` (turns without a button), `test/call_echo.test.ts` (the App's own sounds in a call, and what is said after a recording without words), `test/call_says.test.ts` (the voice speaks first), `test/call_words.test.ts` (the marked word) and `test/chat_waiting_send.test.ts` (Send and Retry of the real
`ChatWorkspace` during the wait: another chat, New chat, a deleted chat, a replaced view, words and files added meanwhile) run the real hook and API client against `test/helpers/fakeVoiceEngine.ts`, which follows the Engine's
contract and timing without models. How to run: `test/README.md`.

## Pending

| Item | Why it is open |
|---|---|
| The question for the microphone on a real Mac | Not seen yet. A signed macOS build with the hardened runtime also needs the entitlement `com.apple.security.device.audio-input`; the release is not signed now |
| The echo in WebView2 on Windows | Measured only in Chromium on Linux; the check by hand above is for it |
| A user with many pauses who begins in the first moment of an answer | Not heard within 3 s in about 6 of 60 made-up cases; nothing is known of the echo then |
| Words said while the model is waited for are not shown until they are sent | The Engine writes down only what it takes, and it takes no sound while it answers. The place for it is the Engine |
| Words that are kept when the call ends or the microphone is unplugged | They are dropped, because no text of them exists. Same place |
| A kept question of more than 12 letters that repeats what the answer has just said | The Engine compares a recording with what sounded in the same length of time before its last packet arrived, and can take it for an echo. It needs the time at which the recording was made |
| A quiet user against a strong echo | Heard in 20 to 26 of 39 at an echo of 0.3 and more. Better needs the echo itself taken out of the signal, not only its loudness compared |
| The memory outside the JavaScript heap that a call leaves (about 250 MB after 60 minutes, see above) | Its owner is not found. Next: the same at the speed of speech and in WebView2, where the browser has time to clean up, and the speech check with arrays that are used again |
| Spoken turns of a chat with typed messages when the page closes before they are saved | They stay in the Engine's log, but `sessions.messages` does not show them. The place for it is the Engine |
| The last words of a call that were cut off before the chat model was asked, with no words after them | They are in no log, so the chat does not keep them. The place for it is the Engine |
| Another approval mode for a call that is open | `voice.*` has no method for it. The place for it is the Engine |
| Spoken words in a chat with typed messages when the user presses Stop or ends the call while the chat model still loads for more than 8 s | The Engine logs them later; the App has stopped looking then |
| The shown part of an answer that the Engine never logs, e.g. because it was restarted | It is removed about 8 s after the Engine answers again. Keeping it needs a row that is neither temporary (automatic compaction waits for those) nor saved by the App (that would change who keeps the view of a chat with Engine messages only) |
| Speech of somebody else in the room | It is speech. Telling it from the user needs to know the user's voice |
| Tones and music | 12 of 30 pieces still begin a turn when nobody is answered, and 8 of 30 stop an answer. Some have singing |
| The speech check with a real microphone in WebView2 | Measured in Chromium and WebView2 with sound files as the microphone |
| A run with real models | `test/README.md` says how |
| "This call cannot start agents" with a real Engine | Only the Engine of `voice.start` with `no_jobs` sends it; checked with the fake Engine |
