# Component: chat workspace, AI Memory, Conversation Memory, and Context Diagnostics

## Technical specification

The Chats sidebar lists Engine conversations and filters them by Work project
ID. Project names below chat rows open the corresponding project in Work.
The selected project's **New chat** action opens a draft, even when its chat
list is empty. Sending the first message saves the chat under that project ID.
The App displays the session title returned by the Engine.
Profile opens the same workspace with an organization-scoped draft.
The first send passes that organization ID to the Engine.
Chat generation uses regular chat attachments and the Engine project ID.
Cloud model inputs and documentation come from saved provider metadata and exact
catalogue matches. The upload menu shows the connected Engine's per-file source
limit. Provider file limits are shown as reference for their own API.
Work project chat can mount the project file browser in the existing split.
The code workspace sits beside the main chat only while it is open (`isWorkspaceOpen`: Open Workspace or a
project's IDE). A chat picked from the Chats list, or a new chat from there or the rail, closes it, so a plain chat
is the chat alone; before, the last split width kept the workspace beside every chat. Checked in
`.agent/back-spacing-browser.cjs` (open, then New Chat closes it).
Project file references reuse the workspace composer chips and are sent with
the project's Engine ID.
Sent file and folder chips keep their type icon and open the shared preview.
A click on a sent file chip opens the preview without selecting its label.
The preview can fill the window and restore its normal size without reopening the file.
The chat header places the project files toggle at the right edge, after the chat menu.
Chat paragraphs and the composer use browser text direction from their content.
Ctrl+D activates the existing Dictate button. VoicePill and the selected
microphone mode control the recording, and a transcription error stops the mic.
Chrome exercised both shortcut and button activation with a fake microphone and
a simulated HTTP 404 for a missing speech model. Both cleared the recording
indicator and stopped the audio track.
Completed tool results recheck the open project file browser. Process results
with an exit code and output streams are rendered as a terminal transcript.
The Send icon animates on activation, including keyboard activation.

- **Purpose:** existing chat conversations, streaming and workspace split view;
  the AI Memory dialog manages durable Engine facts/preferences (`notes.*`),
  the Conversation Memory dialog inspects per-chat recall, event log, tool grants,
  and export (`sessions.*`), and the Context Diagnostics dialog inspects retained
  preflight reports, dry-run context previews, and idle indexer jobs (`context.*`).
- **Code workspace:** `CODE_WORKSPACE_ENABLED` in `store/workspace/useProjectStore.ts`
  enables the editor beside chat, the sidebar and launcher entries, and workspace actions
  on eligible code blocks and attachments.
- **Entry:** the right-click context menu (`GlobalChatContextMenu` from `@cluaiz/ui/chat`, opened by `ChatWindow`: the three dialog rows come from its `panels` prop, Archive and Close from `onChatAction` — `CHAT OPTIONS`
  with `AI Memory`, `Conversation Memory`, `Context Diagnostics`, `Archive` /
  `Unarchive`, `Close chat`, and `Delete Chat`) in `ChatWorkspace`, plus the
  `Context` button inside `ChatConversationMemoryDialog` and the
  `Inspect full context & tools report` button inside `ContextWindowPopover`.
  In the top-right corner of `ChatWorkspace`, only `PrivateModeToggleButton` is
  rendered on the empty New Chat screen (`messages.length === 0`), with no
  floating memory buttons. The unused `ChatHeader` is not a second entry or state owner.
- **Platform:** web and desktop use the same React UI and shared API client.
  Packaged desktop acceptance is separate from browser/adapter evidence.

Screenshots and screen recordings for a message: [capture/README.md](capture/README.md).

## Architectural flow

```mermaid
flowchart LR
  W["ChatWorkspace: current chat, private flag, project root"] --> U["useChatPanels: open dialog + data"]
  U --> SDK["@cluaiz/ui/chat ChatWindow panels: ChatMemoryDialog, ChatConversationMemoryDialog, ChatContextDiagnosticsDialog"]
  U --> H["useAiMemory: context lifetime, cancellation and acknowledged state"]
  H --> A["Shared notesApi"]
  A --> C["Existing authenticated CEP client"]
  C --> N["Engine NoteStore"]
  U --> CH["useConversationMemory"]
  CH --> HA["chatHistoryApi / sessions.*"]
  HA --> C
  U --> CX["useContextDetails"]
  CX --> CA["contextApi / context.*"]
  CA --> C
```

## Owners and lifecycle

- **origins/:** where a chat belongs. `chatOrigins.ts` reads it from the chat's record: `section` or `automation` is the Agents section, an app of the App says it itself (`chats` in `extensions/registry.ts`), and `extensionId` names an installed app. A chat without such a mark is an ordinary chat; the title is never used.
  `openChat.ts` is the one way to open a chat from a list, a search, a link or the Library: it goes to the section or app with the chat open in its sidebar, and to the normal window when there is no such place or it is gone (automation, project or app removed). Unsaved changes of an open automation are asked about first, and an answer that is written goes on. A start of the App or Back at `/?c=<chat>` goes there too, without a further step for Back. A chat of an installed app opens in the normal window: such an app chooses its chat itself, and the App has no way to name one to it.
  `sideChat.ts` keeps the open chat of a section in the address (`c`). A button in the chat that leads to its section was not taken: it is one click more.
- **SideChats.tsx:** the chats beside a page (Agents section, automation editor, website widget): the list first, then `ChatWorkspace` for the open one. A page says which chats it lists (only those of its section, never an ordinary chat) and which are its own; the choice between them shows while both exist; the rows are the App's own chat rows. The search is the one of the App's chat list (names and last messages), and a chat that is not from today shows its day. `before` puts other rows above the chats (the automations of the Agents section).
- **utils/chatSubject.ts:** what a chat beside a page is about (`subject` of `ChatWorkspace`). `written()` goes with each question and is not saved in the chat; `spoken()` is the instruction of a call (at most 2,048 characters). Such a chat always asks before a tool, because the subject can hold words of strangers. `startCall`, `onCallStart` and `onCalling` let the page begin a call and know that the microphone is taken; the call begins after the mount, since React mounts twice while developing. `useVoiceInput` with `onlyText` only types: a pause sends nothing. With a `subject` the speed numbers under an answer are off. `OwnBlocks` (`src/components/connected/MarkdownRenderer.tsx`) lets the page draw a code block of its own language in the answers; text the model only thinks is not touched.
- **ChatWorkspace.tsx:** keeps existing chat/message/history owners. Supplies real
  session id and active project root to the dialog. Private mode blocks durable
  notes reads/writes. Extension-bound chat surfaces do not expose this owner UI.
- **hooks/useChatPanels.ts:** which dialog is open, and the data of all three from the hooks below; returns the
  `panels` prop of `ChatWindow`. Context Diagnostics' Run Preview builds its request here (`contextPreviewRequest`
  in `utils/chatRequest.ts`), so the SDK dialog only passes the optional next message (2026-12-14).
  Its message count and preview use the whole chat as a request sends it (`wholeChatFor`, the store's
  `historyMessages`), so a reopened long chat with only its newest 50 messages loaded counts and previews all of
  them; a failed read of the saved chat shows as the preview error. The saved chat is read once when the dialog opens
  and again for another chat; while it is open, the messages in memory are put after the saved ones older than them
  (`withOlderSaved`), so a streamed answer no longer reads the whole chat on every token. The read is kept with its
  chat id, so after a switch the dialog never shows the earlier chat's count or read error. Covered by
  `test/chat_compact.test.ts` and `test/chat_panels_whole.test.ts`.
- **A typed answer while it is written:** `hooks/useChatSend.ts` collects the tokens and gives them to the store every
  80 ms (`DRAW_MS`), and at once before a tool call, an error or the end; the half-written answer is saved at
  most 2 s after a word that is not saved yet (`SAVE_MS`, one timer, so a steady answer is saved once in 2 s), at once
  before a tool call, and when the page closes (`pagehide`, beside the queue of saves). The request owns the timer: it
  ends with `[DONE]`, a stop or an error, and an answer goes on being saved when another view is opened. A private chat
  is never saved. The live numbers change twice a second (`NUMBERS_MS` in `hooks/useChatTelemetry.ts`). Only the growing row
  is drawn (`useRowText`, see `src/store/chat/README.md`), and in it only the end: `utils/textParts.ts` cuts grown
  Markdown into parts of at least 400 characters at places where a part looks the same alone (never inside a fence, list,
  table, quotation or open HTML). A part that is closed never changes, whatever comes later: a head of data (`---`) counts
  only at the start of the text, and code fences close as CommonMark says. A link target (`[a]: address`) is copied to
  the parts that use it (`drawnParts`), so only those are drawn once more. From the first footnote mark on nothing more
  is cut, because all notes stand together at the end. The alternative, drawing the whole text once a target or note
  comes, mounts every chart and code block again. The parts are drawn by `components/GrowingMarkdown.tsx`,
  which draws the last part again. The alternative, cutting only the drawing rate, leaves a long answer slow: the whole text
  is read again each time. Measured in a development build in headless Chromium, 120 messages, 40 tokens a second, main
  thread per second and the longest time without a picture: short answer 993 to 420 ms, 90 to 42 ms; an answer of 12,000
  characters with 60 code blocks 1032 to 447 ms, 577 to 35 ms; thinking 758 to 466 ms. Before, 161 of 320 tokens came
  through in 8 s, now all do. One list, table or code block that is long by itself is still drawn whole. Covered by
  `test/text_parts.test.ts`, `test/chat_streaming_save.test.ts` and `test/chat_send.test.ts`.
- **Deleting while an answer is written:** `utils/deleteChatMessages.ts` finds the messages by id. When an answer that is
  being written is one of them, its own request ends first (`cluaizEngine.stop(id)`, or the job of an extension's chat), a
  question of it for a yes or no expires, and the messages leave the screen at once; the Engine is told meanwhile, and the
  delete is written behind the saves that are already in the queue. A turn that is deleted before its request went out is
  not asked. `cluaizEngine` keeps every request with the id of its answer (`begin`, from before the request goes out), because
  one chat can have two: deleting one leaves the other, while Stop ends all, also a turn that still waits for the Engine
  to start or for the saved chat to be read. Deleting only the question, or another message, lets the answer go on. The alternative, waiting for the
  Engine's reply before the messages go, would keep them on the screen while the Engine is busy.
  `test/chat_delete_writing.test.ts`.
- **Two answers in one chat:** what one request does stays with its answer. `hooks/useChatTelemetry.ts` counts each
  answer by its message id; the numbers on the screen are those of the newest one that is still written, and when it ends
  those of the other go on. A question for a yes or no expires with its own answer, and what the chat waits for ("Waiting
  for engine") is set only by its newest answer. The alternative, one count for the page, gave the second answer the tokens
  of the first and set its speed back when the first ended. Both are drawn as still written until each has ended:
  `ChatWorkspace` asks the request list of `src/core/engine.ts` (`isAnswering`), because the store names only the newest
  one. The end of an answer always writes into its message, which draws it anew. "Skip thinking" goes to the answer it
  stands on. Covered by `test/chat_two_answers.test.ts` and `test/chat_waiting_send.test.ts`.
- **The list goes down with your own new message** (`packages/ui/src/chat/useChatScroll.ts`), typed or spoken, also when it
  was moved up. Read aloud moves the list to the word that is heard, so after it a new question and its answer stayed
  below the list, and the answer was not followed. An answer or an agent's report alone, and older messages that are
  loaded, leave the list where it is. What is new is found by `rowKey` or `id`, not by the last row: that one can be gone,
  e.g. the card of an agent whose result has come, and then every old question counted as new and the list went down.
  Covered by `test/chat_scroll.test.cjs` and `test/speech_browser.mjs`.
- **Read aloud of an answer that is still written:** `hooks/useChatSpeech.ts` takes the words and the "still written"
  mark from the chat store by message id, so the voice follows the answer to its end, also while another chat is open. A
  copy of the text taken at the click held only the first words. `test/chat_streaming_save.test.ts` (`spokenNow`) and
  `test/persistent_audio_player.test.cjs` (the last sentence is spoken once).
- **`ChatMemoryDialog` (`@cluaiz/ui/chat`, was components/AiMemoryPanel.tsx):** theme-aware existing Dialog, Button, Input,
  Badge, toasts (useToastWhen) and dropdown primitives; no notebook state or parallel store.
  Add in chat/workspace/global scope; list/search/filter; proposed confirmation;
  pin/unpin; explicit inactive confirmation; status/origin/time/source details.
  Search/filter typing is local, not polling. Escape closes; keyboard focus wraps
  and returns to the opener. Full note content renders as escaped text.
- **hooks/useAiMemory.ts:** read once on open and on chat/Engine/workspace change;
  explicit Refresh otherwise. Abort and context identity prevent late results
  replacing another scope. Closing releases visible note state. A busy reference
  serializes mutations, including rapid repeated submits.
- **api/engine/notes:** request/record validation has one owner. It retains
  supersession history and checks returned ids/scopes/statuses. The UI uses actual
  acknowledgment before showing saved state.

- **`ChatConversationMemoryDialog` (`@cluaiz/ui/chat`, was components/ConversationMemoryPanel.tsx) & hooks/useConversationMemory.ts:**
  scoped to connection, chat id, and private flag. Reads `sessions.index`,
  `sessions.events`, and `sessions.grants` on open/refresh; runs `sessions.search` only
  on deliberate form submit and supplements chat-scoped results with `matchCardsForQuery`
  over loaded `index.cards` so single-word queries (such as a user's name) resolve
  even when Engine recall requires 2+ shared terms; displays indexed messages with
  their primary `card.keywords` on the default tab; inspects `sessions.item` by `m:<pos>`
  without equating Engine message positions with local UI message ids; revokes tool
  grants via `sessions.revoke_grants`; exports `cluaiz-chat-export` v1 JSON via `sessions.export`.
- **hooks/useChatSend.ts & core/engine.ts:** saved (non-private) chats pass
  `history_mode: 'adaptive'` on `/v1/chat/completions` so the Engine retains recent
  turns in the prompt, recalls older turns from its index, and offers memory tools
  (`recall`, `open_memory`, `remember`). The connected App shell long-polls `system.events`.
  While a local turn waits for its model, the existing processing label shows that model's
  load message and reported percentage. When loading ends or no matching event exists,
  the normal Chat label applies. `ModelLoadCard.tsx` (the `@cluaiz/ui/chat` view plus the installed model from the Engine store) shows the actual activity as it arrives
  and retains it on the answer with the final placement report. Consecutive weights updates
  for an attempt share one row, and absent steps are omitted.
  The collapsed summary shows the outcome, time and placement. The expanded card groups installed
  model metadata, active context, hardware placement and the numbered load activity. Placement distinguishes
  measured VRAM from planned memory, list RAM experts separately from full layers, and show
  SSD only when the plan uses disk streaming.
  Run `node --test test/cep_model_load_ui.test.cjs` to check the label against Engine event sequences.
- **approvals.ts, hooks/usePendingApprovals.ts, `ChatApprovalCards` and `PermissionApprovalCard` (`@cluaiz/ui/chat`):**
  a waiting call is a card above the input (Approve, Allow in this chat, Reject), or, when an agent waits with it, that
  agent's question on the box and in the list of agents; the chat notes
  each call of an answer and its outcome in order (`messageApprovals`), and a call still
  waiting when its turn ends is marked expired. When the user stopped the answer, the Engine is told as well
  (`withdrawApproval`, `approvals.reject`); before, it kept the question for 5 minutes. A tool that had no result when
  its answer ended is shown as failed (`utils/endedTools.ts`), also in chats that were saved with "Running" before.
- **jobs/agentPictures.ts:** the pictures of the agents of the last 200 chats (`localStorage`, `cluaiz_agent_faces`), so an agent
  keeps its face after a reload. They are only a look, so they stay in this browser and not in the Engine.
- **The spoken word** (`components/ui/speechHighlight.ts`, `speechWords.ts`, `speechDim.ts`): the word that is heard is marked with the CSS Custom Highlight
  API, so the page of the answer is not changed. In a call, what is not spoken yet is a little lighter; an answer that is read aloud was there before
  and keeps its look. The lighter colour is worked out from the colour on the page and never has less contrast than 4.5; where a theme leaves no room for
  that, the text stays normal. In a real browser Read aloud changed 0 of 124 nodes. `test/speech_mark.test.ts`, `test/speech_browser.mjs`.
- **sounds/ (`callSounds.ts`, `useCallSounds.ts`):** short sounds for: call starts, call ends, microphone off and on, an agent starts, is
  done, asks, and something failed. They are made in code (`services/sound/synthSounds.ts`), 94 to 215 ms long. Listening, thinking and speaking have none.
  Moments within 150 ms give one sound, for the most important one. While somebody talks a sound waits; good news older than
  8 s is dropped, a question or a failure is not. Settings, Notifications, "Voice calls and agents" turns them off; the volume is that of all sounds. A
  sound at full volume that comes back through the microphone is too short for `turnDetector.ts` to be taken for the user (`test/call_sounds.test.ts`).
- **`ComposerAttachment`, `ChatComposerTabs` (`@cluaiz/ui/chat`):** every card on top of the
  input (a waiting call, the message being edited, the reply target, a queued prompt) is one
  `ComposerAttachment`. It was `AttachedTab` in `@cluaiz/ui/display`; it has no selected state, so it
  is not a tab. Both live in the SDK so ChatWindow draws the same cards; the App passes the waiting calls as data
  (`pendingApprovals`, `onDecideApproval`) and the SDK draws `ChatApprovalCards` (2026-12-14). The section
  rows of the Context and Conversation memory dialogs and the Local / Cloud switch of the model
  picker are `Tabs` from `@cluaiz/ui/navigation`.
- **`ChatContextDiagnosticsDialog` (`@cluaiz/ui/chat`, was components/ContextDetailsPanel.tsx) & hooks/useContextDetails.ts:**
  reads `context.jobs` and (when a non-private chat id exists) `context.reports` /
  `context.report` on open/refresh. Explains that retained reports live in Engine
  RAM (newest 20 per chat) until restart. Runs `context.preview` only on explicit
  user click with disclosure that it may load the model for tokenization.

## Scope and failure behavior

- List applies only the current chat, actual returned Engine workspace and global
  records. An App project/Engine workspace mismatch disables writing; the panel
  never changes Engine workspace automatically. Without a chat id, chat notes are
  neither displayed nor offered as a creation scope.
- A pre-write read checks workspace and current record. Workspace creation is
  still owned by the Engine's current-workspace contract, not an atomic App scope
  transaction; there is no client-only guarantee against another client changing
  workspace between requests. Unexpected acknowledgments surface as errors.
- No optimistic Saved, auto retry or rollback promise. Failed/uncertain results
  require Refresh before another write. Closing stops observing; the Engine can
  still finish a submitted mutation. Only pre-execution auth retry belongs to the
  shared transport.
- A proposed note and a pinned note are distinct. Confirming can supersede a live
  note on the same subject. Mark inactive keeps history. Existing APIs expose no
  text-edit or physical-delete operation, so the UI does not invent them.

## Boundaries and evidence

Memory inspection cancels the previous search/source request when the user changes
operation, clearing the cancelled operation's loading flag. Local keyword matches
are labelled separately from Engine BM25 hits. Both use the original Engine
`m:<pos>` reference; no App message-id mapping is invented.

The explicit text preview reads current model, thinking effort and tool chips
from the mounted composer through `useChatPreviewOptions`. Send and Preview reuse
`chatComposerOptions` and `chatHistoryOptions`; saved chats use adaptive history.
Preview includes saved conversation media but excludes unsent attachments, as
disclosed in its UI. Reading composer options does not issue requests or persist
another settings copy. An empty preview sends no synthetic user prompt.

- Saved disk KV caches remain in `Settings -> Chats & History -> Model Memory (Engine)`
  via `chatMemoryApi`. External-mode memory import/events (`sessions.import`) and
  model tool-use policy remain Phase D. Opening `ChatMemoryDialog`,
  `ChatConversationMemoryDialog`, or `ChatContextDiagnosticsDialog` loads no model automatically;
  only clicking `Run Preview` inside `ChatContextDiagnosticsDialog` invokes `context.preview`.
- `test/cep_notes.test.cjs` and `test/cep_conversation_context.test.cjs` cover
  actual adapter contracts. Integration proof records controlled rendered-panel
  race/failure/private-mode checks and isolated release-Engine read/write journeys.

## Compaction

`utils/compactChat.ts`: the model summarizes the chat (a non-streaming completion with
`temporary_chat: "lite"`, thinking off, no tools) and a `compaction` card holding the summary is
added to the chat (`CompactionCard` from `@cluaiz/ui/chat`, expandable). The card names the messages the summary was
written from by id (`compaction.covers`; an earlier card's id stands for what that card covered). `covers` holds exactly what the summary request was built from (`historyIds` in `utils/chatRequest.ts`): a message the request left out, such as a failed prompt, is not covered and is sent after the summary where a send keeps it (before, it was named in `covers` and never reached the model again). `buildChatHistory`
sends the summary of the newest finished card, then every message the card does not cover, in chat order, wherever
the card sits: a message sent while the summary was written comes before the card in the Engine (the card is saved
when it finishes) and is still sent, live and after a reload. A card saved before `covers` existed covers the messages
above it, as before. The covered messages stay visible but are no longer sent. It runs from
"Compact now" in the context popover, or on its own when an answer leaves the context
`AUTO_COMPACT_PERCENT` (80%) full and at least 4 messages came after the last compaction
(`ChatWorkspace`). A failed compaction leaves the full conversation in use, and "Compact now" can try again at once (a failed card does not count for it; before, the button stayed hidden until 2 new messages came); automatic compaction still waits for 4 new messages after a failed one, so it does not try after every answer. Only messages a summary is written from count as new (`messagesSinceCompaction`): failed turns and stopped empty answers are never covered, and counting them started one automatic compaction after another in a full chat with 4 of them (49 model requests in 0.7 s with a stand-in model). What is sent is chosen from the whole chat before the covered messages are taken out, so an old unanswered prompt does not come back after a compaction.
The summary covers the whole chat (`historyMessages`), also the saved messages older than the loaded page of a
reopened chat; before, only the loaded page was summarized and the older messages were silently left out. When the
saved chat cannot be read, the card is taken away again, nothing is sent and the error shows as a toast
(`test/chat_compact.test.ts`). The card is added before the chat is read, so a message sent during that read comes
after the card and its answer streams into the newest message; before, the card landed last and the streamed answer
was cut to its first token. The card is found by its id each time it changes, never by a position: older pages read
or messages deleted while the summary is written once made the summary overwrite a saved user message. A deleted card
is not written again. The summary covers the messages above the card at the moment the chat was read; the cut is the card's place in the open chat, because a read of the whole saved chat (a chat whose page never loaded) lists a prompt or a half-written answer saved during the read before the unsaved card (before, that half answer was covered and its full text never sent). A compaction asked for while the chat streams an answer, or while a call's spoken answer is not logged yet (its temporary row, `store/chat/temporaryRow.ts`, also after a stop), does nothing; the check reads `streamingSessionId` from the store, and so does the chat view's `streamingHere`, because the view's own stream flag is lost when another view is opened during the answer (before, auto compaction could start on return and cut the answer). A compaction already running when an answer starts is safe: its card sits above that answer.
The summary request may take up to 5 minutes (`COMPACT_TIMEOUT_MS`): the HTTP client's 10-second default
cut every longer summary ("Request timed out after 10000ms", owner report 2026-11-29).

### The context panel (`ContextWindowPopover`)

The panel above the input shows how full the context is, what fills it and when the chat is compacted.

- **The right model.** The panel and the auto-compaction count against the model the chat runs on
  (`chatRequestModel`): a chosen provider (cloud) model, else the Engine's chat model. Before, the Engine's
  local model was asked for even when a cloud model answered, so a Gemini chat showed the local model's
  loaded 16k and "Safe VRAM". The Engine gives a provider model its provider's context size (agents
  telemetry, providers.json, else its default); the panel says which of the two it is.
- **No assumed sizes.** An unknown size shows "?" and switches automatic compaction off; before, 32k and
  128k were shown for any unknown model and counted against.
- **Compaction, as in Claude Code and Codex**: both summarise on their own near the context size and let the
  user compact earlier. Here: at `AUTO_COMPACT_PERCENT` (80%) after an answer with at least
  `MIN_AUTO_COMPACT` (4) new messages; "Compact now" shows only with at least `MIN_MANUAL_COMPACT` (2) new
  messages, the least a summary needs. The bar marks the 80% line.
- **Theme.** Segment colours are shades of the accent; rows with tools open with a chevron.

Tested 2026-11-29 (headless Chrome, test Engine on port 8011 with its own `CLUAIZ_HOME` and a fake
provider): a provider model saved with 1M shows `32 / 1M` and "Compacted on its own at 80% (819.2k)"; one
without a size shows 32k with the default note; no loaded local model shows `32 / ?` and compaction off;
dark and light themes.

## Chat top bar, settings window, approvals and live system

The chat pane is `ChatWindow` from `@cluaiz/ui/chat` (`ChatWorkspace.tsx`), the same component the SDK ships and
the showcase's Chat window page draws. ChatWindow draws the pane, the header (`ChatWindowHeader`), the
scroll-to-bottom button (`ChatScrollToBottomButton`), the composer area with the context ring
(`ChatContextRing`), and every message (`ChatWindowMessageView`). Since 2026-12-14 the App passes data and
callbacks only, no chat UI of its own (owner: the App and the SDK chat must be the same, A to Z):

- `hooks/useChatComposerProps.tsx`: the composer's data. Tools with their package logo as `icon_url` (the
  SDK `ToolIcon` draws them), the model's inputs
  (`modelInputs`), effort, thinking mode, approval mode, chat settings and the budget text from the stores,
  the offline line with Retry (`useEngineReconnect`: one press starts the Engine that the App's launcher gave; Resume Generating and Retry Request on a failed answer use the same start through its `ready`, and leave the answer as it is when the Engine does not start), the Engine microphone (`useVoiceInput`: dictation, voice turns,
  the shortcut), waiting approvals, "Add to chat" from other screens, and `onSend`, which serialises the staged
  files into the request. A message that `onSend` refuses comes back into the box with its chips and files (the SDK
  composer's `restore`); when its box is gone, `store/chat/useUnsentMessages.ts` hands it to the next one.
  `ChatWindow` keeps the box in one place from the empty chat to the first message, so words written meanwhile stay.
  `queueFor` names the open chat: when it changes, queued messages come back into the box and are not sent to the other chat.
  Only chips in the field send a skill or a file. Dictation, a voice turn and the pencil on a queued card keep the chips
  (quotes too): `fieldParts` turns their tags in the text into chips again.
  A prompt leaves the queue only when it goes out; when the box goes away, its queue goes the way of an unsent message.
  The SDK composer stages files, filters them by the model, keeps the queue while an
  answer streams, puts an edited message back in the field and draws the approval cards.
- `utils/messageEdit.ts`: whether the message in the box still is an edit. Sending an edit deletes the old message and
  what follows it, so it counts only in its own chat, by message id, and while no newer message of yours is behind it.
  A queued prompt (`queuedFor` in `onSend`'s extra) is always a new message.
- `store/ui/useVoiceLookStore.ts`: the look of the voice (style and colours), one for all chats, in this browser
  (`cluaiz_voice_look`). `useChatComposerProps` gives it to the call as `look` and `onLookChange`.
- `hooks/useVoiceCall.ts`: the composer's `call`. The round button is Call while the field is empty (text, or an
  attachment, makes it Send; an answer being written makes it Stop). A click checks what a call needs and the strip says
  the first thing that is missing (`utils/callRefusal.ts`), in this order: private chat, an Engine with `voice.*`
  (`api/engine/voice`), an installed chat model, installed speech-to-text and text-to-speech models, the microphone.
  What no setting can change comes first, and the microphone opens last, so nobody is asked for it in vain. A running
  call is shown only on the Engine's answer; the states are in `utils/callState.ts`, where an event that comes too late changes nothing.
  The open call, its recording, sound and texts are in `call/` ([README](call/README.md)).
  The agents that work beside a chat are in `jobs/` ([README](jobs/README.md)).
  Another chat or a private switch closes the strip. Offline, Call is off and the field shows the offline line. An
  extension chat has no Call. Dictation (the plain microphone) is unchanged and separate.
  Tests: `composer_slot.test.tsx`, `call_state.test.ts`, `call_refusal.test.ts` (17 cases; bundle as `chat_send.test.ts`, with
  `--jsx=automatic`). Browser, isolated Engine on port 8011 without `voice.*`: the strip says "Calls need a newer
  Engine", the box does not move, in Black and White.
- `hooks/useChatHeaderProps.tsx`: local and cloud models with their logos, picking one, the loaded model and
  Unload (`system.ps` every 4 s). The SDK header draws the picker, Unload, search, the "..." rows and the
  private toggle.
- `components/ModelChoice.tsx` with `hooks/useChatModelChoices.ts`: the same model list (Local and Cloud tabs,
  family groups, logos) as one form field, for screens that pick a model without changing the chat's model: the API
  Explorer and the automation steps (`ask`, `agent`). A cloud model's value is `<provider>/<model>`; with `typed` a
  row on top takes a model id the lists do not have (automation uses it). Before, the
  API Explorer had its own copy (`ApiModelPicker`) and automation a list of installed models only.
- `utils/toWindowMessage.ts`: a store message as a `ChatWindowMessage` (attachments with their text, tool calls,
  approvals, sources, thinking, model load with the installed model, retry), cached per message so a streaming
  answer does not redraw the others.
- `utils/chatRequest.ts`: the request history (`buildChatHistory`). The Engine logs chat messages by position and
  compares their text, so a message that moves is logged as edited. A failed plain-text prompt stays in place; a
  failed turn with an attachment is sent as its text parts only, so its position holds and the media is not sent
  again without Retry. A failed turn with media and no text is left out, because a provider can refuse an empty
  user message. Extension chats and compaction pass no main-chat option and leave every failed turn out.
- `hooks/useEngineSpeech.ts`: the Engine read-aloud as a hook (`useSpeechEngine`); the SDK sound bar is drawn
  from what it returns.

The dialogs AI Memory, Conversation Memory and Context Diagnostics are the SDK's (`panels` prop, data from
`useChatPanels`); their Engine contract types live in `@cluaiz/ui/chat` (`conversationMemory.types.ts`,
`contextDiagnostics.types.ts`) and `api/engine/chat` re-exports them. The storage rule dialog still goes in through
`overlay`. Extension chats have no top bar.

`ChatSettingsDialog` opens from "Chat settings" at the bottom of the input's + menu, and from the settings
icon in the effort popover. It uses the shared `Dialog`, `Slider`, `ToggleSwitch` and `AccordionGroup`:
Instructions (sent as the first system message), Creativity (temperature) and Answer length (max_tokens),
the thinking budget (an exact number of tokens, and the text written when it runs out; both are the saved
Engine settings the effort button uses, so they apply to every chat), and under Advanced top_p, top_k,
min_p, the three penalties and "Same answer every time" (a fixed seed). An untouched slider shows "Auto" and
is not sent, so the Engine's default applies. The effort level stays as the button in the input; the old
Effort entry of the + menu, its custom-token and budget-message fields, are now this window. An earlier side
panel with number boxes was replaced: the owner found it crowded and hard for a new user.

The approval button in the input (`ChatApprovalPicker`) sets this chat's `approval_mode`: As in Settings
(not sent), Ask every time (`strict`), Auto (`sandboxed`), Full access (`full_access`). The Engine
(`chat_security_mode`, commit 8906e9d4) never lets a chat be looser than the mode in Settings, so two chats or
two users on one Engine do not share it.

The Chat footer currently shows the context meter. The disabled `SystemStatusPopover` beside it
can show RAM and VRAM in percent, each GPU, and the loaded model's plan, from
`system.live` and `system.ps` every 2 s (`useLiveSystem`) in three modes: Always, While open (default),
Off. The popover shows the time the App last received a successful reading. That timestamp
describes the App response, since the Engine can return its startup RAM and VRAM sample on
later polls. Refreshing the actual hardware sample requires an Engine change.
The Engine reports no CPU or GPU use percent or its own RAM.

Checked on 2026-11-23 against the test Engine (port 8011) with Qwen3.5 0.8B: Creativity 0.5, an instruction
and "Ask every time" sent `{"approval_mode":"strict","temperature":0.5}` with the instruction as the first
system message; no console errors at 1440 px. Test: `node --test test/chat_controls.test.cjs`.

## Chat menu, search and export

The top bar's right side has the chat menu (ChatWindow's "..." rows, only in a chat with messages):
Search, Select messages (the existing selection mode), Export as Markdown or JSON (`utils/chatExport.ts`,
downloaded with the workspace `downloadFile`), Archive or Unarchive, and Delete chat (asks first).

Ctrl+F toggles search in an open chat with messages. Elsewhere the browser handles the shortcut.
The focused composer reserves Ctrl+D for holding the microphone open. Releasing
the key stops recording and sends the transcript to the draft.
For an organization viewer, the shared chat remains searchable and exportable.
The App hides the composer, Edit and Retry actions based on the saved session's
organization role. The Engine enforces read-only access.
While the App asks who the user is (at the start, a second time when the Engine was not ready for the first question, after
another key), the message box stays with its text and the cursor. These wait for the answer, and do nothing for a viewer: Send,
Retry and Resume Generating, a yes or no to a tool, a message to an agent in its profile, and effort, thinking mode and
budget text, which are settings of the Engine for all its chats. A failed first question counts as answered only when no second
one follows (`accessAnswered`). Send asks again after the words of a call or a recording, and a second Enter during a wait is
refused (`utils/sendOnce.ts`), or the message would go out twice. Edit, Delete and a new call, also by "Try again" of its note,
are not possible until then: a browser lets a page play sound only from the press itself, so a call cannot start later.
Approval mode and the chat's own settings change at once: they stay in the App until a message takes them along. Before, the box was taken out meanwhile, and what was
typed in it was lost. Alternative not taken: no pending state for the second question, because a viewer could send until it is answered.
Search opens in the top bar (ChatWindow's `ChatSearchField`), styled like the sidebar's "Search chats" field, with the filter
button inside it. Typing marks every match in the shown messages at once with the CSS Custom Highlight API
(`::highlight(chat-search)`), so message rendering is not changed. The filter menu (the shared `Dropdown`,
several at once) narrows to messages with images, documents, code (a ``` block), audio or video, bookmarked
ones, chosen reactions, or a date range (`Calendar` inside the `Dropdown`). ChatWindow shows only the matching
messages (the kinds come from `toWindowMessage`, `kinds`); Escape or the close button clears it. An earlier version
put search in a popup; the owner wanted it in the header, opened from the menu, so it changed.

Moving a chat to a project is not in the menu yet: the projects store is another task's work that is not
committed.

## Sources, spoken word and reply marks

- **Sources** (`SourcesList`, `utils/toolSources.ts`): under an answer, one fixed-height card (84px) per web
  page its tool calls returned. Any object with an http(s) `url` in a call's JSON result counts, so no tool
  name is listed; a result cut short still gives its complete `"url"` fields. The logo is the tool's
  `favicon` or the site's own `/favicon.ico` (no third-party icon service), with the first letter until it
  loads; a banner shows only when the tool gives `image`. The web-search plugin returns title, url and
  snippet only today, so no banners yet.
- **Spoken word** (`components/ui/speechHighlight.ts`): the answer inside `[data-speech-root]` is read as one
  text; each spoken sentence is searched after the previous one, and only its n-th word is marked, with the
  CSS Custom Highlight API. The old per-paragraph search marked repeated words ("the") in several places.
- **Reply mark** (`utils/textRange.ts`): the quoted text becomes one Range across bold, code and paragraph
  breaks and is marked for 2.2 seconds.
- **Selection popover** (`ChatSelectionTools.tsx`): Copy, and Ask. Ask puts the selected text into the
  composer as a quote chip at the caret (`insertQuote` on the composer handle), so a question can be written
  around it in the middle of a long draft. It looks like the rest of the text (no pill, no colour), cut to
  180px with "…", and is a link: underlined on hover, a click scrolls back to the message and marks the quoted
  text with the Reply mark above. On hover the file chip's card (`RichHoverCard`, above the quote, in a
  portal so the message list never covers it) shows "Quote from the chat", the whole quote and Open, which
  jumps back too. A small remove button floats over the quote's right end, so nothing moves. It is sent as
  `"quoted text"`. Rejected by the owner (2026-12-14): plain `"..."` text with no way back to the source; a
  coloured pill whose padding grew on hover and shifted the text; the hover card to the right; the Tooltip
  with its arrow tip. Reply is for a whole message and lives in the right-click menu. Both
  buttons clear the selection. The earlier Highlight button was removed by the owner (2026-12-14).
- **Bookmark**: one flag per answer (`isBookmarked` in the store). A turn is your question plus its answer,
  and the bookmark always belongs to the answer: your own messages have no Bookmark row, and the minimap
  card of a turn toggles its answer (owner, 2026-12-14). The answer menu's Bookmark row and the
  card's bookmark button toggle the same flag; bookmarked answers show a small badge and
  the search filter has "Bookmarked". It replaced Star (owner, 2026-12-14). The minimap used to keep its own
  bookmarks in localStorage; those were dropped so there is one bookmark list. Old `isStarred` values in
  saved chats are not read.

## Saving what an answer holds

`utils/saveAnswer.ts` saves the pages, drawings and documents of an answer when it ends, never when a chat is opened. The key is the
message id and the line of the block, so two windows save it once. A block that was still open counts only when the model ended by itself.
When the user asked with an item open, the first block of the same kind becomes a version of it. A temporary chat saves nothing.
An answer that ends while the App is closed is not saved by itself: its view has Save. `utils/openChatAt.ts` opens a chat (`origins/openChat.ts`) at one message.
Tested in `test/artifacts_save.test.ts`.

## Pending

| Item | Why it is open |
|---|---|
| The context meter counts covered messages | `syncSessionTokens` counts the text of every loaded message, covered ones included, so the meter stays high after a compaction and a full chat can be compacted again after 4 new messages. |
| Size of a compaction card's `covers` in very long chats | `covers` lists one id per message the summary was written from: about 78 KB for 2,000 messages and 780 KB for 20,000, and `messagesSinceCompaction` takes about 16 ms at 20,000 messages and runs while the chat draws (review measurement, 2026-12-23). A shorter form (the last covered id plus the ids left out) needs a rule for when that id is deleted, and old cards without `covers` must keep working; not built yet. |
| A failed turn with media and no text still moves later messages | When the request arrives, the Engine logs that turn at its position with empty text and its attachments. The next request leaves the turn out (`withoutMedia` in `utils/chatRequest.ts` returns nothing, because a provider can refuse an empty user message), so every later message moves up one place and the Engine logs them as `message.edited`. Keeping the position needs a user message the providers accept that still matches the logged empty text. |
