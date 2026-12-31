## Cluaiz App 0.2.0

**871 commits** from [`ddd62ddb`](https://github.com/cluaiz/cluaiz-app/commit/ddd62ddb) (2026-11-30) to [`a9407cf9`](https://github.com/cluaiz/cluaiz-app/commit/a9407cf9) (2026-12-31). Listed below are the 766 commits of what is in this release; click a hash to open it on GitHub.

[Changelog](https://github.com/cluaiz/cluaiz-app/blob/main/CHANGELOG.md) · [Compare app-v0.1.0...app-v0.2.0](https://github.com/cluaiz/cluaiz-app/compare/app-v0.1.0...app-v0.2.0)

### At a glance

| Kind | Commits |
|---|---:|
| New features | 272 |
| Fixes | 193 |
| Refactors, build, CI and cleanup | 199 |
| Docs | 69 |
| Tests | 33 |
| **Total** | **766** |

### Areas

| Area | New | Fixed | Updated |
|---|---:|---:|---:|
| [Chat](#chat) | 25 | 54 | 17 |
| [Voice and audio](#voice-and-audio) | 1 | 1 | 0 |
| [API explorer](#api-explorer) | 4 | 0 | 1 |
| [Models and catalogue](#models-and-catalogue) | 0 | 1 | 1 |
| [Toolkit and tools](#toolkit-and-tools) | 5 | 9 | 7 |
| [Workspace, files and editor](#workspace-files-and-editor) | 18 | 6 | 18 |
| [Settings and themes](#settings-and-themes) | 8 | 10 | 24 |
| [Automation](#automation) | 27 | 17 | 2 |
| [Layout, navigation and UI](#layout-navigation-and-ui) | 64 | 36 | 43 |
| [Desktop, Engine link and release](#desktop-engine-link-and-release) | 5 | 7 | 27 |
| [Other](#other) | 115 | 52 | 59 |
| [Docs](#docs) | | | 69 |
| [Tests](#tests) | | | 33 |

### Chat

**New**

- Split composer into attach, model, effort and tab parts; add project file pane, org drafts and dictation shortcut · [`5801d80f`](https://github.com/cluaiz/cluaiz-app/commit/5801d80f) · 2026-12-11
- WaitingIndicator options for dots, dot size and a seconds timer · [`d9b50442`](https://github.com/cluaiz/cluaiz-app/commit/d9b50442) · 2026-12-13
- Composer is one row with only + and Send, splits for more tools or long text · [`747703fa`](https://github.com/cluaiz/cluaiz-app/commit/747703fa) · 2026-12-13
- The App chat is the SDK ChatWindow end to end; the App passes data only · [`4e0c95e4`](https://github.com/cluaiz/cluaiz-app/commit/4e0c95e4) · 2026-12-14
- AI Memory, Conversation Memory and Context Diagnostics dialogs live in the SDK ChatWindow · [`53b00ed4`](https://github.com/cluaiz/cluaiz-app/commit/53b00ed4) · 2026-12-14
- States of a voice call · [`613b8d6f`](https://github.com/cluaiz/cluaiz-app/commit/613b8d6f) · 2026-12-23
- Say what is missing before a voice call · [`b3a11339`](https://github.com/cluaiz/cluaiz-app/commit/b3a11339) · 2026-12-23
- Call button and call strip in the chat · [`0763cb96`](https://github.com/cluaiz/cluaiz-app/commit/0763cb96) · 2026-12-23
- Open a voice call and say why the Engine refused it · [`5413f183`](https://github.com/cluaiz/cluaiz-app/commit/5413f183) · 2026-12-23
- Keep a voice call open, take it over after a reload and end it · [`573ba77f`](https://github.com/cluaiz/cluaiz-app/commit/573ba77f) · 2026-12-23
- Microphone and packets of a voice call · [`0a661a85`](https://github.com/cluaiz/cluaiz-app/commit/0a661a85) · 2026-12-23
- Talk in a voice call with the button or the dictation shortcut · [`414dfbe8`](https://github.com/cluaiz/cluaiz-app/commit/414dfbe8) · 2026-12-23
- Follow a turn of a voice call, play its answer and stop it · [`ac632c20`](https://github.com/cluaiz/cluaiz-app/commit/ac632c20) · 2026-12-23
- Show the spoken turns in the chat while they are written and save them once · [`c01cfbb6`](https://github.com/cluaiz/cluaiz-app/commit/c01cfbb6) · 2026-12-23
- Pause and resume a voice call, and typed messages in it · [`ecbda71e`](https://github.com/cluaiz/cluaiz-app/commit/ecbda71e) · 2026-12-23
- Real loudness in a voice call, and an ended call closes by itself · [`6467244f`](https://github.com/cluaiz/cluaiz-app/commit/6467244f) · 2026-12-23
- Attach screen pictures and recordings to a message · [`9adc6a33`](https://github.com/cluaiz/cluaiz-app/commit/9adc6a33) · 2026-12-25
- Show the agents that work beside a chat and their results · [`3cd9a191`](https://github.com/cluaiz/cluaiz-app/commit/3cd9a191) · 2026-12-25
- Open pages beside the chat and connect calls, agents and capture · [`039940c7`](https://github.com/cluaiz/cluaiz-app/commit/039940c7) · 2026-12-25
- Keep finished agents behind the agents button, one row for each agent · [`a6c941ab`](https://github.com/cluaiz/cluaiz-app/commit/a6c941ab) · 2026-12-26
- A chat beside a page can know what it is about · [`217c7a84`](https://github.com/cluaiz/cluaiz-app/commit/217c7a84) · 2026-12-26
- Search and the day of old chats in the list beside a page · [`ca67de08`](https://github.com/cluaiz/cluaiz-app/commit/ca67de08) · 2026-12-26
- A voice call says that it waits for the model · [`4bde9906`](https://github.com/cluaiz/cluaiz-app/commit/4bde9906) · 2026-12-27
- The Chats list has a tab for each place chats come from, and a click opens a chat where it belongs · [`3b9be153`](https://github.com/cluaiz/cluaiz-app/commit/3b9be153) · 2026-12-28
- The Chats list always has the Automation tab, and Automation shows what has run · [`aff1b17f`](https://github.com/cluaiz/cluaiz-app/commit/aff1b17f) · 2026-12-28

**Fixed**

- Support read-only swipe cards · [`f7197e78`](https://github.com/cluaiz/cluaiz-app/commit/f7197e78) · 2026-12-09
- Bring back the composer's hover glow, floating glow and focus ring · [`4b5e13db`](https://github.com/cluaiz/cluaiz-app/commit/4b5e13db) · 2026-12-13
- Model picker panel has no sideways scrollbar · [`e41e38e2`](https://github.com/cluaiz/cluaiz-app/commit/e41e38e2) · 2026-12-13
- One scroll logic in the SDK ChatWindow; select checkboxes and the empty model list match the App · [`a6f3f031`](https://github.com/cluaiz/cluaiz-app/commit/a6f3f031) · 2026-12-14
- Filter the chat list in the App, not with the kind field · [`d00859df`](https://github.com/cluaiz/cluaiz-app/commit/d00859df) · 2026-12-22
- A chat opened from the Chats list closes the code workspace · [`f5072526`](https://github.com/cluaiz/cluaiz-app/commit/f5072526) · 2026-12-22
- A failed attachment turn keeps its text position in the next request · [`a6d86d39`](https://github.com/cluaiz/cluaiz-app/commit/a6d86d39) · 2026-12-22
- A reopened long chat sends its whole history to the Engine · [`ea9dc6e4`](https://github.com/cluaiz/cluaiz-app/commit/ea9dc6e4) · 2026-12-22
- Retrying a failed save keeps the older messages of a reopened chat · [`2fab6a73`](https://github.com/cluaiz/cluaiz-app/commit/2fab6a73) · 2026-12-22
- A save retry never writes back a deleted or stale chat · [`c2f4e6f5`](https://github.com/cluaiz/cluaiz-app/commit/c2f4e6f5) · 2026-12-22
- Save retry redoes only the failed writes · [`13da747b`](https://github.com/cluaiz/cluaiz-app/commit/13da747b) · 2026-12-23
- Read the saved chat when its page never loaded · [`632c8f72`](https://github.com/cluaiz/cluaiz-app/commit/632c8f72) · 2026-12-23
- Save retry writes current content and survives address changes · [`7ef78bd4`](https://github.com/cluaiz/cluaiz-app/commit/7ef78bd4) · 2026-12-23
- Compaction and Context Diagnostics use the whole chat · [`0d0d8c4c`](https://github.com/cluaiz/cluaiz-app/commit/0d0d8c4c) · 2026-12-23
- Save retry writes its unsaved messages in one queued step · [`dcb9a2e8`](https://github.com/cluaiz/cluaiz-app/commit/dcb9a2e8) · 2026-12-23
- Every scroll up brings an older page · [`cf55f892`](https://github.com/cluaiz/cluaiz-app/commit/cf55f892) · 2026-12-23
- Compaction card is found by id and names the messages it covers · [`753d3fd3`](https://github.com/cluaiz/cluaiz-app/commit/753d3fd3) · 2026-12-23
- Older pages are joined by id and follow saves and deletes made meanwhile · [`f42dafc5`](https://github.com/cluaiz/cluaiz-app/commit/f42dafc5) · 2026-12-23
- Context Diagnostics reads the saved chat once per open chat · [`0c39aadd`](https://github.com/cluaiz/cluaiz-app/commit/0c39aadd) · 2026-12-23
- No compaction while the chat streams an answer · [`64001199`](https://github.com/cluaiz/cluaiz-app/commit/64001199) · 2026-12-23
- A compaction card covers only what its summary was written from · [`a431cf2e`](https://github.com/cluaiz/cluaiz-app/commit/a431cf2e) · 2026-12-23
- A compaction is cut at its card's place in the open chat · [`65a746f7`](https://github.com/cluaiz/cluaiz-app/commit/65a746f7) · 2026-12-23
- A scroll that misses the loaded messages reads the saved chat whole · [`55576eee`](https://github.com/cluaiz/cluaiz-app/commit/55576eee) · 2026-12-23
- An older page puts only older messages above the loaded ones · [`57b67876`](https://github.com/cluaiz/cluaiz-app/commit/57b67876) · 2026-12-23
- A new chat without an answer shows Call or Send, not Stop · [`973c8532`](https://github.com/cluaiz/cluaiz-app/commit/973c8532) · 2026-12-23
- Voice mode does not read the answer of a call aloud a second time · [`486996aa`](https://github.com/cluaiz/cluaiz-app/commit/486996aa) · 2026-12-23
- Automatic compaction no longer repeats in a chat with failed turns · [`5c5e1861`](https://github.com/cluaiz/cluaiz-app/commit/5c5e1861) · 2026-12-23
- A spoken answer that is not logged yet starts no compaction and saves no mark · [`33250136`](https://github.com/cluaiz/cluaiz-app/commit/33250136) · 2026-12-23
- A spoken turn waits for a slow chat model and shows its answer once · [`083a9332`](https://github.com/cluaiz/cluaiz-app/commit/083a9332) · 2026-12-23
- A call shows what the user did last after an outage, and Resume always works · [`ea565a31`](https://github.com/cluaiz/cluaiz-app/commit/ea565a31) · 2026-12-23
- A duplicated window asks before it takes a call over · [`83253368`](https://github.com/cluaiz/cluaiz-app/commit/83253368) · 2026-12-23
- A retry waits for spoken words like a typed message, and a long wait is said · [`5973ddd2`](https://github.com/cluaiz/cluaiz-app/commit/5973ddd2) · 2026-12-23
- A message that waits for spoken words goes into its own chat or stays in the field · [`4df50447`](https://github.com/cluaiz/cluaiz-app/commit/4df50447) · 2026-12-23
- A reloaded page ends its own call only, and an outage keeps the shown answer · [`b41f897c`](https://github.com/cluaiz/cluaiz-app/commit/b41f897c) · 2026-12-23
- A message that was not sent reaches the next message box · [`3fb8c6cc`](https://github.com/cluaiz/cluaiz-app/commit/3fb8c6cc) · 2026-12-23
- An edit deletes only in its own chat, and a queued prompt is never the edit · [`fbe286f4`](https://github.com/cluaiz/cluaiz-app/commit/fbe286f4) · 2026-12-23
- A queued prompt is never sent to another chat and never lost · [`fee874ec`](https://github.com/cluaiz/cluaiz-app/commit/fee874ec) · 2026-12-23
- A call uses the chat's own model, also one in the cloud · [`1c63003c`](https://github.com/cluaiz/cluaiz-app/commit/1c63003c) · 2026-12-23
- Show the compaction summary as Markdown · [`fbe46eba`](https://github.com/cluaiz/cluaiz-app/commit/fbe46eba) · 2026-12-23
- Save each answer by its id and store the first question once · [`21e30e4e`](https://github.com/cluaiz/cluaiz-app/commit/21e30e4e) · 2026-12-25
- The microphone button closes when recording cannot start · [`a51ed683`](https://github.com/cluaiz/cluaiz-app/commit/a51ed683) · 2026-12-26
- A code block named like a part of every object is drawn as code · [`c8a7a862`](https://github.com/cluaiz/cluaiz-app/commit/c8a7a862) · 2026-12-27
- Name the Store where a cloud model is missing · [`4985d01b`](https://github.com/cluaiz/cluaiz-app/commit/4985d01b) · 2026-12-27
- Talking again before the answer is heard no longer throws the answer away · [`941c7374`](https://github.com/cluaiz/cluaiz-app/commit/941c7374) · 2026-12-27
- A chat that was never opened is no longer saved as empty, which hid it from the list · [`48a136a0`](https://github.com/cluaiz/cluaiz-app/commit/48a136a0) · 2026-12-28
- The chat list beside a page holds only the chats of that section, the same ones as its tab in the Chats list · [`fc9fae60`](https://github.com/cluaiz/cluaiz-app/commit/fc9fae60) · 2026-12-28
- Sent words outlive an App that closes before the Engine has saved them · [`64bc03c6`](https://github.com/cluaiz/cluaiz-app/commit/64bc03c6) · 2026-12-28
- A voice call always says that it waits for the model · [`7a2c1e7c`](https://github.com/cluaiz/cluaiz-app/commit/7a2c1e7c) · 2026-12-30
- A stopped or failed first answer leaves a named chat · [`7553388b`](https://github.com/cluaiz/cluaiz-app/commit/7553388b) · 2026-12-30
- A voice call uses the installed speech models when none is chosen · [`ad7ffad4`](https://github.com/cluaiz/cluaiz-app/commit/ad7ffad4) · 2026-12-30
- The header names the model that answers when none was chosen · [`cd8e4a0f`](https://github.com/cluaiz/cluaiz-app/commit/cd8e4a0f) · 2026-12-30
- A voice call uses an installed chat model when none is chosen · [`864057b8`](https://github.com/cluaiz/cluaiz-app/commit/864057b8) · 2026-12-30
- A voice is not offered as a chat model · [`f55537ef`](https://github.com/cluaiz/cluaiz-app/commit/f55537ef) · 2026-12-30
- The chat list is read again after a key is given · [`80ff2d7c`](https://github.com/cluaiz/cluaiz-app/commit/80ff2d7c) · 2026-12-31

**Updated**

- Import icons by name from the SDK · [`963db771`](https://github.com/cluaiz/cluaiz-app/commit/963db771) · 2026-12-11
- Use SDK controls in composer, attach menu and approval parts · [`307d1a76`](https://github.com/cluaiz/cluaiz-app/commit/307d1a76) · 2026-12-11
- Use SDK controls in message, picker, popover and card parts · [`00a62eb8`](https://github.com/cluaiz/cluaiz-app/commit/00a62eb8) · 2026-12-11
- Use theme tokens instead of hex colours · [`21ba90be`](https://github.com/cluaiz/cluaiz-app/commit/21ba90be) · 2026-12-11
- Use bare SDK Input and TextArea for chat fields · [`fb3977b3`](https://github.com/cluaiz/cluaiz-app/commit/fb3977b3) · 2026-12-11
- Use --radius-md and --radius-lg tokens · [`9ef79ccf`](https://github.com/cluaiz/cluaiz-app/commit/9ef79ccf) · 2026-12-13
- ComposerFrame uses --radius-lg and glows only during voice input · [`6910bf7a`](https://github.com/cluaiz/cluaiz-app/commit/6910bf7a) · 2026-12-13
- Move the user message bubble into @cluaiz/ui/chat as UserMessageBubble · [`69bb367d`](https://github.com/cluaiz/cluaiz-app/commit/69bb367d) · 2026-12-13
- Move the answer frame, text block and telemetry footer into @cluaiz/ui/chat · [`3285477e`](https://github.com/cluaiz/cluaiz-app/commit/3285477e) · 2026-12-13
- Move the prompt field, toolbar, attach and send buttons into @cluaiz/ui/chat · [`d7b9d28e`](https://github.com/cluaiz/cluaiz-app/commit/d7b9d28e) · 2026-12-13
- Move the composer's menus, pickers and layout into @cluaiz/ui/chat · [`40b6c864`](https://github.com/cluaiz/cluaiz-app/commit/40b6c864) · 2026-12-13
- Move the thinking card, tool call accordion and sources list into @cluaiz/ui/chat · [`21c4bdd8`](https://github.com/cluaiz/cluaiz-app/commit/21c4bdd8) · 2026-12-13
- The App chat pane renders @cluaiz/ui ChatWindow · [`bd0c72d7`](https://github.com/cluaiz/cluaiz-app/commit/bd0c72d7) · 2026-12-13
- The App's message list is the ChatWindow list · [`0a29f095`](https://github.com/cluaiz/cluaiz-app/commit/0a29f095) · 2026-12-13
- App chat hands right-click menus, text selection and selection mode to the SDK ChatWindow · [`d0c32443`](https://github.com/cluaiz/cluaiz-app/commit/d0c32443) · 2026-12-13
- Read only the older messages of a reopened chat, once, for requests · [`f30d2db8`](https://github.com/cluaiz/cluaiz-app/commit/f30d2db8) · 2026-12-22
- The line over the message box in a call has the color of the texts below it · [`9e4f2d9e`](https://github.com/cluaiz/cluaiz-app/commit/9e4f2d9e) · 2026-12-27

### Voice and audio

**New**

- Hands-free calls that tell speech from noise and mark the spoken word · [`beddf234`](https://github.com/cluaiz/cluaiz-app/commit/beddf234) · 2026-12-25

**Fixed**

- Serialize the Engine speech request contract · [`1e226b81`](https://github.com/cluaiz/cluaiz-app/commit/1e226b81) · 2026-12-08

### API explorer

**New**

- Align Engine API clients with lowercase enums, session cache, health queue and tools.uninstall · [`aacf6bb3`](https://github.com/cluaiz/cluaiz-app/commit/aacf6bb3) · 2026-12-11
- Project HTTPS connections adapter · [`0ba9a123`](https://github.com/cluaiz/cluaiz-app/commit/0ba9a123) · 2026-12-22
- Methods of an open voice call · [`c78f4eb8`](https://github.com/cluaiz/cluaiz-app/commit/c78f4eb8) · 2026-12-23
- Facts of any project are read and changed in its own folder, and a confirmed suggestion of a project is accepted · [`393098c9`](https://github.com/cluaiz/cluaiz-app/commit/393098c9) · 2026-12-28

**Updated**

- Import icons by name from the SDK · [`e01517a9`](https://github.com/cluaiz/cluaiz-app/commit/e01517a9) · 2026-12-11

### Models and catalogue

**Fixed**

- Use flat GGUF settings contract · [`e3c85eb6`](https://github.com/cluaiz/cluaiz-app/commit/e3c85eb6) · 2026-12-08

**Updated**

- Model and provider pages open under a PageBar · [`fd130239`](https://github.com/cluaiz/cluaiz-app/commit/fd130239) · 2026-12-22

### Toolkit and tools

**New**

- Ai.stream carries a checked conversation (history, images, settings) · [`5282a39e`](https://github.com/cluaiz/cluaiz-app/commit/5282a39e) · 2026-12-14
- Add dev preview auto-sync file watcher · [`8a796e07`](https://github.com/cluaiz/cluaiz-app/commit/8a796e07) · 2026-12-23
- One store page for apps, models, plugins, skills and connectors · [`a6213702`](https://github.com/cluaiz/cluaiz-app/commit/a6213702) · 2026-12-26
- Model tasks and tool tasks as hooks of their own · [`9a515840`](https://github.com/cluaiz/cluaiz-app/commit/9a515840) · 2026-12-27
- Model and family pages without the old catalogue around them · [`ae8c6733`](https://github.com/cluaiz/cluaiz-app/commit/ae8c6733) · 2026-12-27

**Fixed**

- Show only the SDK showcase sidebar in App Studio · [`0d4c3292`](https://github.com/cluaiz/cluaiz-app/commit/0d4c3292) · 2026-12-11
- Show the SDK component list in the App main sidebar · [`955d205f`](https://github.com/cluaiz/cluaiz-app/commit/955d205f) · 2026-12-12
- Make the SDK component list scroll · [`4308125e`](https://github.com/cluaiz/cluaiz-app/commit/4308125e) · 2026-12-12
- App Studio shows create steps that work · [`02e6a897`](https://github.com/cluaiz/cluaiz-app/commit/02e6a897) · 2026-12-22
- Create tab imports the create steps as a module import · [`bf8cf34e`](https://github.com/cluaiz/cluaiz-app/commit/bf8cf34e) · 2026-12-22
- Create steps make the packs folder even when it exists · [`642d887d`](https://github.com/cluaiz/cluaiz-app/commit/642d887d) · 2026-12-23
- The Store names every installed model, says when the Engine does not answer, and leaves an open model page from the rail · [`a98f159a`](https://github.com/cluaiz/cluaiz-app/commit/a98f159a) · 2026-12-27
- The button of the Project app reads Open like the others, and one model is not 1 models · [`f38a94a5`](https://github.com/cluaiz/cluaiz-app/commit/f38a94a5) · 2026-12-27
- A model family can be opened with the keyboard · [`acb225e3`](https://github.com/cluaiz/cluaiz-app/commit/acb225e3) · 2026-12-27

**Updated**

- Import icons by name from the SDK · [`951bf7be`](https://github.com/cluaiz/cluaiz-app/commit/951bf7be) · 2026-12-11
- Use SDK controls in App Studio tabs · [`493ee2d9`](https://github.com/cluaiz/cluaiz-app/commit/493ee2d9) · 2026-12-11
- Use SDK controls in catalogue, cloud model and toolkit parts · [`4baec703`](https://github.com/cluaiz/cluaiz-app/commit/4baec703) · 2026-12-11
- Use --radius-md and --radius-lg tokens · [`107c0d08`](https://github.com/cluaiz/cluaiz-app/commit/107c0d08) · 2026-12-13
- A bundled app has one name · [`176d9236`](https://github.com/cluaiz/cluaiz-app/commit/176d9236) · 2026-12-26
- Mark the workspaces that are built into Cluaiz · [`e3d8be24`](https://github.com/cluaiz/cluaiz-app/commit/e3d8be24) · 2026-12-27
- Remove view helpers nothing uses, hide notes at the top of a package README · [`22444f95`](https://github.com/cluaiz/cluaiz-app/commit/22444f95) · 2026-12-27

### Workspace, files and editor

**New**

- Zoom images at the pointer and drag at any zoom · [`990c6f7b`](https://github.com/cluaiz/cluaiz-app/commit/990c6f7b) · 2026-12-22
- Preview and Code icon toggles in the Markdown file bar · [`e717cc9d`](https://github.com/cluaiz/cluaiz-app/commit/e717cc9d) · 2026-12-22
- Back arrow in the folder path and kept scroll place · [`6d9b15f4`](https://github.com/cluaiz/cluaiz-app/commit/6d9b15f4) · 2026-12-22
- Save and use a project's API key without changing the open workspace for long · [`73a41e52`](https://github.com/cluaiz/cluaiz-app/commit/73a41e52) · 2026-12-23
- Call the Work section Projects and give it a folder icon · [`93801401`](https://github.com/cluaiz/cluaiz-app/commit/93801401) · 2026-12-23
- Keep the pages, drawings and documents of an answer, and list them beside the sent files · [`97b43348`](https://github.com/cluaiz/cluaiz-app/commit/97b43348) · 2026-12-26
- Read a page as a still copy that can run and load nothing, and the first lines of a text · [`66eaf611`](https://github.com/cluaiz/cluaiz-app/commit/66eaf611) · 2026-12-28
- Cards show what is in them, larger, with their name, kind, time and who they are from · [`e77cf430`](https://github.com/cluaiz/cluaiz-app/commit/e77cf430) · 2026-12-28
- Tabs for websites and apps, documents, pictures and data, only where there are some, and an empty page that says what to do · [`78e947af`](https://github.com/cluaiz/cluaiz-app/commit/78e947af) · 2026-12-28
- An opened page shows its last list at once and reads it again behind it · [`33afeff8`](https://github.com/cluaiz/cluaiz-app/commit/33afeff8) · 2026-12-28
- The Library has no side panel, only the icon rail and the page · [`9bfc3542`](https://github.com/cluaiz/cluaiz-app/commit/9bfc3542) · 2026-12-28
- A list without a frame, the tabs of the SDK, and Show in folder in place of Download on the desktop · [`57c8f8d8`](https://github.com/cluaiz/cluaiz-app/commit/57c8f8d8) · 2026-12-28
- A CSV or Excel file opens as a table and a PDF as its pages · [`26570987`](https://github.com/cluaiz/cluaiz-app/commit/26570987) · 2026-12-28
- The Artifacts page shows websites and apps first, and where each item comes from and lies · [`2cf99587`](https://github.com/cluaiz/cluaiz-app/commit/2cf99587) · 2026-12-29
- An item that opens fills its place with the shape of what comes, and videos and sounds play · [`c2333648`](https://github.com/cluaiz/cluaiz-app/commit/c2333648) · 2026-12-29
- Read used space and the delete choice from the Engine · [`0a2b9fe3`](https://github.com/cluaiz/cluaiz-app/commit/0a2b9fe3) · 2026-12-29
- Redesign Settings > Storage across all three tabs and themes · [`663b3ab0`](https://github.com/cluaiz/cluaiz-app/commit/663b3ab0) · 2026-12-29
- Artifacts of Engine 0.4.0, deleted to the bin or permanently, always asked first · [`2b9a8acc`](https://github.com/cluaiz/cluaiz-app/commit/2b9a8acc) · 2026-12-30

**Fixed**

- Take sent sound and video out of their message, and never call a file removed that is still there · [`55c7163d`](https://github.com/cluaiz/cluaiz-app/commit/55c7163d) · 2026-12-27
- The Library opens alone, the code workspace stands only beside the chat · [`2c89cac4`](https://github.com/cluaiz/cluaiz-app/commit/2c89cac4) · 2026-12-28
- A card asks again when its preview could not be read, says so when it stays unread, and shows the first rows of a table · [`54f25c36`](https://github.com/cluaiz/cluaiz-app/commit/54f25c36) · 2026-12-28
- An open picture is shown as a picture, without the word about what a page can send · [`13a7e74f`](https://github.com/cluaiz/cluaiz-app/commit/13a7e74f) · 2026-12-28
- The title counts projects, not collections · [`317482d5`](https://github.com/cluaiz/cluaiz-app/commit/317482d5) · 2026-12-30
- A phone counts the projects before their page was opened · [`7db748f2`](https://github.com/cluaiz/cluaiz-app/commit/7db748f2) · 2026-12-30

**Updated**

- Add named notebook icon exports · [`8d5d5f1a`](https://github.com/cluaiz/cluaiz-app/commit/8d5d5f1a) · 2026-12-11
- Import component icons by name · [`c40ce9d2`](https://github.com/cluaiz/cluaiz-app/commit/c40ce9d2) · 2026-12-11
- Import disk, editor and hub icons by name · [`74356f6b`](https://github.com/cluaiz/cluaiz-app/commit/74356f6b) · 2026-12-11
- Import icons by name from the SDK · [`8c70c779`](https://github.com/cluaiz/cluaiz-app/commit/8c70c779) · 2026-12-11
- Use SDK Button in AssetPreviewModal · [`09b35054`](https://github.com/cluaiz/cluaiz-app/commit/09b35054) · 2026-12-11
- Use SDK Button in LibraryAssetParts · [`7f27188f`](https://github.com/cluaiz/cluaiz-app/commit/7f27188f) · 2026-12-11
- Use SDK Button in LibraryHub · [`74aef41e`](https://github.com/cluaiz/cluaiz-app/commit/74aef41e) · 2026-12-11
- Use theme tokens instead of hex colours · [`470c5b52`](https://github.com/cluaiz/cluaiz-app/commit/470c5b52) · 2026-12-11
- Import icons by name from the SDK · [`b2a542e5`](https://github.com/cluaiz/cluaiz-app/commit/b2a542e5) · 2026-12-11
- Use SDK controls in hub, modals and list parts · [`ad5330e3`](https://github.com/cluaiz/cluaiz-app/commit/ad5330e3) · 2026-12-11
- Use SDK controls in cards, sidebar and disk folders · [`fcc4fd20`](https://github.com/cluaiz/cluaiz-app/commit/fcc4fd20) · 2026-12-11
- Use SDK controls in NotebookRichEditor · [`508349f9`](https://github.com/cluaiz/cluaiz-app/commit/508349f9) · 2026-12-11
- Use bare SDK Input and TextArea for inline edits · [`3c876a27`](https://github.com/cluaiz/cluaiz-app/commit/3c876a27) · 2026-12-11
- Use the SDK icon and emoji picker for project icons · [`3020243f`](https://github.com/cluaiz/cluaiz-app/commit/3020243f) · 2026-12-12
- Use --radius-md and --radius-lg tokens · [`bc6bc0a1`](https://github.com/cluaiz/cluaiz-app/commit/bc6bc0a1) · 2026-12-13
- Use --radius-md and --radius-lg tokens · [`f36020be`](https://github.com/cluaiz/cluaiz-app/commit/f36020be) · 2026-12-13
- Use --radius-md and --radius-lg tokens · [`31af6998`](https://github.com/cluaiz/cluaiz-app/commit/31af6998) · 2026-12-13
- Work pages use the SDK BackButton and PageBar · [`fdd94f7c`](https://github.com/cluaiz/cluaiz-app/commit/fdd94f7c) · 2026-12-22

### Settings and themes

**New**

- Add API security, access log, Engine contract and storage database settings · [`bfbff5bd`](https://github.com/cluaiz/cluaiz-app/commit/bfbff5bd) · 2026-12-11
- Each theme card has an any-colour dot that opens the SDK colour picker · [`2e4cf032`](https://github.com/cluaiz/cluaiz-app/commit/2e4cf032) · 2026-12-14
- Four dark and four light colour families; each dot sets background and accent together · [`c8f9608e`](https://github.com/cluaiz/cluaiz-app/commit/c8f9608e) · 2026-12-14
- A read keeps its last answer · [`49a3453d`](https://github.com/cluaiz/cluaiz-app/commit/49a3453d) · 2026-12-28
- A custom theme has a background and a brand colour, each chosen alone · [`55d8be20`](https://github.com/cluaiz/cluaiz-app/commit/55d8be20) · 2026-12-29
- Show used space and choose how things are deleted · [`24351fb5`](https://github.com/cluaiz/cluaiz-app/commit/24351fb5) · 2026-12-29
- Show every storage section with an Engine that does not count yet · [`b34fb039`](https://github.com/cluaiz/cluaiz-app/commit/b34fb039) · 2026-12-29
- Ask before every delete and say whether it goes to the bin or is permanent · [`bf852ae3`](https://github.com/cluaiz/cluaiz-app/commit/bf852ae3) · 2026-12-29

**Fixed**

- Remove retired Engine toggles · [`b712739e`](https://github.com/cluaiz/cluaiz-app/commit/b712739e) · 2026-12-07
- Accent only where it belongs; selected rows keep the hover look · [`8953eac3`](https://github.com/cluaiz/cluaiz-app/commit/8953eac3) · 2026-12-14
- Muted family accents; picker quick colours are theme shades, not status red and yellow · [`3dd519dc`](https://github.com/cluaiz/cluaiz-app/commit/3dd519dc) · 2026-12-14
- Family backgrounds are near-neutral black and white with only a hint of the colour · [`12d31c97`](https://github.com/cluaiz/cluaiz-app/commit/12d31c97) · 2026-12-14
- Larger theme card dots with a divider before the colour picker dot · [`acfe1239`](https://github.com/cluaiz/cluaiz-app/commit/acfe1239) · 2026-12-14
- Theme dots sit in a row under the card picture so they fit narrow cards · [`38764809`](https://github.com/cluaiz/cluaiz-app/commit/38764809) · 2026-12-14
- Give muted text a contrast of 4.5 to 1 in every light theme · [`6b434657`](https://github.com/cluaiz/cluaiz-app/commit/6b434657) · 2026-12-26
- What a key is stands above the short list · [`bc102827`](https://github.com/cluaiz/cluaiz-app/commit/bc102827) · 2026-12-28
- The task list scrolls in its own box, running tasks first · [`ed78fe7b`](https://github.com/cluaiz/cluaiz-app/commit/ed78fe7b) · 2026-12-30
- Load Model is readable on light themes, no focus ring around the window · [`36e8bc9a`](https://github.com/cluaiz/cluaiz-app/commit/36e8bc9a) · 2026-12-30

**Updated**

- Use SDK controls in auth token and port modals · [`097545b1`](https://github.com/cluaiz/cluaiz-app/commit/097545b1) · 2026-12-11
- Use SDK Button and Input in offline guard, storage and voice settings · [`b3a79c74`](https://github.com/cluaiz/cluaiz-app/commit/b3a79c74) · 2026-12-11
- Use SDK SegmentedControl for the GGUF / ONNX switch · [`bbc5578c`](https://github.com/cluaiz/cluaiz-app/commit/bbc5578c) · 2026-12-11
- Use SDK Select in security and Engine contract forms · [`6d0e2533`](https://github.com/cluaiz/cluaiz-app/commit/6d0e2533) · 2026-12-11
- Use SDK Input for the STT language search · [`c135306d`](https://github.com/cluaiz/cluaiz-app/commit/c135306d) · 2026-12-11
- Drop style overrides using bare Button and iconSize · [`89384163`](https://github.com/cluaiz/cluaiz-app/commit/89384163) · 2026-12-11
- Use SDK SelectableCard for the port presets · [`a8b468a3`](https://github.com/cluaiz/cluaiz-app/commit/a8b468a3) · 2026-12-11
- Use SDK controls in EngineSettings · [`ec83a33b`](https://github.com/cluaiz/cluaiz-app/commit/ec83a33b) · 2026-12-11
- Use SDK controls in ToolInspectorModal · [`4d80d696`](https://github.com/cluaiz/cluaiz-app/commit/4d80d696) · 2026-12-11
- Use SDK controls in SettingsOverlay · [`134ed35b`](https://github.com/cluaiz/cluaiz-app/commit/134ed35b) · 2026-12-11
- Use SDK controls in ModelInspectorModal · [`88829d00`](https://github.com/cluaiz/cluaiz-app/commit/88829d00) · 2026-12-11
- Use SDK controls in SecuritySettings · [`78d9ed05`](https://github.com/cluaiz/cluaiz-app/commit/78d9ed05) · 2026-12-11
- Use SDK controls in ToolsSettings · [`0f1633c9`](https://github.com/cluaiz/cluaiz-app/commit/0f1633c9) · 2026-12-11
- Use SDK controls in SharedComponents · [`1efbc34f`](https://github.com/cluaiz/cluaiz-app/commit/1efbc34f) · 2026-12-11
- Use SDK controls in SttLanguageSelector · [`76f29319`](https://github.com/cluaiz/cluaiz-app/commit/76f29319) · 2026-12-11
- Use SDK controls in ModelInfoCard · [`8b8282be`](https://github.com/cluaiz/cluaiz-app/commit/8b8282be) · 2026-12-11
- Use SDK controls in theme controls · [`931e3ca9`](https://github.com/cluaiz/cluaiz-app/commit/931e3ca9) · 2026-12-11
- Import icons by name from the SDK · [`548b99dc`](https://github.com/cluaiz/cluaiz-app/commit/548b99dc) · 2026-12-11
- Use new SDK pieces for remaining controls · [`92ae6b63`](https://github.com/cluaiz/cluaiz-app/commit/92ae6b63) · 2026-12-12
- Move the theme variable rules into a pure SDK function · [`54f19dcd`](https://github.com/cluaiz/cluaiz-app/commit/54f19dcd) · 2026-12-12
- AuthTokenModal uses PasswordInput · [`3cae12a9`](https://github.com/cluaiz/cluaiz-app/commit/3cae12a9) · 2026-12-13
- Use --radius-md and --radius-lg tokens · [`e640c550`](https://github.com/cluaiz/cluaiz-app/commit/e640c550) · 2026-12-13
- API keys and alerts in one shape · [`d5f8cf35`](https://github.com/cluaiz/cluaiz-app/commit/d5f8cf35) · 2026-12-28
- The key manager holds only what Settings uses · [`2a78d27a`](https://github.com/cluaiz/cluaiz-app/commit/2a78d27a) · 2026-12-29

### Automation

**New**

- The flow file keeps lines and steps no run reaches · [`e2d6129b`](https://github.com/cluaiz/cluaiz-app/commit/e2d6129b) · 2026-12-21
- Move, rename and forget steps in the flow file · [`b4b218f2`](https://github.com/cluaiz/cluaiz-app/commit/b4b218f2) · 2026-12-21
- Sticky notes in the flow file · [`1a9eb1c3`](https://github.com/cluaiz/cluaiz-app/commit/1a9eb1c3) · 2026-12-21
- Pinned outputs and a run up to one step · [`86e1c19d`](https://github.com/cluaiz/cluaiz-app/commit/86e1c19d) · 2026-12-21
- The names a step may read, for references typed in a setting · [`2192403b`](https://github.com/cluaiz/cluaiz-app/commit/2192403b) · 2026-12-21
- The Agents section and a canvas that works like n8n · [`a781ebd4`](https://github.com/cluaiz/cluaiz-app/commit/a781ebd4) · 2026-12-21
- Web and data nodes in the nodes panel · [`1b3b81ef`](https://github.com/cluaiz/cluaiz-app/commit/1b3b81ef) · 2026-12-22
- Own name and icon for each web node · [`02084947`](https://github.com/cluaiz/cluaiz-app/commit/02084947) · 2026-12-22
- Field rules for the web node forms · [`b2999ad7`](https://github.com/cluaiz/cluaiz-app/commit/b2999ad7) · 2026-12-22
- Run step in another project · [`f5cff4fd`](https://github.com/cluaiz/cluaiz-app/commit/f5cff4fd) · 2026-12-22
- Connections dialog and page · [`d8032cb3`](https://github.com/cluaiz/cluaiz-app/commit/d8032cb3) · 2026-12-22
- Sections for the web node forms · [`1facb55f`](https://github.com/cluaiz/cluaiz-app/commit/1facb55f) · 2026-12-22
- Approve or deny HTTP and database requests · [`d6a21a33`](https://github.com/cluaiz/cluaiz-app/commit/d6a21a33) · 2026-12-22
- Nodes and Chat tabs take the sidebar title row · [`683606fc`](https://github.com/cluaiz/cluaiz-app/commit/683606fc) · 2026-12-22
- Load older runs with the Engine's next cursor · [`e198391d`](https://github.com/cluaiz/cluaiz-app/commit/e198391d) · 2026-12-23
- Ask again when a folder leads to another place and show trigger notes · [`c603af2f`](https://github.com/cluaiz/cluaiz-app/commit/c603af2f) · 2026-12-25
- The Agents section shows Personal, one project or all places, and New asks first where an automation lives · [`676d02e8`](https://github.com/cluaiz/cluaiz-app/commit/676d02e8) · 2026-12-27
- Runs is a table with filters and details, and Activity is a tab in it with day, month, kind and search · [`211e3abf`](https://github.com/cluaiz/cluaiz-app/commit/211e3abf) · 2026-12-27
- Approvals say what a request will do and keep a history, and Connections choose a project and name the automations that use them · [`3cd24f77`](https://github.com/cluaiz/cluaiz-app/commit/3cd24f77) · 2026-12-27
- Overview begins with what needs you, and every count names its time and opens its list · [`95868662`](https://github.com/cluaiz/cluaiz-app/commit/95868662) · 2026-12-27
- Helper agents of every chat in one list, New makes one for a chat, and the pages fit a phone · [`87fd06c6`](https://github.com/cluaiz/cluaiz-app/commit/87fd06c6) · 2026-12-28
- A run names the chat that started it, and an automation the chats it has to do with · [`1c065ea9`](https://github.com/cluaiz/cluaiz-app/commit/1c065ea9) · 2026-12-28
- The list is grouped by Personal and project with their folders, in calmer rows · [`162a64c4`](https://github.com/cluaiz/cluaiz-app/commit/162a64c4) · 2026-12-28
- The Agents sidebar has Menu and Chat, and the open automation shows what its chat changes · [`5f31517e`](https://github.com/cluaiz/cluaiz-app/commit/5f31517e) · 2026-12-28
- The Chat side of Agents lists every automation that has run, with its last run and the chats its steps keep · [`78374091`](https://github.com/cluaiz/cluaiz-app/commit/78374091) · 2026-12-28
- The list of all places names the projects without automations, and is read again when something changed elsewhere · [`007277f6`](https://github.com/cluaiz/cluaiz-app/commit/007277f6) · 2026-12-28
- A chat names the automation a tool call ran or saved, and opens it in Agents · [`0a6c2c88`](https://github.com/cluaiz/cluaiz-app/commit/0a6c2c88) · 2026-12-28

**Fixed**

- Canvas slide moves at most about 60 px per frame · [`523499fe`](https://github.com/cluaiz/cluaiz-app/commit/523499fe) · 2026-12-22
- Personal lists only its own runs · [`3198dd8a`](https://github.com/cluaiz/cluaiz-app/commit/3198dd8a) · 2026-12-23
- An open editor keeps the project it was opened in · [`0459dc60`](https://github.com/cluaiz/cluaiz-app/commit/0459dc60) · 2026-12-23
- The editor follows the home in the address · [`2bb4128f`](https://github.com/cluaiz/cluaiz-app/commit/2bb4128f) · 2026-12-23
- Step panels use the editor's home · [`d764cfd9`](https://github.com/cluaiz/cluaiz-app/commit/d764cfd9) · 2026-12-23
- Run lists re-read every shown page from the newest · [`c5e2134f`](https://github.com/cluaiz/cluaiz-app/commit/c5e2134f) · 2026-12-23
- An automation in the address is looked up in its own home's list · [`911fca19`](https://github.com/cluaiz/cluaiz-app/commit/911fca19) · 2026-12-23
- Actions on a listed automation go to the home it was listed in · [`94dc1d86`](https://github.com/cluaiz/cluaiz-app/commit/94dc1d86) · 2026-12-23
- Run lists read in one call and go on through empty older-Engine pages · [`09765204`](https://github.com/cluaiz/cluaiz-app/commit/09765204) · 2026-12-23
- List and save an HTTP step's connections whichever project is open · [`a0261687`](https://github.com/cluaiz/cluaiz-app/commit/a0261687) · 2026-12-23
- An automation can be edited and saved on a phone · [`6c297f9a`](https://github.com/cluaiz/cluaiz-app/commit/6c297f9a) · 2026-12-27
- Closing the nodes list on a phone brings the canvas back · [`8f54b7c5`](https://github.com/cluaiz/cluaiz-app/commit/8f54b7c5) · 2026-12-27
- 40 px for a finger on every control of the canvas · [`ed58073a`](https://github.com/cluaiz/cluaiz-app/commit/ed58073a) · 2026-12-27
- A second tap on a model or tool of a card does not remove it · [`ef5ba748`](https://github.com/cluaiz/cluaiz-app/commit/ef5ba748) · 2026-12-27
- With a mouse the whole remove button of a card works · [`0963e8be`](https://github.com/cluaiz/cluaiz-app/commit/0963e8be) · 2026-12-27
- The automation list fits windows of 1024 px and phones, and icons of a result have their colour · [`60f319bf`](https://github.com/cluaiz/cluaiz-app/commit/60f319bf) · 2026-12-28
- Rows and headings of the Agents pages have rounded hover fills, inset in their box · [`e1aa83b0`](https://github.com/cluaiz/cluaiz-app/commit/e1aa83b0) · 2026-12-28

**Updated**

- Import icons by name from the SDK · [`a1468a38`](https://github.com/cluaiz/cluaiz-app/commit/a1468a38) · 2026-12-11
- Bars use the SDK BackButton and page-bar spacing · [`88b401bc`](https://github.com/cluaiz/cluaiz-app/commit/88b401bc) · 2026-12-22

### Layout, navigation and UI

**New**

- Split sidebar into icon rail, flyouts and Apps directory with chat grouping · [`a1b9cefc`](https://github.com/cluaiz/cluaiz-app/commit/a1b9cefc) · 2026-12-11
- Add Checkbox, portal dialogs, previewable context chips and calendar and tooltip updates · [`ec0e150f`](https://github.com/cluaiz/cluaiz-app/commit/ec0e150f) · 2026-12-11
- One toast system with every type, swipe and position on foundation tokens · [`d14d8bec`](https://github.com/cluaiz/cluaiz-app/commit/d14d8bec) · 2026-12-13
- One Tabs component with underline, pill, segment, sidebar and attached variants · [`3ad22d1f`](https://github.com/cluaiz/cluaiz-app/commit/3ad22d1f) · 2026-12-13
- Dropdown panel, rows and placement · [`f333d24b`](https://github.com/cluaiz/cluaiz-app/commit/f333d24b) · 2026-12-13
- One Dropdown for selects, filters, menus and panels · [`a6928dde`](https://github.com/cluaiz/cluaiz-app/commit/a6928dde) · 2026-12-13
- One Dialog for every modal, with size, tone, actions and dialog width tokens · [`9514edd2`](https://github.com/cluaiz/cluaiz-app/commit/9514edd2) · 2026-12-13
- One field box for Input, PasswordInput and TextArea · [`5a841fe0`](https://github.com/cluaiz/cluaiz-app/commit/5a841fe0) · 2026-12-13
- CloseButton and spinner options, surface look · [`e5ef7df8`](https://github.com/cluaiz/cluaiz-app/commit/e5ef7df8) · 2026-12-13
- Badge and Tag with six tones, variants, sizes, icon, dot and removable tags · [`972b750f`](https://github.com/cluaiz/cluaiz-app/commit/972b750f) · 2026-12-13
- Card variants, interactive and selected states, media and stat parts · [`6f876dd8`](https://github.com/cluaiz/cluaiz-app/commit/6f876dd8) · 2026-12-13
- Sidebar is resizable by default with the App sidebar's handle · [`2bf29cf6`](https://github.com/cluaiz/cluaiz-app/commit/2bf29cf6) · 2026-12-13
- Tabs track variant and More overflow menu for every row variant · [`26ed7c99`](https://github.com/cluaiz/cluaiz-app/commit/26ed7c99) · 2026-12-13
- One-row composer is a pill and eases back to the box radius when it splits · [`89c1c22d`](https://github.com/cluaiz/cluaiz-app/commit/89c1c22d) · 2026-12-13
- ChatWindowMessageView draws a message with files, thinking, tools, sources, telemetry and speaker · [`d500aace`](https://github.com/cluaiz/cluaiz-app/commit/d500aace) · 2026-12-13
- ChatWindowComposer, the full composer with + menu, approval, effort, voice and Send · [`65779118`](https://github.com/cluaiz/cluaiz-app/commit/65779118) · 2026-12-13
- ChatWindow, the App's chat window as one SDK component · [`33d0eabc`](https://github.com/cluaiz/cluaiz-app/commit/33d0eabc) · 2026-12-13
- App voice control (VoicePill) is the ChatWindow default · [`e45409dd`](https://github.com/cluaiz/cluaiz-app/commit/e45409dd) · 2026-12-13
- One composer shell for the App and ChatWindow · [`ecc986ab`](https://github.com/cluaiz/cluaiz-app/commit/ecc986ab) · 2026-12-13
- ChatWindow shows the audio deck and reads aloud with speechSynthesis · [`4b3b3850`](https://github.com/cluaiz/cluaiz-app/commit/4b3b3850) · 2026-12-13
- Header owns the Ctrl+F search shortcut and the side-pane toggle; App top bar passes props only · [`8ac76e7e`](https://github.com/cluaiz/cluaiz-app/commit/8ac76e7e) · 2026-12-13
- ChatWindow opens the message menu, chat menu, selection popover and selection bar itself, each behind a show* prop · [`ca5845f0`](https://github.com/cluaiz/cluaiz-app/commit/ca5845f0) · 2026-12-13
- Search-hit highlight moves into @cluaiz/ui (useChatSearchHighlight); ChatWindow marks hits behind showSearchHighlight · [`625b5605`](https://github.com/cluaiz/cluaiz-app/commit/625b5605) · 2026-12-13
- ChatWindow draws model load, tool approvals, compaction rows and user highlights from message data, behind showModelLoad, showApprovals, showCompaction · [`8db1f812`](https://github.com/cluaiz/cluaiz-app/commit/8db1f812) · 2026-12-13
- Engine offline line with Retry moves into @cluaiz/ui (ChatOfflineNotice); ChatWindow composer shows it through the offline prop · [`6d7dab02`](https://github.com/cluaiz/cluaiz-app/commit/6d7dab02) · 2026-12-13
- The context line opens its details popup by default (showContextDetails, contextDetails) · [`562b37c6`](https://github.com/cluaiz/cluaiz-app/commit/562b37c6) · 2026-12-14
- Message, chat and selection menus as item lists · [`fe21623c`](https://github.com/cluaiz/cluaiz-app/commit/fe21623c) · 2026-12-14
- + menu sections as an item list · [`d685c33d`](https://github.com/cluaiz/cluaiz-app/commit/d685c33d) · 2026-12-14
- Composer parts follow the show rule · [`34b626f5`](https://github.com/cluaiz/cluaiz-app/commit/34b626f5) · 2026-12-14
- Header and message parts follow the show rule · [`1d1ece63`](https://github.com/cluaiz/cluaiz-app/commit/1d1ece63) · 2026-12-14
- Own menus for user messages and answers · [`03d0e8b6`](https://github.com/cluaiz/cluaiz-app/commit/03d0e8b6) · 2026-12-14
- ChatWindow file picker control, private toggle on new chats, every prop in the showcase code · [`854b852b`](https://github.com/cluaiz/cluaiz-app/commit/854b852b) · 2026-12-14
- ChatWindow upload follows the model's inputs (types, size, info row); paste, text-only and tool logos · [`dac74445`](https://github.com/cluaiz/cluaiz-app/commit/dac74445) · 2026-12-14
- Bookmark replaces Star, Ask replaces selection Reply, Highlight removed · [`0fcd615f`](https://github.com/cluaiz/cluaiz-app/commit/0fcd615f) · 2026-12-14
- Bookmark the answer of a turn, Ask inserts a linked quote chip · [`c3716a13`](https://github.com/cluaiz/cluaiz-app/commit/c3716a13) · 2026-12-14
- Chat session, App stream, saved chat, dictation and export hooks live in the SDK · [`9271ea99`](https://github.com/cluaiz/cluaiz-app/commit/9271ea99) · 2026-12-14
- Built @cluaiz/ui/chat entry with inlined greeting and reaction animations · [`6840bb90`](https://github.com/cluaiz/cluaiz-app/commit/6840bb90) · 2026-12-14
- Animated icons take a hover, click or loop trigger; Search in the static set · [`1f5874c0`](https://github.com/cluaiz/cluaiz-app/commit/1f5874c0) · 2026-12-14
- A tool's icon comes from the tool (SDK ToolIcon) · [`e2014dcf`](https://github.com/cluaiz/cluaiz-app/commit/e2014dcf) · 2026-12-14
- The SDK colour picker replaces the browser's own · [`baf985b5`](https://github.com/cluaiz/cluaiz-app/commit/baf985b5) · 2026-12-14
- Section lists with actions, step chain, menu key caps and a "/" list · [`0829f49a`](https://github.com/cluaiz/cluaiz-app/commit/0829f49a) · 2026-12-21
- BackButton and PageBar for page and pane bars · [`4e651d17`](https://github.com/cluaiz/cluaiz-app/commit/4e651d17) · 2026-12-22
- Code block full view with maximize and a single bar · [`bd3f84b2`](https://github.com/cluaiz/cluaiz-app/commit/bd3f84b2) · 2026-12-22
- The composer's round button is Call while there is nothing to send · [`5ba5d9cd`](https://github.com/cluaiz/cluaiz-app/commit/5ba5d9cd) · 2026-12-23
- Voice call strip on top of the composer · [`3a16ecd5`](https://github.com/cluaiz/cluaiz-app/commit/3a16ecd5) · 2026-12-23
- Talk button and the call prop of ChatWindow · [`2caa786a`](https://github.com/cluaiz/cluaiz-app/commit/2caa786a) · 2026-12-23
- The voice call shows how loud it is, and tells screen readers its state · [`8c86808f`](https://github.com/cluaiz/cluaiz-app/commit/8c86808f) · 2026-12-23
- An icon in a TextArea, and one icon size in every field · [`2cd5decc`](https://github.com/cluaiz/cluaiz-app/commit/2cd5decc) · 2026-12-23
- Markdown from elsewhere loads no pictures and keeps its own links · [`e9aafcc5`](https://github.com/cluaiz/cluaiz-app/commit/e9aafcc5) · 2026-12-23
- Draw charts, diagrams and pages of an answer · [`fe1bbf47`](https://github.com/cluaiz/cluaiz-app/commit/fe1bbf47) · 2026-12-25
- Call stage, agent cards and recording previews in the chat window · [`c6ecffd2`](https://github.com/cluaiz/cluaiz-app/commit/c6ecffd2) · 2026-12-25
- Add bar lists and bar charts, and a placeholder that stays on focus · [`b092ae6e`](https://github.com/cluaiz/cluaiz-app/commit/b092ae6e) · 2026-12-26
- One sliding chat row for the App's chat list and lists of chats with people · [`765ca4a1`](https://github.com/cluaiz/cluaiz-app/commit/765ca4a1) · 2026-12-26
- Export a table as Excel, CSV or JSON with progress and cancel · [`29b6235f`](https://github.com/cluaiz/cluaiz-app/commit/29b6235f) · 2026-12-26
- Filter by period and show the place in a long table · [`d6fdaad2`](https://github.com/cluaiz/cluaiz-app/commit/d6fdaad2) · 2026-12-26
- Add static mail, message and building icons · [`d60557e6`](https://github.com/cluaiz/cluaiz-app/commit/d60557e6) · 2026-12-26
- A card grid the reader orders and sizes, a page strip and a small number table · [`0af18afa`](https://github.com/cluaiz/cluaiz-app/commit/0af18afa) · 2026-12-26
- Add the data table, board, people in chats, fact list and time line to the SDK · [`f60a40f7`](https://github.com/cluaiz/cluaiz-app/commit/f60a40f7) · 2026-12-26
- A bar for selected chats, one Tab stop for a chat list, and label words in the label dialog · [`8c581244`](https://github.com/cluaiz/cluaiz-app/commit/8c581244) · 2026-12-26
- Styles for tables and boards, badges with readable contrast, and their docs · [`d0f347b9`](https://github.com/cluaiz/cluaiz-app/commit/d0f347b9) · 2026-12-26
- A label can take a new name or colour in one step · [`4e5113f8`](https://github.com/cluaiz/cluaiz-app/commit/4e5113f8) · 2026-12-27
- Developer above Settings takes the place of the APIs and Apps buttons · [`67d83fcd`](https://github.com/cluaiz/cluaiz-app/commit/67d83fcd) · 2026-12-27
- Apps have their own icons in the left bar, and those that do not fit are behind a dots button · [`1deeffb8`](https://github.com/cluaiz/cluaiz-app/commit/1deeffb8) · 2026-12-28
- A month grid, calendar and input parts, and sharing a chat with a team · [`5ffdef5c`](https://github.com/cluaiz/cluaiz-app/commit/5ffdef5c) · 2026-12-29

**Fixed**

- One control radius and menus above the next Customize tile · [`228b7484`](https://github.com/cluaiz/cluaiz-app/commit/228b7484) · 2026-12-13
- Dropdown panel on --z-dropdown with --radius-lg and --space-1 · [`f2f3cd43`](https://github.com/cluaiz/cluaiz-app/commit/f2f3cd43) · 2026-12-13
- ChatWindow keeps the list at the bottom while content grows · [`f845c14d`](https://github.com/cluaiz/cluaiz-app/commit/f845c14d) · 2026-12-13
- Composer voice and Send never split the row · [`263c3dbc`](https://github.com/cluaiz/cluaiz-app/commit/263c3dbc) · 2026-12-13
- Press only on action buttons, keep the text selection under the popover, @ lists the tools · [`2fd933a9`](https://github.com/cluaiz/cluaiz-app/commit/2fd933a9) · 2026-12-14
- Scroll-to-bottom button shows one icon at a time · [`5998e559`](https://github.com/cluaiz/cluaiz-app/commit/5998e559) · 2026-12-14
- Ask quote is short plain linked text with a hover card · [`aea34d30`](https://github.com/cluaiz/cluaiz-app/commit/aea34d30) · 2026-12-14
- Ask quote shows the Tooltip above it on hover · [`034c7d42`](https://github.com/cluaiz/cluaiz-app/commit/034c7d42) · 2026-12-14
- Each ChatWindow keeps its own composer when two are on one page · [`cab95748`](https://github.com/cluaiz/cluaiz-app/commit/cab95748) · 2026-12-14
- The Ask quote shows the file chip's hover card above it · [`08004150`](https://github.com/cluaiz/cluaiz-app/commit/08004150) · 2026-12-14
- The file chip's hover card is portaled, so the message list never covers it in the composer · [`86202187`](https://github.com/cluaiz/cluaiz-app/commit/86202187) · 2026-12-14
- Two press sizes from variables only; static check in dropdown rows · [`4beec158`](https://github.com/cluaiz/cluaiz-app/commit/4beec158) · 2026-12-14
- Slider ticks run edge to edge in one dim colour and grow under the pointer · [`d5d084fb`](https://github.com/cluaiz/cluaiz-app/commit/d5d084fb) · 2026-12-14
- The slider handle opens around the label and value instead of crossing them · [`ff276ad0`](https://github.com/cluaiz/cluaiz-app/commit/ff276ad0) · 2026-12-14
- An icon button at the end of a field sits the same gap from top, right and bottom · [`7ba26d96`](https://github.com/cluaiz/cluaiz-app/commit/7ba26d96) · 2026-12-14
- The chat field's hint comes back after the text was deleted · [`69a85e1b`](https://github.com/cluaiz/cluaiz-app/commit/69a85e1b) · 2026-12-23
- Voice call keeps the keyboard focus, readable text in light themes, a name for the chat field · [`fcc2168f`](https://github.com/cluaiz/cluaiz-app/commit/fcc2168f) · 2026-12-23
- A refused message comes back whole and only what was sent is cleared · [`90ba74ed`](https://github.com/cluaiz/cluaiz-app/commit/90ba74ed) · 2026-12-23
- The message box stays the same one when the first message comes · [`1f033401`](https://github.com/cluaiz/cluaiz-app/commit/1f033401) · 2026-12-23
- Only skills whose chip is in the field are sent · [`d8846db8`](https://github.com/cluaiz/cluaiz-app/commit/d8846db8) · 2026-12-23
- Voice, dictation and the queue pencil keep the chips of the message box · [`aed5fe03`](https://github.com/cluaiz/cluaiz-app/commit/aed5fe03) · 2026-12-23
- Make the press animation light and keep it on real buttons · [`3c44435a`](https://github.com/cluaiz/cluaiz-app/commit/3c44435a) · 2026-12-26
- Keep the download icon still on hover · [`678f017b`](https://github.com/cluaiz/cluaiz-app/commit/678f017b) · 2026-12-26
- Draw animated icons at the token size in tabs, menus, badges and tags · [`0a5d35dd`](https://github.com/cluaiz/cluaiz-app/commit/0a5d35dd) · 2026-12-26
- Give the icons of the chat bars and icon buttons one size · [`1f0b1713`](https://github.com/cluaiz/cluaiz-app/commit/1f0b1713) · 2026-12-26
- Show a label without a colour as plain in the label dialog · [`eb06f9d2`](https://github.com/cluaiz/cluaiz-app/commit/eb06f9d2) · 2026-12-26
- One slid chat row is open at a time · [`1bcad60b`](https://github.com/cluaiz/cluaiz-app/commit/1bcad60b) · 2026-12-26
- Escape closes only the topmost layer · [`7012ab44`](https://github.com/cluaiz/cluaiz-app/commit/7012ab44) · 2026-12-26
- Bring a new card into sight, readable segment tabs, local time in CSV files · [`d9b30308`](https://github.com/cluaiz/cluaiz-app/commit/d9b30308) · 2026-12-26
- Red words on hold buttons and the selection bar can be read in every theme · [`56b84b89`](https://github.com/cluaiz/cluaiz-app/commit/56b84b89) · 2026-12-26
- A screen reader or voice control can use a hold button · [`2a5a8682`](https://github.com/cluaiz/cluaiz-app/commit/2a5a8682) · 2026-12-27
- The bar of a phone names the open extension · [`84045d37`](https://github.com/cluaiz/cluaiz-app/commit/84045d37) · 2026-12-26
- Show the menu of Agents on a phone, and open the chosen page · [`ac2df225`](https://github.com/cluaiz/cluaiz-app/commit/ac2df225) · 2026-12-27
- Numbered lists of an answer show their numbers · [`ea17c682`](https://github.com/cluaiz/cluaiz-app/commit/ea17c682) · 2026-12-27
- The chat window follows a move and a new size · [`c0b74c1b`](https://github.com/cluaiz/cluaiz-app/commit/c0b74c1b) · 2026-12-27
- The address of an API keeps its tab · [`c0d5098e`](https://github.com/cluaiz/cluaiz-app/commit/c0d5098e) · 2026-12-28

**Updated**

- Move the SDK components into @cluaiz/ui on the foundation tokens · [`157a8d95`](https://github.com/cluaiz/cluaiz-app/commit/157a8d95) · 2026-12-13
- Delete SegmentedControl, AttachedTab, ui-segmented and ui-tab styles and their pages · [`48767405`](https://github.com/cluaiz/cluaiz-app/commit/48767405) · 2026-12-13
- Remove the old dropdowns · [`97fc17ad`](https://github.com/cluaiz/cluaiz-app/commit/97fc17ad) · 2026-12-13
- The calendar is Dropdown content · [`ebcb7844`](https://github.com/cluaiz/cluaiz-app/commit/ebcb7844) · 2026-12-13
- One CodeEditor in @cluaiz/ui/code with a diff mode · [`5dec628d`](https://github.com/cluaiz/cluaiz-app/commit/5dec628d) · 2026-12-13
- Field box tokens replace the .ui-input border look · [`29ea5cc6`](https://github.com/cluaiz/cluaiz-app/commit/29ea5cc6) · 2026-12-13
- Chat category with the App's user message, speed line and waiting row · [`32ddc615`](https://github.com/cluaiz/cluaiz-app/commit/32ddc615) · 2026-12-13
- Move the App's chat input box into @cluaiz/ui/chat as ComposerFrame · [`b330717d`](https://github.com/cluaiz/cluaiz-app/commit/b330717d) · 2026-12-13
- Replace raw inputs in sidebar and showcase · [`ddb1f444`](https://github.com/cluaiz/cluaiz-app/commit/ddb1f444) · 2026-12-13
- CodeEditor language search uses Input and error badge uses --radius-sm · [`797eea8b`](https://github.com/cluaiz/cluaiz-app/commit/797eea8b) · 2026-12-13
- Remove unused chat and composer tokens from tokens.css and DESIGN.md · [`ba4c0f30`](https://github.com/cluaiz/cluaiz-app/commit/ba4c0f30) · 2026-12-13
- Use --radius-md and --radius-lg tokens in @cluaiz/ui · [`65faad0c`](https://github.com/cluaiz/cluaiz-app/commit/65faad0c) · 2026-12-13
- Move the SDK UI parts into @cluaiz/ui and remove packages/sdk · [`07738389`](https://github.com/cluaiz/cluaiz-app/commit/07738389) · 2026-12-13
- One radius and look for every floating surface · [`876d1b87`](https://github.com/cluaiz/cluaiz-app/commit/876d1b87) · 2026-12-13
- One radius for controls and surfaces, no border on an open field dropdown, no toggle shadow · [`a14d81e4`](https://github.com/cluaiz/cluaiz-app/commit/a14d81e4) · 2026-12-13
- Merge TypingDots into Spinner as variant dots; WaitingIndicator back to a label only · [`1b7086e5`](https://github.com/cluaiz/cluaiz-app/commit/1b7086e5) · 2026-12-13
- Plain dropdown search row, one trigger fill, one control height, panel keeps its minimum width so Align shows · [`d71b00b5`](https://github.com/cluaiz/cluaiz-app/commit/d71b00b5) · 2026-12-13
- Tabs track is a full pill at the md control height (40px) · [`f2c90093`](https://github.com/cluaiz/cluaiz-app/commit/f2c90093) · 2026-12-13
- Outer radius = inner radius + padding for the segment track and the Customize card · [`8a152311`](https://github.com/cluaiz/cluaiz-app/commit/8a152311) · 2026-12-13
- Move the chat search field and filter menu into ChatSearchField · [`8817af72`](https://github.com/cluaiz/cluaiz-app/commit/8817af72) · 2026-12-13
- ChatWindowHeader draws the App's chat top bar · [`48344293`](https://github.com/cluaiz/cluaiz-app/commit/48344293) · 2026-12-13
- Move the scroll-to-bottom button and context meter into @cluaiz/ui/chat · [`d8541e10`](https://github.com/cluaiz/cluaiz-app/commit/d8541e10) · 2026-12-13
- Attachment staging deck moves into @cluaiz/ui/chat · [`801caa4f`](https://github.com/cluaiz/cluaiz-app/commit/801caa4f) · 2026-12-13
- Composer edit, reply and queue cards move into @cluaiz/ui/chat · [`6a210d1d`](https://github.com/cluaiz/cluaiz-app/commit/6a210d1d) · 2026-12-13
- Chat settings dialog moves into @cluaiz/ui/chat · [`c88b21e1`](https://github.com/cluaiz/cluaiz-app/commit/c88b21e1) · 2026-12-13
- Context window panel moves into @cluaiz/ui/chat · [`1599bf0a`](https://github.com/cluaiz/cluaiz-app/commit/1599bf0a) · 2026-12-13
- Private chat greeting and toggle move into @cluaiz/ui/chat · [`8bd1d7a9`](https://github.com/cluaiz/cluaiz-app/commit/8bd1d7a9) · 2026-12-13
- Effort spark canvas moves into @cluaiz/ui/chat · [`47a9458a`](https://github.com/cluaiz/cluaiz-app/commit/47a9458a) · 2026-12-13
- The App's message bubble moves into @cluaiz/ui/chat · [`f0f436de`](https://github.com/cluaiz/cluaiz-app/commit/f0f436de) · 2026-12-13
- SDK message view and minimap are the App's · [`fa46e277`](https://github.com/cluaiz/cluaiz-app/commit/fa46e277) · 2026-12-13
- Edit, reply and queue cards join into one stack with no gap · [`b957a92b`](https://github.com/cluaiz/cluaiz-app/commit/b957a92b) · 2026-12-13
- Move the Read aloud sound bar into ChatAudioDeck · [`ce1c45ea`](https://github.com/cluaiz/cluaiz-app/commit/ce1c45ea) · 2026-12-13
- Message right-click menu, chat right-click menu, selection bar and selection popover move into @cluaiz/ui/chat · [`6d12eb61`](https://github.com/cluaiz/cluaiz-app/commit/6d12eb61) · 2026-12-13
- ModelLoadCard, PermissionApprovalCard, CompactionCard and the user text with highlights and file chips (ChatUserText) move into @cluaiz/ui/chat · [`17b5ce47`](https://github.com/cluaiz/cluaiz-app/commit/17b5ce47) · 2026-12-13
- Header and composer controls share one height token (32px) and font size; header bar is the md control height · [`f7c1618e`](https://github.com/cluaiz/cluaiz-app/commit/f7c1618e) · 2026-12-14
- No shadows or borders on in-flow chat parts (cards, bubbles, voice pill, sound bar); only floating menus keep the overlay shadow · [`1f5378b3`](https://github.com/cluaiz/cluaiz-app/commit/1f5378b3) · 2026-12-14
- Send keeps its accent colour and border at the full 32px control size; disabled uses the opacity-disabled token · [`c472c563`](https://github.com/cluaiz/cluaiz-app/commit/c472c563) · 2026-12-14
- Borders only on the composer box · [`d641c71a`](https://github.com/cluaiz/cluaiz-app/commit/d641c71a) · 2026-12-14
- ResizableSidebar, LabelModal and ChatRibbon live in the SDK · [`68407580`](https://github.com/cluaiz/cluaiz-app/commit/68407580) · 2026-12-14
- Segment tabs take the control radius · [`3e020945`](https://github.com/cluaiz/cluaiz-app/commit/3e020945) · 2026-12-22
- The chips of the message box have their own file · [`0e3153eb`](https://github.com/cluaiz/cluaiz-app/commit/0e3153eb) · 2026-12-23
- Section menus have lighter rows and icons of equal size · [`f85d3398`](https://github.com/cluaiz/cluaiz-app/commit/f85d3398) · 2026-12-28
- Shorter sidebar, phone bar and address list · [`554aa493`](https://github.com/cluaiz/cluaiz-app/commit/554aa493) · 2026-12-30

### Desktop, Engine link and release

**New**

- Connect Work and chat to Engine projects and sessions · [`f3887980`](https://github.com/cluaiz/cluaiz-app/commit/f3887980) · 2026-12-03
- Add single-instance lock, tray Engine connection and stop/quit confirmation · [`a0105ade`](https://github.com/cluaiz/cluaiz-app/commit/a0105ade) · 2026-12-11
- Capture an area, a window or the screen as a picture or a short video · [`40ae1640`](https://github.com/cluaiz/cluaiz-app/commit/40ae1640) · 2026-12-25
- Serve pages of a model from a closed address · [`c44e28a5`](https://github.com/cluaiz/cluaiz-app/commit/c44e28a5) · 2026-12-25
- Projects and the Library open at once, first in their own frame, never as a general workspace · [`bc4f7bcc`](https://github.com/cluaiz/cluaiz-app/commit/bc4f7bcc) · 2026-12-28

**Fixed**

- Explain local engine session token · [`0a1c1ad9`](https://github.com/cluaiz/cluaiz-app/commit/0a1c1ad9) · 2026-12-07
- Retain main window controls with extension webviews · [`c2d1d1c9`](https://github.com/cluaiz/cluaiz-app/commit/c2d1d1c9) · 2026-12-08
- Give ui-btn a real keyboard focus ring · [`a0a3b7c5`](https://github.com/cluaiz/cluaiz-app/commit/a0a3b7c5) · 2026-12-11
- Page fullscreen covers the taskbar from a maximized window · [`37390dd0`](https://github.com/cluaiz/cluaiz-app/commit/37390dd0) · 2026-12-22
- Type-check the root src in the desktop build · [`5b2bf4a4`](https://github.com/cluaiz/cluaiz-app/commit/5b2bf4a4) · 2026-12-23
- Say on macOS what the microphone is for · [`63e55260`](https://github.com/cluaiz/cluaiz-app/commit/63e55260) · 2026-12-27
- Keys work the same everywhere, and a dead key no longer blocks the App · [`b8774fe4`](https://github.com/cluaiz/cluaiz-app/commit/b8774fe4) · 2026-12-28

**Updated**

- The release page shows the changelog entry, links and install steps from .github/release-body.md; the full commit list stays in release-notes.md · [`e3917dea`](https://github.com/cluaiz/cluaiz-app/commit/e3917dea) · 2026-11-30
- Import feature icons from the SDK · [`6404cf48`](https://github.com/cluaiz/cluaiz-app/commit/6404cf48) · 2026-12-11
- Use rounded-lg for card corners in settings, chat, extensions and notebook · [`bb70662c`](https://github.com/cluaiz/cluaiz-app/commit/bb70662c) · 2026-12-12
- Use rounded-lg for card corners in the remaining App folders · [`900aa0da`](https://github.com/cluaiz/cluaiz-app/commit/900aa0da) · 2026-12-12
- Move rounded-2xl and rounded-3xl onto the xl radius step · [`70a1613a`](https://github.com/cluaiz/cluaiz-app/commit/70a1613a) · 2026-12-12
- Use @cluaiz/ui and the foundation tokens across the App · [`4d0234f5`](https://github.com/cluaiz/cluaiz-app/commit/4d0234f5) · 2026-12-13
- Every tab row, switch and section list uses Tabs · [`dadde6ea`](https://github.com/cluaiz/cluaiz-app/commit/dadde6ea) · 2026-12-13
- Selects use Dropdown instead of CustomDropdown · [`7333a78e`](https://github.com/cluaiz/cluaiz-app/commit/7333a78e) · 2026-12-13
- Select uses become Dropdown · [`e73ee14e`](https://github.com/cluaiz/cluaiz-app/commit/e73ee14e) · 2026-12-13
- Action menus use Dropdown · [`26b5661d`](https://github.com/cluaiz/cluaiz-app/commit/26b5661d) · 2026-12-13
- Filter menus use Dropdown submenus · [`4ca1da5d`](https://github.com/cluaiz/cluaiz-app/commit/4ca1da5d) · 2026-12-13
- Model pickers use Dropdown · [`a6276275`](https://github.com/cluaiz/cluaiz-app/commit/a6276275) · 2026-12-13
- Every App modal and confirm is the one Dialog · [`4c22e528`](https://github.com/cluaiz/cluaiz-app/commit/4c22e528) · 2026-12-13
- Form fields use the SDK Input and TextArea box · [`9350f56c`](https://github.com/cluaiz/cluaiz-app/commit/9350f56c) · 2026-12-13
- Search fields use Input clearable · [`1f2d96e9`](https://github.com/cluaiz/cluaiz-app/commit/1f2d96e9) · 2026-12-13
- Replace raw inputs with @cluaiz/ui Input and Checkbox · [`54b51d23`](https://github.com/cluaiz/cluaiz-app/commit/54b51d23) · 2026-12-13
- Use --radius-md and --radius-lg tokens for remaining files · [`a9f304e7`](https://github.com/cluaiz/cluaiz-app/commit/a9f304e7) · 2026-12-13
- The desktop title bar is the SDK TitleBar with the App's window wiring · [`2c3d971b`](https://github.com/cluaiz/cluaiz-app/commit/2c3d971b) · 2026-12-14
- Sidebar, settings and API map use the SDK BackButton · [`4ffee872`](https://github.com/cluaiz/cluaiz-app/commit/4ffee872) · 2026-12-22
- Build the SDK packages before the App, and name the Engine commit in one place · [`8a73e009`](https://github.com/cluaiz/cluaiz-app/commit/8a73e009) · 2026-12-26
- 0.2.0 · [`b599f0be`](https://github.com/cluaiz/cluaiz-app/commit/b599f0be) · 2026-12-30
- The API pages come from Engine 0.4.0 · [`35db7f7c`](https://github.com/cluaiz/cluaiz-app/commit/35db7f7c) · 2026-12-31
- The App release uses Engine 72e7343f · [`ddbdef51`](https://github.com/cluaiz/cluaiz-app/commit/ddbdef51) · 2026-12-31
- The App release uses Engine f64fa307 · [`15e23248`](https://github.com/cluaiz/cluaiz-app/commit/15e23248) · 2026-12-31
- Build with Engine 99897cb2 · [`8e2844d8`](https://github.com/cluaiz/cluaiz-app/commit/8e2844d8) · 2026-12-31
- Build with Engine 0ac2c469 · [`ca145a63`](https://github.com/cluaiz/cluaiz-app/commit/ca145a63) · 2026-12-31
- Build with Engine 79996207 · [`a9407cf9`](https://github.com/cluaiz/cluaiz-app/commit/a9407cf9) · 2026-12-31

### Other

**New**

- Build short UI and guest client packages · [`ae02a452`](https://github.com/cluaiz/cluaiz-app/commit/ae02a452) · 2026-12-07
- Support request-scoped Engine credentials · [`e5a82f71`](https://github.com/cluaiz/cluaiz-app/commit/e5a82f71) · 2026-12-07
- Bind extension credentials to the OS store · [`1dc721d7`](https://github.com/cluaiz/cluaiz-app/commit/1dc721d7) · 2026-12-07
- Route approved CEP calls through extension keys · [`b83e24dd`](https://github.com/cluaiz/cluaiz-app/commit/b83e24dd) · 2026-12-07
- Add @cluaiz/ui scaffold path, preview export, licenses and SDK consumer checks · [`d8c68cee`](https://github.com/cluaiz/cluaiz-app/commit/d8c68cee) · 2026-12-11
- Add component customizer, live stage, variable controls and Button docs page · [`d0d774df`](https://github.com/cluaiz/cluaiz-app/commit/d0d774df) · 2026-12-11
- Move projects into Work with /work URLs, project modes, chats list and file browser refresh · [`779920eb`](https://github.com/cluaiz/cluaiz-app/commit/779920eb) · 2026-12-11
- Add design foundation tokens and DESIGN.md · [`1ba0200b`](https://github.com/cluaiz/cluaiz-app/commit/1ba0200b) · 2026-12-11
- Add boundary check script in report mode · [`0886a40e`](https://github.com/cluaiz/cluaiz-app/commit/0886a40e) · 2026-12-11
- Add PasswordInput component · [`4284ed3f`](https://github.com/cluaiz/cluaiz-app/commit/4284ed3f) · 2026-12-11
- Add TextArea component · [`149f8ecc`](https://github.com/cluaiz/cluaiz-app/commit/149f8ecc) · 2026-12-11
- Add Spinner component · [`96c1a667`](https://github.com/cluaiz/cluaiz-app/commit/96c1a667) · 2026-12-11
- Add IconButton component · [`3570d22c`](https://github.com/cluaiz/cluaiz-app/commit/3570d22c) · 2026-12-11
- Add Select component · [`b74503d1`](https://github.com/cluaiz/cluaiz-app/commit/b74503d1) · 2026-12-11
- Add Field component · [`c655605b`](https://github.com/cluaiz/cluaiz-app/commit/c655605b) · 2026-12-11
- Add EmptyState component · [`e62afe5f`](https://github.com/cluaiz/cluaiz-app/commit/e62afe5f) · 2026-12-11
- Add Drawer component · [`b2c5205e`](https://github.com/cluaiz/cluaiz-app/commit/b2c5205e) · 2026-12-11
- Add Icon component and SDK icon exports · [`64cd1863`](https://github.com/cluaiz/cluaiz-app/commit/64cd1863) · 2026-12-11
- Add props-only Sidebar layout component · [`5d9a258c`](https://github.com/cluaiz/cluaiz-app/commit/5d9a258c) · 2026-12-11
- Add props-only TitleBar layout component · [`d067987b`](https://github.com/cluaiz/cluaiz-app/commit/d067987b) · 2026-12-11
- Add SplitView layout component · [`3280db86`](https://github.com/cluaiz/cluaiz-app/commit/3280db86) · 2026-12-11
- Add AppFrame layout component · [`3f497f89`](https://github.com/cluaiz/cluaiz-app/commit/3f497f89) · 2026-12-11
- Add MessageBubble chat pattern · [`c941e2d6`](https://github.com/cluaiz/cluaiz-app/commit/c941e2d6) · 2026-12-11
- Add MessageList chat pattern · [`f1b195b8`](https://github.com/cluaiz/cluaiz-app/commit/f1b195b8) · 2026-12-11
- Add Composer chat pattern · [`4c75781d`](https://github.com/cluaiz/cluaiz-app/commit/4c75781d) · 2026-12-11
- Add ChatWindow pattern · [`bfaff4cd`](https://github.com/cluaiz/cluaiz-app/commit/bfaff4cd) · 2026-12-11
- Add sdk-showcase package with first component docs · [`0d66df59`](https://github.com/cluaiz/cluaiz-app/commit/0d66df59) · 2026-12-11
- Add bare Button variant · [`33fd3881`](https://github.com/cluaiz/cluaiz-app/commit/33fd3881) · 2026-12-11
- Add IconButton iconSize prop · [`b8eb09c7`](https://github.com/cluaiz/cluaiz-app/commit/b8eb09c7) · 2026-12-11
- Show the SDK showcase in the App · [`f2bd6bf2`](https://github.com/cluaiz/cluaiz-app/commit/f2bd6bf2) · 2026-12-11
- Add Select form support (name, defaultValue, required) · [`56a022db`](https://github.com/cluaiz/cluaiz-app/commit/56a022db) · 2026-12-11
- Add SegmentedControl · [`b58b1485`](https://github.com/cluaiz/cluaiz-app/commit/b58b1485) · 2026-12-11
- Add SelectableCard · [`2ff3b1bd`](https://github.com/cluaiz/cluaiz-app/commit/2ff3b1bd) · 2026-12-11
- Add Customize panel · [`b3f51969`](https://github.com/cluaiz/cluaiz-app/commit/b3f51969) · 2026-12-11
- Add bare Input and TextArea variants · [`da106b30`](https://github.com/cluaiz/cluaiz-app/commit/da106b30) · 2026-12-11
- Add xs IconButton size · [`535b1235`](https://github.com/cluaiz/cluaiz-app/commit/535b1235) · 2026-12-11
- Add RangeSlider · [`6ebce04f`](https://github.com/cluaiz/cluaiz-app/commit/6ebce04f) · 2026-12-11
- Allow host-controlled navigation without the built-in sidebar · [`6219a33e`](https://github.com/cluaiz/cluaiz-app/commit/6219a33e) · 2026-12-12
- Redesign the docs page like a component gallery · [`55adc8b4`](https://github.com/cluaiz/cluaiz-app/commit/55adc8b4) · 2026-12-12
- Add the Foundations pages to the UI SDK docs · [`61d16bf0`](https://github.com/cluaiz/cluaiz-app/commit/61d16bf0) · 2026-12-12
- Add shared helpers for the Foundations pages · [`005a17ce`](https://github.com/cluaiz/cluaiz-app/commit/005a17ce) · 2026-12-12
- Add the How theming works page with a live sandbox · [`d998025f`](https://github.com/cluaiz/cluaiz-app/commit/d998025f) · 2026-12-12
- Rebuild the Colors and Typography foundation pages · [`68e75a1f`](https://github.com/cluaiz/cluaiz-app/commit/68e75a1f) · 2026-12-12
- Rebuild the Spacing and Shape foundation pages · [`4378d058`](https://github.com/cluaiz/cluaiz-app/commit/4378d058) · 2026-12-12
- Add the Elevation and Motion foundation pages · [`0cc56b7c`](https://github.com/cluaiz/cluaiz-app/commit/0cc56b7c) · 2026-12-12
- Add IconPicker and move AnimatedEmoji into the SDK · [`118f2c2c`](https://github.com/cluaiz/cluaiz-app/commit/118f2c2c) · 2026-12-12
- Add PickerPopover and the IconEmojiPicker panel · [`c220cc47`](https://github.com/cluaiz/cluaiz-app/commit/c220cc47) · 2026-12-12
- Add MultiIconPicker with chips and Done/Cancel · [`efb4e4e8`](https://github.com/cluaiz/cluaiz-app/commit/efb4e4e8) · 2026-12-12
- Add the Icon page gallery, sizes, colours and labels · [`f914075b`](https://github.com/cluaiz/cluaiz-app/commit/f914075b) · 2026-12-12
- Make every default control 40px tall through --control-h · [`d5580fd6`](https://github.com/cluaiz/cluaiz-app/commit/d5580fd6) · 2026-12-12
- One Tabs page with Customize and an example per App use; PillTabs replaced · [`62f6668e`](https://github.com/cluaiz/cluaiz-app/commit/62f6668e) · 2026-12-13
- Open on Colors and use Tabs for the preview width switch · [`ad43e517`](https://github.com/cluaiz/cluaiz-app/commit/ad43e517) · 2026-12-13
- Floating drawer with edge gap, title bar offset, size prop and Customize · [`33a517ea`](https://github.com/cluaiz/cluaiz-app/commit/33a517ea) · 2026-12-13
- Delay, arrow, offset and left placement with Customize · [`568f5c79`](https://github.com/cluaiz/cluaiz-app/commit/568f5c79) · 2026-12-13
- Draw the Chat window with the App's own composer and message parts · [`e34fffaa`](https://github.com/cluaiz/cluaiz-app/commit/e34fffaa) · 2026-12-13
- Read aloud in the Chat window demo speaks, with a Show Audio Deck toggle · [`76edae6e`](https://github.com/cluaiz/cluaiz-app/commit/76edae6e) · 2026-12-13
- Full-box ChatWindow preview, reset in the toolbar, short use-case code; composer bottom space · [`5843a455`](https://github.com/cluaiz/cluaiz-app/commit/5843a455) · 2026-12-14
- ChatWindow page switches between sample data and the current App chat · [`8d4300bb`](https://github.com/cluaiz/cluaiz-app/commit/8d4300bb) · 2026-12-14
- Logo and name shimmer until the first Engine check answers · [`da7346db`](https://github.com/cluaiz/cluaiz-app/commit/da7346db) · 2026-12-14
- Split 11 SDK packages, unify PreviewHeader, add PageSkeleton, and sync app updates · [`1ff76a5b`](https://github.com/cluaiz/cluaiz-app/commit/1ff76a5b) · 2026-12-22
- Category tree and a host-driven mount · [`626a2fce`](https://github.com/cluaiz/cluaiz-app/commit/626a2fce) · 2026-12-22
- SDK overview page shared by the App and the showcase · [`443d902f`](https://github.com/cluaiz/cluaiz-app/commit/443d902f) · 2026-12-22
- Scaffold imports the guest client from @cluaiz/connect · [`57842ee0`](https://github.com/cluaiz/cluaiz-app/commit/57842ee0) · 2026-12-22
- Voice call states on the Chat window page · [`a23a7c9a`](https://github.com/cluaiz/cluaiz-app/commit/a23a7c9a) · 2026-12-23
- Keep websites, APIs and links as records a project's chats read · [`7d5b64be`](https://github.com/cluaiz/cluaiz-app/commit/7d5b64be) · 2026-12-23
- Add and edit dialogs with the first kind, a link · [`6bab30a8`](https://github.com/cluaiz/cluaiz-app/commit/6bab30a8) · 2026-12-23
- Open Websites & APIs from the agent page of a project and of Personal · [`11b9562b`](https://github.com/cluaiz/cluaiz-app/commit/11b9562b) · 2026-12-23
- Add an external API with its key kept in the Engine · [`b53bf14f`](https://github.com/cluaiz/cluaiz-app/commit/b53bf14f) · 2026-12-23
- Test one endpoint with the Engine's question first · [`1f514fe7`](https://github.com/cluaiz/cluaiz-app/commit/1f514fe7) · 2026-12-23
- A page for one API with its sign-in and endpoints · [`e5aac035`](https://github.com/cluaiz/cluaiz-app/commit/e5aac035) · 2026-12-23
- Find a website's pages and keep Markdown copies of them · [`0da4514b`](https://github.com/cluaiz/cluaiz-app/commit/0da4514b) · 2026-12-23
- Pick a website's pages and read a copy · [`6ca7ebed`](https://github.com/cluaiz/cluaiz-app/commit/6ca7ebed) · 2026-12-23
- Add a website with its pages, notes and Refresh now · [`a034aafa`](https://github.com/cluaiz/cluaiz-app/commit/a034aafa) · 2026-12-23
- The file browser can show folders with their own look, menu and place · [`13be1552`](https://github.com/cluaiz/cluaiz-app/commit/13be1552) · 2026-12-23
- Count what sources holds, and add a source without a dialog · [`a404a0e1`](https://github.com/cluaiz/cluaiz-app/commit/a404a0e1) · 2026-12-23
- Websites, APIs and copied pages open as folders and files · [`6a37cf6e`](https://github.com/cluaiz/cluaiz-app/commit/6a37cf6e) · 2026-12-23
- .agents and sources side by side in a project and in Personal · [`e98e4583`](https://github.com/cluaiz/cluaiz-app/commit/e98e4583) · 2026-12-23
- Typed addresses, page titles and clear reasons · [`0eb38a83`](https://github.com/cluaiz/cluaiz-app/commit/0eb38a83) · 2026-12-23
- Shared parts of the source pages · [`b4b3ad9e`](https://github.com/cluaiz/cluaiz-app/commit/b4b3ad9e) · 2026-12-23
- The Engine's own web calls, and how pages are found and read · [`f68257b4`](https://github.com/cluaiz/cluaiz-app/commit/f68257b4) · 2026-12-23
- Pick pages of a website, with what to look for under the address · [`c7d2e8cb`](https://github.com/cluaiz/cluaiz-app/commit/c7d2e8cb) · 2026-12-23
- Pages to add a website and to connect an API · [`4c96084d`](https://github.com/cluaiz/cluaiz-app/commit/4c96084d) · 2026-12-23
- A website's own page with its pages as a list · [`f65645d5`](https://github.com/cluaiz/cluaiz-app/commit/f65645d5) · 2026-12-23
- Sources open as pages, an empty folder opens its add page, no dialogs · [`fd278e83`](https://github.com/cluaiz/cluaiz-app/commit/fd278e83) · 2026-12-23
- An icon in every field · [`92acfaf5`](https://github.com/cluaiz/cluaiz-app/commit/92acfaf5) · 2026-12-23
- Make the page editor a package with a working Reset menu and undo · [`f6d09911`](https://github.com/cluaiz/cluaiz-app/commit/f6d09911) · 2026-12-26
- Addresses of the Store, with the places old ones lead to · [`4648d39e`](https://github.com/cluaiz/cluaiz-app/commit/4648d39e) · 2026-12-27
- One item type, search, order and filters for everything the Store lists · [`9bf7621f`](https://github.com/cluaiz/cluaiz-app/commit/9bf7621f) · 2026-12-27
- Categories, purposes and front page rows as data · [`56d8bb46`](https://github.com/cluaiz/cluaiz-app/commit/56d8bb46) · 2026-12-27
- Items from the apps, packages, providers and marked samples · [`5ae62ab0`](https://github.com/cluaiz/cluaiz-app/commit/5ae62ab0) · 2026-12-27
- Model families and models as items · [`c6965dc7`](https://github.com/cluaiz/cluaiz-app/commit/c6965dc7) · 2026-12-27
- Cards, icons and styles · [`00e6ff89`](https://github.com/cluaiz/cluaiz-app/commit/00e6ff89) · 2026-12-27
- Front page, categories, installed and item pages · [`92720032`](https://github.com/cluaiz/cluaiz-app/commit/92720032) · 2026-12-27
- The Store page, and Models & Tools moves into it · [`372adcf4`](https://github.com/cluaiz/cluaiz-app/commit/372adcf4) · 2026-12-27
- Places of the APIs and the SDK, remembered for each side · [`4d4095b6`](https://github.com/cluaiz/cluaiz-app/commit/4d4095b6) · 2026-12-27
- One sidebar with the tabs APIs and SDK · [`12bf3691`](https://github.com/cluaiz/cluaiz-app/commit/12bf3691) · 2026-12-27
- Cloud is a place inside Models and every category has an installed view · [`abe47a85`](https://github.com/cluaiz/cluaiz-app/commit/abe47a85) · 2026-12-27
- Items say what to ask, what they reach and what they can do · [`58db78ef`](https://github.com/cluaiz/cluaiz-app/commit/58db78ef) · 2026-12-27
- Shelves, front page rows and the recommendation come from data · [`ad6c8ac1`](https://github.com/cluaiz/cluaiz-app/commit/ad6c8ac1) · 2026-12-27
- One main button for every item, and filters with counts · [`33a7ebf9`](https://github.com/cluaiz/cluaiz-app/commit/33a7ebf9) · 2026-12-27
- Cards in three sizes with their main button and progress · [`ecf11185`](https://github.com/cluaiz/cluaiz-app/commit/ecf11185) · 2026-12-27
- The same bar, filters and installed view on every category page · [`b112f062`](https://github.com/cluaiz/cluaiz-app/commit/b112f062) · 2026-12-27
- A front page with a featured area, bands, tiles and rows · [`329fab0e`](https://github.com/cluaiz/cluaiz-app/commit/329fab0e) · 2026-12-27
- A card that slides through several items · [`c9dcd372`](https://github.com/cluaiz/cluaiz-app/commit/c9dcd372) · 2026-12-27
- Every card of the front page grid slides through its kind, connectors get a band · [`fb2f8ebd`](https://github.com/cluaiz/cluaiz-app/commit/fb2f8ebd) · 2026-12-27
- Read the pictures and the video a package names, and leave out unsafe addresses · [`24188c78`](https://github.com/cluaiz/cluaiz-app/commit/24188c78) · 2026-12-28
- A package's page shows its pictures and video, with a large view · [`8d52df54`](https://github.com/cluaiz/cluaiz-app/commit/8d52df54) · 2026-12-28
- A recommended card shows the package's own picture · [`2a1e0278`](https://github.com/cluaiz/cluaiz-app/commit/2a1e0278) · 2026-12-28
- A project and Personal start with their artifacts, on a page of their own · [`b28f97e3`](https://github.com/cluaiz/cluaiz-app/commit/b28f97e3) · 2026-12-28
- Artifacts beside a project chat looks as on the project page and leads there · [`41719dc2`](https://github.com/cluaiz/cluaiz-app/commit/41719dc2) · 2026-12-28
- One page for own tasks, automations, agents and questions, with a calendar, reminders and a card in the chat · [`f7f2dc2b`](https://github.com/cluaiz/cluaiz-app/commit/f7f2dc2b) · 2026-12-29
- Typed client and docs for the 205 methods of Engine 0.4.0 · [`f45c9202`](https://github.com/cluaiz/cluaiz-app/commit/f45c9202) · 2026-12-30
- Three cards in one row · [`711ff6ea`](https://github.com/cluaiz/cluaiz-app/commit/711ff6ea) · 2026-12-30
- A Code page with files, editor, terminal and the project's chats · [`9dfdcdb2`](https://github.com/cluaiz/cluaiz-app/commit/9dfdcdb2) · 2026-12-31
- Typed client for all 206 methods, with system.terminal_input · [`ae520f5b`](https://github.com/cluaiz/cluaiz-app/commit/ae520f5b) · 2026-12-31

**Fixed**

- Honor saved bindings while editing · [`646d1aec`](https://github.com/cluaiz/cluaiz-app/commit/646d1aec) · 2026-12-04
- Retain busy retry intervals in guest errors · [`ec1e4d17`](https://github.com/cluaiz/cluaiz-app/commit/ec1e4d17) · 2026-12-07
- Scope every installed guest Engine helper · [`da808644`](https://github.com/cluaiz/cluaiz-app/commit/da808644) · 2026-12-07
- Bound chat history before guest serialization · [`db80f0a9`](https://github.com/cluaiz/cluaiz-app/commit/db80f0a9) · 2026-12-08
- Recover credentials for already revoked keys · [`a7de0a5e`](https://github.com/cluaiz/cluaiz-app/commit/a7de0a5e) · 2026-12-08
- Keep control heights and icon sizes fixed; only text scales · [`51b27234`](https://github.com/cluaiz/cluaiz-app/commit/51b27234) · 2026-12-11
- Make Tooltip safe to render on the server · [`0f4419eb`](https://github.com/cluaiz/cluaiz-app/commit/0f4419eb) · 2026-12-11
- Layer the bare Button rule so utilities win · [`5d31a5ea`](https://github.com/cluaiz/cluaiz-app/commit/5d31a5ea) · 2026-12-11
- Restore the earlier Preview / Code pill switch and the viewport icon buttons · [`3031594f`](https://github.com/cluaiz/cluaiz-app/commit/3031594f) · 2026-12-13
- Keep React in one shared chunk so lazy chunks do not load a second copy · [`e209fbd6`](https://github.com/cluaiz/cluaiz-app/commit/e209fbd6) · 2026-12-13
- Preview reads THEMES from @cluaiz/ui/theme · [`a8684e8c`](https://github.com/cluaiz/cluaiz-app/commit/a8684e8c) · 2026-12-14
- Automation methods are part of openrpc.json; name missing and extra methods · [`7721cb4b`](https://github.com/cluaiz/cluaiz-app/commit/7721cb4b) · 2026-12-14
- The App passes the Engine-ready flag, so components/ui reads no App store · [`eb17968f`](https://github.com/cluaiz/cluaiz-app/commit/eb17968f) · 2026-12-14
- Add the ten split workspace packages to package-lock.json · [`4684c820`](https://github.com/cluaiz/cluaiz-app/commit/4684c820) · 2026-12-22
- Scaffold imports only declared packages; test mocks for @cluaiz/ui/feedback · [`07ec5d21`](https://github.com/cluaiz/cluaiz-app/commit/07ec5d21) · 2026-12-22
- Stop ends a refresh for good and a removed website stays removed · [`94d2a363`](https://github.com/cluaiz/cluaiz-app/commit/94d2a363) · 2026-12-23
- The .agents page shows agent files only, no websites or APIs · [`23af65cf`](https://github.com/cluaiz/cluaiz-app/commit/23af65cf) · 2026-12-23
- A folder tile can say what it holds, and keeps a click while it reads that · [`37705d6b`](https://github.com/cluaiz/cluaiz-app/commit/37705d6b) · 2026-12-23
- A project that is itself an .agents folder shows no sources · [`e1516160`](https://github.com/cluaiz/cluaiz-app/commit/e1516160) · 2026-12-23
- Personal says nothing about keys when connecting an API · [`a5f8708a`](https://github.com/cluaiz/cluaiz-app/commit/a5f8708a) · 2026-12-23
- The lock and the send icon are the size of the others · [`41ae7381`](https://github.com/cluaiz/cluaiz-app/commit/41ae7381) · 2026-12-23
- The .agents folder says how many parts it lists · [`0ee51bbc`](https://github.com/cluaiz/cluaiz-app/commit/0ee51bbc) · 2026-12-23
- A project anywhere inside an .agents folder shows no sources · [`f0963268`](https://github.com/cluaiz/cluaiz-app/commit/f0963268) · 2026-12-23
- Every web call names the project's own folder · [`acc2c73a`](https://github.com/cluaiz/cluaiz-app/commit/acc2c73a) · 2026-12-23
- A page that moved no longer ends the refresh of the others · [`eb8b19fc`](https://github.com/cluaiz/cluaiz-app/commit/eb8b19fc) · 2026-12-23
- A deleted website ends its refresh and never comes back · [`7293f57e`](https://github.com/cluaiz/cluaiz-app/commit/7293f57e) · 2026-12-23
- A record with a wrong address or file name is listed as broken · [`07d758d6`](https://github.com/cluaiz/cluaiz-app/commit/07d758d6) · 2026-12-23
- A test says why an answer is not shown and leaves no question open · [`b10beca5`](https://github.com/cluaiz/cluaiz-app/commit/b10beca5) · 2026-12-23
- An API is deleted with its key also when its record is broken · [`e4c8601b`](https://github.com/cluaiz/cluaiz-app/commit/e4c8601b) · 2026-12-23
- Find more pages looks further than the last search · [`9dd47052`](https://github.com/cluaiz/cluaiz-app/commit/9dd47052) · 2026-12-23
- The sources tile says what it is beside a folder of the same name · [`12980827`](https://github.com/cluaiz/cluaiz-app/commit/12980827) · 2026-12-23
- A page copy loads no picture, and its links lead to the website · [`ae1a40a3`](https://github.com/cluaiz/cluaiz-app/commit/ae1a40a3) · 2026-12-23
- A source that cannot be read says so, and the tile's line fits · [`9ef272c4`](https://github.com/cluaiz/cluaiz-app/commit/9ef272c4) · 2026-12-23
- Copy pages added while a refresh stops, and name a path that is no address · [`745aea37`](https://github.com/cluaiz/cluaiz-app/commit/745aea37) · 2026-12-23
- Copy a page removed and added again while its website is refreshed · [`b5ef8734`](https://github.com/cluaiz/cluaiz-app/commit/b5ef8734) · 2026-12-23
- Start an Engine that ended while the App is open · [`087fb5fb`](https://github.com/cluaiz/cluaiz-app/commit/087fb5fb) · 2026-12-25
- SDK start page keeps its margins when opened first · [`8ce0aab1`](https://github.com/cluaiz/cluaiz-app/commit/8ce0aab1) · 2026-12-27
- A web link opens in sight from every page and closes Settings · [`0f212f81`](https://github.com/cluaiz/cluaiz-app/commit/0f212f81) · 2026-12-26
- Words that were not sent go to the message box · [`4da9cf4c`](https://github.com/cluaiz/cluaiz-app/commit/4da9cf4c) · 2026-12-26
- Build the types of the table part, which imports a .ts file by name · [`6ecaea17`](https://github.com/cluaiz/cluaiz-app/commit/6ecaea17) · 2026-12-26
- An Engine that does not answer is said once, and is not shown as nothing installed · [`0ef58c97`](https://github.com/cluaiz/cluaiz-app/commit/0ef58c97) · 2026-12-27
- Long filter names stay in their column, progress is said once on a card · [`6153dc9d`](https://github.com/cluaiz/cluaiz-app/commit/6153dc9d) · 2026-12-27
- No number of installed items before they are counted, an update names both versions · [`8b441616`](https://github.com/cluaiz/cluaiz-app/commit/8b441616) · 2026-12-27
- A family never offers an installed model again, and a package without details claims nothing about the internet · [`53477b22`](https://github.com/cluaiz/cluaiz-app/commit/53477b22) · 2026-12-27
- Failed downloads and installs are said on every page, a refused pause or cancel changes nothing, and Retry reads all lists · [`ee5d1561`](https://github.com/cluaiz/cluaiz-app/commit/ee5d1561) · 2026-12-27
- The build reads typedMessages.ts too, so it has no call newer than ES2020 · [`34aed8e0`](https://github.com/cluaiz/cluaiz-app/commit/34aed8e0) · 2026-12-29
- Prevent double approval, preserve edits across updates, deduplicate flows and calm polling · [`6bddd1fb`](https://github.com/cluaiz/cluaiz-app/commit/6bddd1fb) · 2026-12-29
- A swipe to the next picture no longer jumps back · [`fc83a018`](https://github.com/cluaiz/cluaiz-app/commit/fc83a018) · 2026-12-30
- No reminder settings where the Engine keeps no tasks · [`cb25e2b7`](https://github.com/cluaiz/cluaiz-app/commit/cb25e2b7) · 2026-12-30
- Speech recognition models are transcription, not chat · [`a60b50f3`](https://github.com/cluaiz/cluaiz-app/commit/a60b50f3) · 2026-12-30
- A narrow page shows one recommended card in a row · [`94fa1529`](https://github.com/cluaiz/cluaiz-app/commit/94fa1529) · 2026-12-30
- A provider's page says when its key is refused · [`356a2c63`](https://github.com/cluaiz/cluaiz-app/commit/356a2c63) · 2026-12-30

**Updated**

- Move theme tokens and theme list into packages/sdk · [`a0373038`](https://github.com/cluaiz/cluaiz-app/commit/a0373038) · 2026-12-11
- Move Button, Input, Card, Badge, Tag into packages/sdk · [`474615b2`](https://github.com/cluaiz/cluaiz-app/commit/474615b2) · 2026-12-11
- Move ToggleSwitch, Checkbox, Slider, Tabs, Tooltip, AlertBanner into packages/sdk · [`c5a24d17`](https://github.com/cluaiz/cluaiz-app/commit/c5a24d17) · 2026-12-11
- Move cn helper into packages/sdk · [`99455ccb`](https://github.com/cluaiz/cluaiz-app/commit/99455ccb) · 2026-12-11
- Move ToggleSwitch, AlertBanner, Checkbox into packages/sdk · [`690c4ba2`](https://github.com/cluaiz/cluaiz-app/commit/690c4ba2) · 2026-12-11
- Read reduce motion from the html class in animated icons · [`878c788c`](https://github.com/cluaiz/cluaiz-app/commit/878c788c) · 2026-12-11
- Move animated icons and motion helpers into packages/sdk · [`7a2fa4de`](https://github.com/cluaiz/cluaiz-app/commit/7a2fa4de) · 2026-12-11
- Move ToggleSwitch and AlertBanner into packages/sdk · [`ce903a45`](https://github.com/cluaiz/cluaiz-app/commit/ce903a45) · 2026-12-11
- Read app zoom from the DOM in Tooltip · [`f1e180ca`](https://github.com/cluaiz/cluaiz-app/commit/f1e180ca) · 2026-12-11
- Move Tooltip into packages/sdk · [`dcf4112d`](https://github.com/cluaiz/cluaiz-app/commit/dcf4112d) · 2026-12-11
- Move dropdowns into packages/sdk · [`9b1fd831`](https://github.com/cluaiz/cluaiz-app/commit/9b1fd831) · 2026-12-11
- Move Dialog and ConfirmationModal into packages/sdk · [`0cbe4fa7`](https://github.com/cluaiz/cluaiz-app/commit/0cbe4fa7) · 2026-12-11
- Move TypingDots and ResizableDivider into packages/sdk · [`31bafd1a`](https://github.com/cluaiz/cluaiz-app/commit/31bafd1a) · 2026-12-11
- Move SwipeToast and toast into packages/sdk · [`3453e9ab`](https://github.com/cluaiz/cluaiz-app/commit/3453e9ab) · 2026-12-11
- Move useScrollReveal and Accordion into packages/sdk · [`22b96e60`](https://github.com/cluaiz/cluaiz-app/commit/22b96e60) · 2026-12-11
- Move SchemaForm into packages/sdk · [`0f46ad25`](https://github.com/cluaiz/cluaiz-app/commit/0f46ad25) · 2026-12-11
- Move DateDivider, AttachedTab and themeTokens into packages/sdk · [`3570da8c`](https://github.com/cluaiz/cluaiz-app/commit/3570da8c) · 2026-12-11
- Move Backlight, BorderGlow and ClickSpark into packages/sdk · [`fb125c27`](https://github.com/cluaiz/cluaiz-app/commit/fb125c27) · 2026-12-11
- Move context menu primitives into packages/sdk · [`5c9e2fa6`](https://github.com/cluaiz/cluaiz-app/commit/5c9e2fa6) · 2026-12-11
- Declare peer dependencies for packages/sdk · [`34e678f1`](https://github.com/cluaiz/cluaiz-app/commit/34e678f1) · 2026-12-11
- Move ElasticSlider into packages/sdk · [`fc97bb81`](https://github.com/cluaiz/cluaiz-app/commit/fc97bb81) · 2026-12-11
- Count direct lucide imports in check:sdk · [`724be572`](https://github.com/cluaiz/cluaiz-app/commit/724be572) · 2026-12-11
- Split MermaidDiagram into SDK part and connected wrapper · [`799fb916`](https://github.com/cluaiz/cluaiz-app/commit/799fb916) · 2026-12-11
- Split MarkdownCodeBlock into SDK part and connected wrapper · [`80c0050d`](https://github.com/cluaiz/cluaiz-app/commit/80c0050d) · 2026-12-11
- Split MarkdownRenderer into SDK part and connected wrapper · [`9c8fb748`](https://github.com/cluaiz/cluaiz-app/commit/9c8fb748) · 2026-12-11
- Export markdown components and declare their peers · [`1f10200c`](https://github.com/cluaiz/cluaiz-app/commit/1f10200c) · 2026-12-11
- Split RichHoverCard into SDK part and connected wrapper · [`ab007017`](https://github.com/cluaiz/cluaiz-app/commit/ab007017) · 2026-12-11
- Export named animated icons from the SDK · [`d27135ff`](https://github.com/cluaiz/cluaiz-app/commit/d27135ff) · 2026-12-11
- Split ContextChip into SDK part and connected wrapper · [`a010caf6`](https://github.com/cluaiz/cluaiz-app/commit/a010caf6) · 2026-12-11
- Split CodeEditor into SDK part and connected wrapper · [`2c1852b3`](https://github.com/cluaiz/cluaiz-app/commit/2c1852b3) · 2026-12-11
- Import icons by name from the SDK · [`15fb91f1`](https://github.com/cluaiz/cluaiz-app/commit/15fb91f1) · 2026-12-11
- Import icons by name from the SDK · [`0ac0e7cb`](https://github.com/cluaiz/cluaiz-app/commit/0ac0e7cb) · 2026-12-11
- Move EmojiPicker and the emoji data into the SDK · [`29b15571`](https://github.com/cluaiz/cluaiz-app/commit/29b15571) · 2026-12-12
- Replace component radius tokens with one radius scale · [`be63c5a9`](https://github.com/cluaiz/cluaiz-app/commit/be63c5a9) · 2026-12-12
- Use the radius scale and the nested radius rule in SDK components · [`584ed853`](https://github.com/cluaiz/cluaiz-app/commit/584ed853) · 2026-12-12
- Check hardcoded radius, old radius tokens and hardcoded durations · [`210512df`](https://github.com/cluaiz/cluaiz-app/commit/210512df) · 2026-12-12
- Put pickers on the radius scale and use EmojiPickerButton in the chat and item modals · [`e48073e2`](https://github.com/cluaiz/cluaiz-app/commit/e48073e2) · 2026-12-12
- MultiIconPicker, CodeBlock and table expand use the one Dialog · [`e95059ac`](https://github.com/cluaiz/cluaiz-app/commit/e95059ac) · 2026-12-13
- Delete the SDK-only chat patterns and their styles · [`029c7337`](https://github.com/cluaiz/cluaiz-app/commit/029c7337) · 2026-12-13
- Rename customDropdownVal to dropdownVal · [`13821375`](https://github.com/cluaiz/cluaiz-app/commit/13821375) · 2026-12-13
- Use --radius-md and --text-base on Customize field trigger · [`1aeba152`](https://github.com/cluaiz/cluaiz-app/commit/1aeba152) · 2026-12-13
- Use --radius-md and --radius-lg tokens in layout, preview, ui and core · [`97db2173`](https://github.com/cluaiz/cluaiz-app/commit/97db2173) · 2026-12-13
- Use --radius-md and --radius-lg tokens in App showcase · [`dd9f1db0`](https://github.com/cluaiz/cluaiz-app/commit/dd9f1db0) · 2026-12-13
- Move the lazy cluaiz client and author command into @cluaiz/extension-sdk · [`fd8ccdd6`](https://github.com/cluaiz/cluaiz-app/commit/fd8ccdd6) · 2026-12-13
- ActionListMenu on the Dropdown look, with Customize · [`fcfb8ad0`](https://github.com/cluaiz/cluaiz-app/commit/fcfb8ad0) · 2026-12-13
- Clean date picker grid, header and cells · [`df1f1261`](https://github.com/cluaiz/cluaiz-app/commit/df1f1261) · 2026-12-13
- Match the App's own tab look · [`dc6ce4ab`](https://github.com/cluaiz/cluaiz-app/commit/dc6ce4ab) · 2026-12-13
- Use Tabs track variant and ui-track, drop showcase tab CSS, document overflow · [`6e2cd001`](https://github.com/cluaiz/cluaiz-app/commit/6e2cd001) · 2026-12-13
- Merge remote-tracking branch 'origin/main' · [`6e646d2f`](https://github.com/cluaiz/cluaiz-app/commit/6e646d2f) · 2026-12-22
- @cluaiz/sdk package that installs every SDK package · [`142f4d9a`](https://github.com/cluaiz/cluaiz-app/commit/142f4d9a) · 2026-12-22
- Publish metadata for the split packages at 0.1.0-alpha.3 · [`767ee9a4`](https://github.com/cluaiz/cluaiz-app/commit/767ee9a4) · 2026-12-22
- Scaffold and App examples import the split packages · [`cdde140f`](https://github.com/cluaiz/cluaiz-app/commit/cdde140f) · 2026-12-22
- Pages fit narrow widths down to about 300px · [`b6ada1de`](https://github.com/cluaiz/cluaiz-app/commit/b6ada1de) · 2026-12-22
- Keep websites and APIs in sources/ beside .agents, without skill files · [`927cee56`](https://github.com/cluaiz/cluaiz-app/commit/927cee56) · 2026-12-23
- One dialog per kind, opened by Add source · [`7f847fdb`](https://github.com/cluaiz/cluaiz-app/commit/7f847fdb) · 2026-12-23
- A source is a website or an API only · [`053f1257`](https://github.com/cluaiz/cluaiz-app/commit/053f1257) · 2026-12-23
- Install and build the page builder package and the table part · [`2a9c55cf`](https://github.com/cluaiz/cluaiz-app/commit/2a9c55cf) · 2026-12-26
- Layout and colours of the new pages at every width · [`c6a3ec23`](https://github.com/cluaiz/cluaiz-app/commit/c6a3ec23) · 2026-12-27
- Projects have collections and no modes · [`43a14c0c`](https://github.com/cluaiz/cluaiz-app/commit/43a14c0c) · 2026-12-28

### Docs

**showcase** (38)

- Point component paths at packages/sdk · [`cb6ce31c`](https://github.com/cluaiz/cluaiz-app/commit/cb6ce31c) · 2026-12-11
- Add Inputs component pages · [`def95ea7`](https://github.com/cluaiz/cluaiz-app/commit/def95ea7) · 2026-12-11
- Add Overlays component pages · [`0309e729`](https://github.com/cluaiz/cluaiz-app/commit/0309e729) · 2026-12-11
- Add Display component pages · [`52cd07b4`](https://github.com/cluaiz/cluaiz-app/commit/52cd07b4) · 2026-12-11
- Add Layout component pages · [`2fd19002`](https://github.com/cluaiz/cluaiz-app/commit/2fd19002) · 2026-12-11
- Add Chat patterns and Icons component pages · [`f20b54bb`](https://github.com/cluaiz/cluaiz-app/commit/f20b54bb) · 2026-12-11
- Describe the Customize panel and the App screen · [`0e2484be`](https://github.com/cluaiz/cluaiz-app/commit/0e2484be) · 2026-12-11
- Add SegmentedControl and SelectableCard pages · [`8237a0eb`](https://github.com/cluaiz/cluaiz-app/commit/8237a0eb) · 2026-12-12
- Add the RangeSlider, CodeBlock and WakeSlider pages · [`c08c2ecb`](https://github.com/cluaiz/cluaiz-app/commit/c08c2ecb) · 2026-12-12
- Add the CustomDropdown and ActionDropdown pages · [`93f2e72f`](https://github.com/cluaiz/cluaiz-app/commit/93f2e72f) · 2026-12-12
- Add the FilterDropdown and MultiLevelDropdown pages · [`ce5cb4ec`](https://github.com/cluaiz/cluaiz-app/commit/ce5cb4ec) · 2026-12-12
- Add the CalendarDropdown and ContextChip pages · [`9dd0b754`](https://github.com/cluaiz/cluaiz-app/commit/9dd0b754) · 2026-12-12
- Add the RichHoverCard and lazy CodeEditor pages · [`bab3c2ec`](https://github.com/cluaiz/cluaiz-app/commit/bab3c2ec) · 2026-12-12
- Add the lazy MarkdownRenderer and MermaidDiagram pages · [`1526f88d`](https://github.com/cluaiz/cluaiz-app/commit/1526f88d) · 2026-12-12
- Note the lazy chunks and the new pages in the README · [`597d307e`](https://github.com/cluaiz/cluaiz-app/commit/597d307e) · 2026-12-12
- Add the icon, emoji, icon and emoji, and multi icon picker pages · [`4c3d9da1`](https://github.com/cluaiz/cluaiz-app/commit/4c3d9da1) · 2026-12-12
- Rebuild the Shape page around radius rules, the scale and the nesting rule · [`36876046`](https://github.com/cluaiz/cluaiz-app/commit/36876046) · 2026-12-12
- Add SwipeToast and LottieEmoji references · [`ccbb8f94`](https://github.com/cluaiz/cluaiz-app/commit/ccbb8f94) · 2026-12-12
- Add the DiffEditor reference · [`47c837ae`](https://github.com/cluaiz/cluaiz-app/commit/47c837ae) · 2026-12-12
- Foundation pages, HoldButton page and shared Customize slider · [`a59f1173`](https://github.com/cluaiz/cluaiz-app/commit/a59f1173) · 2026-12-13
- One Toast page with a Customize panel and an example for every type · [`854e04f6`](https://github.com/cluaiz/cluaiz-app/commit/854e04f6) · 2026-12-13
- One Dropdown page with Customize and examples · [`92f22809`](https://github.com/cluaiz/cluaiz-app/commit/92f22809) · 2026-12-13
- One Dialog page with Customize and five examples; ConfirmationModal page removed · [`69791ae6`](https://github.com/cluaiz/cluaiz-app/commit/69791ae6) · 2026-12-13
- One CodeEditor page with a diff control; DiffEditor page removed · [`b3f0d2e9`](https://github.com/cluaiz/cluaiz-app/commit/b3f0d2e9) · 2026-12-13
- One Input page for Input, PasswordInput and TextArea · [`f7778521`](https://github.com/cluaiz/cluaiz-app/commit/f7778521) · 2026-12-13
- Chat pages render the App's chat parts from @cluaiz/ui/chat · [`5e7687d8`](https://github.com/cluaiz/cluaiz-app/commit/5e7687d8) · 2026-12-13
- Chat pages show the App's real chat pieces, with a working Chat window · [`7b67a2da`](https://github.com/cluaiz/cluaiz-app/commit/7b67a2da) · 2026-12-13
- One Chat window page drives ChatWindow; remove the chat piece pages · [`c539d0c6`](https://github.com/cluaiz/cluaiz-app/commit/c539d0c6) · 2026-12-13
- Chat window controls for every App part · [`31c76edf`](https://github.com/cluaiz/cluaiz-app/commit/31c76edf) · 2026-12-13
- Chat window code sample shows the import line once · [`c4edf9ee`](https://github.com/cluaiz/cluaiz-app/commit/c4edf9ee) · 2026-12-13
- Chat window toggles for searchShortcut and the side-pane toggle · [`246383b1`](https://github.com/cluaiz/cluaiz-app/commit/246383b1) · 2026-12-13
- Chat window toggles for the message menu, chat menu, selection popover, selection bar and readOnly · [`4622dd7a`](https://github.com/cluaiz/cluaiz-app/commit/4622dd7a) · 2026-12-13
- Chat window toggle for showSearchHighlight · [`ee6ab220`](https://github.com/cluaiz/cluaiz-app/commit/ee6ab220) · 2026-12-13
- Chat window toggles for model load, approvals, compaction, user highlights and Retry on the failed answer · [`04822a18`](https://github.com/cluaiz/cluaiz-app/commit/04822a18) · 2026-12-13
- Chat window toggles for showMinimap and the Engine offline line · [`54a96bbd`](https://github.com/cluaiz/cluaiz-app/commit/54a96bbd) · 2026-12-13
- Every ChatWindow prop with type, default and show rule · [`5a90f9c7`](https://github.com/cluaiz/cluaiz-app/commit/5a90f9c7) · 2026-12-14
- ChatWindow menu and data switches · [`b51673dd`](https://github.com/cluaiz/cluaiz-app/commit/b51673dd) · 2026-12-14
- ChatWindow use-case examples and a short intro · [`ce5daa0a`](https://github.com/cluaiz/cluaiz-app/commit/ce5daa0a) · 2026-12-14

**ui** (7)

- Describe the track variant, Tabs overflow and the single radius · [`c132a41b`](https://github.com/cluaiz/cluaiz-app/commit/c132a41b) · 2026-12-13
- The ChatWindow show rule, item-list menus and chat borders · [`650d9adb`](https://github.com/cluaiz/cluaiz-app/commit/650d9adb) · 2026-12-14
- Pending rows state what the package does not do · [`0a8c9c6a`](https://github.com/cluaiz/cluaiz-app/commit/0a8c9c6a) · 2026-12-22
- README describes the package without App source paths or dates · [`1eec0301`](https://github.com/cluaiz/cluaiz-app/commit/1eec0301) · 2026-12-22
- Checks section lists package-level checks · [`1bb6479f`](https://github.com/cluaiz/cluaiz-app/commit/1bb6479f) · 2026-12-23
- Run build:extensions before test:sdk-consumer · [`58fa0667`](https://github.com/cluaiz/cluaiz-app/commit/58fa0667) · 2026-12-23
- Describe the shared chat rows · [`f0cd3215`](https://github.com/cluaiz/cluaiz-app/commit/f0cd3215) · 2026-12-26

**readme** (3)

- Tour details move into the GIF's alt text instead of a caption under it · [`ddd62ddb`](https://github.com/cluaiz/cluaiz-app/commit/ddd62ddb) · 2026-11-30
- Voice calls, projects, code, automations, tasks and library of 0.2.0 · [`8be2b41c`](https://github.com/cluaiz/cluaiz-app/commit/8be2b41c) · 2026-12-31
- The architecture guide, the folder list and the area READMEs name what is there · [`adbd7753`](https://github.com/cluaiz/cluaiz-app/commit/adbd7753) · 2026-12-31

**general** (3)

- Remove deleted dropdown and alert banner names · [`2fc6db57`](https://github.com/cluaiz/cluaiz-app/commit/2fc6db57) · 2026-12-13
- The Cluaiz Store in the user guide · [`c81ca440`](https://github.com/cluaiz/cluaiz-app/commit/c81ca440) · 2026-12-27
- Guides, folder list and tests without the parts that left · [`65e9aeb7`](https://github.com/cluaiz/cluaiz-app/commit/65e9aeb7) · 2026-12-31

**app** (2)

- Drop pre-release and not-available wording; hide the two settings that do nothing yet; no Preview label in the title bar · [`56b8525a`](https://github.com/cluaiz/cluaiz-app/commit/56b8525a) · 2026-12-01
- Rename Toolkit to Models & Tools, document Apps launcher and SDK imports · [`6019a957`](https://github.com/cluaiz/cluaiz-app/commit/6019a957) · 2026-12-11

**ui,preview** (2)

- Restore UI subpaths, decisions, checks and pending; correct image zoom · [`64acc280`](https://github.com/cluaiz/cluaiz-app/commit/64acc280) · 2026-12-22
- Wheel zoom works anywhere in the viewer; content also re-exports RichHoverCard · [`6c2121a9`](https://github.com/cluaiz/cluaiz-app/commit/6c2121a9) · 2026-12-22

**chat** (2)

- Pending row for a failed media-only turn · [`588496b5`](https://github.com/cluaiz/cluaiz-app/commit/588496b5) · 2026-12-22
- Pending row for the size of compaction covers · [`e796e9bc`](https://github.com/cluaiz/cluaiz-app/commit/e796e9bc) · 2026-12-23

**contributing** (1)

- Pull request template, PR check and AGENTS.md for coding agents · [`bf3e67b2`](https://github.com/cluaiz/cluaiz-app/commit/bf3e67b2) · 2026-12-01

**community** (1)

- New Discord invite that does not expire (the old one had expired) · [`92da1cef`](https://github.com/cluaiz/cluaiz-app/commit/92da1cef) · 2026-12-04

**ui-chat** (1)

- ChatWindow in the ui README, DESIGN.md and the chat feature README · [`5cd5308f`](https://github.com/cluaiz/cluaiz-app/commit/5cd5308f) · 2026-12-13

**issues** (1)

- The Engine version example is 0.3.0 (beta) · [`3188b01c`](https://github.com/cluaiz/cluaiz-app/commit/3188b01c) · 2026-12-15

**automation** (1)

- Web and data nodes, connections and approvals · [`a20549a5`](https://github.com/cluaiz/cluaiz-app/commit/a20549a5) · 2026-12-22

**sdk** (1)

- Package READMEs for the split packages · [`e9f6c21d`](https://github.com/cluaiz/cluaiz-app/commit/e9f6c21d) · 2026-12-22

**test** (1)

- A voice call of the App with real models · [`b5baf811`](https://github.com/cluaiz/cluaiz-app/commit/b5baf811) · 2026-12-23

**developer** (1)

- Where the API explorer and the SDK are · [`c33b9e9d`](https://github.com/cluaiz/cluaiz-app/commit/c33b9e9d) · 2026-12-27

**store** (1)

- How the Store is built, and the READMEs around it · [`cc2c084a`](https://github.com/cluaiz/cluaiz-app/commit/cc2c084a) · 2026-12-27

**install** (1)

- The macOS note names no version · [`d38666c0`](https://github.com/cluaiz/cluaiz-app/commit/d38666c0) · 2026-12-30

**library** (1)

- The browser test ran in full with Engine 0.4.0 · [`6e5ee4c9`](https://github.com/cluaiz/cluaiz-app/commit/6e5ee4c9) · 2026-12-30

**guide** (1)

- Voice call, Code, projects, agents and storage pages; Store previews and current pictures · [`c6431d41`](https://github.com/cluaiz/cluaiz-app/commit/c6431d41) · 2026-12-31

### Tests

**chat** (12)

- Remove unused DialogContent and DialogHeader mock keys · [`d5160826`](https://github.com/cluaiz/cluaiz-app/commit/d5160826) · 2026-12-13
- Point the prompt field test at its new place in @cluaiz/ui/chat · [`9052d238`](https://github.com/cluaiz/cluaiz-app/commit/9052d238) · 2026-12-13
- A failed prompt keeps its position in the next request; retry sends it once · [`53c208d8`](https://github.com/cluaiz/cluaiz-app/commit/53c208d8) · 2026-12-22
- Context Diagnostics preview test reads the whole saved chat · [`dfb722bb`](https://github.com/cluaiz/cluaiz-app/commit/dfb722bb) · 2026-12-23
- Compaction test matches saved ids exactly · [`28ee98f2`](https://github.com/cluaiz/cluaiz-app/commit/28ee98f2) · 2026-12-23
- The fake voice Engine keeps the real one's timing, limits and long texts · [`7ef69447`](https://github.com/cluaiz/cluaiz-app/commit/7ef69447) · 2026-12-23
- A call test waits for the logged text, not for its first sight · [`8a291a49`](https://github.com/cluaiz/cluaiz-app/commit/8a291a49) · 2026-12-23
- The call tests do not depend on how fast the machine looks · [`df2cfced`](https://github.com/cluaiz/cluaiz-app/commit/df2cfced) · 2026-12-23
- A live answer row means the answer is still being written · [`e8ceebda`](https://github.com/cluaiz/cluaiz-app/commit/e8ceebda) · 2026-12-23
- Two call tests stop and look inside a wider gap · [`c3fa662a`](https://github.com/cluaiz/cluaiz-app/commit/c3fa662a) · 2026-12-23
- Supply the temporary row module in the approval and deletion harnesses · [`5d81cd00`](https://github.com/cluaiz/cluaiz-app/commit/5d81cd00) · 2026-12-23
- A failed first answer also saves the chat's name; the Engine store reads the speech rule · [`468645bc`](https://github.com/cluaiz/cluaiz-app/commit/468645bc) · 2026-12-30

**app** (7)

- Follow component moves into packages/sdk · [`a60eca63`](https://github.com/cluaiz/cluaiz-app/commit/a60eca63) · 2026-12-11
- Supply animated icons in component test harnesses · [`17ae4198`](https://github.com/cluaiz/cluaiz-app/commit/17ae4198) · 2026-12-11
- Supply missing modules in chat, toolkit and CEP test harnesses · [`4c679b64`](https://github.com/cluaiz/cluaiz-app/commit/4c679b64) · 2026-12-11
- Follow the CustomDropdown move into packages/sdk · [`a9553ed0`](https://github.com/cluaiz/cluaiz-app/commit/a9553ed0) · 2026-12-11
- Follow the toast store move into packages/sdk · [`02146491`](https://github.com/cluaiz/cluaiz-app/commit/02146491) · 2026-12-11
- Expect run steps limit 1000 and the seven browser extension capabilities · [`d3fa014d`](https://github.com/cluaiz/cluaiz-app/commit/d3fa014d) · 2026-12-22
- The rail's Library search in the check of the rail · [`da22120c`](https://github.com/cluaiz/cluaiz-app/commit/da22120c) · 2026-12-28

**store** (4)

- Addresses, search, sections from data and samples · [`833f7079`](https://github.com/cluaiz/cluaiz-app/commit/833f7079) · 2026-12-27
- Places, filters, main buttons, recommendation and built-in workspaces · [`daf18d28`](https://github.com/cluaiz/cluaiz-app/commit/daf18d28) · 2026-12-27
- The page in a browser, with old addresses, filters, keyboard and a live download · [`49425276`](https://github.com/cluaiz/cluaiz-app/commit/49425276) · 2026-12-27
- The offline check names its own Installed tab · [`a47871f0`](https://github.com/cluaiz/cluaiz-app/commit/a47871f0) · 2026-12-27

**extensions** (2)

- Artifact runner scaffolds with the connect and UI packs · [`f872bb7b`](https://github.com/cluaiz/cluaiz-app/commit/f872bb7b) · 2026-12-22
- Expect the notify, link, clipboard and file dialog capabilities of the host · [`3e4df61e`](https://github.com/cluaiz/cluaiz-app/commit/3e4df61e) · 2026-12-26

**showcase** (2)

- The gallery runner starts again and the graph check reads the SDK source · [`feda6844`](https://github.com/cluaiz/cluaiz-app/commit/feda6844) · 2026-12-27
- The gallery list expects 29 components and 8 SDK examples · [`f2600f44`](https://github.com/cluaiz/cluaiz-app/commit/f2600f44) · 2026-12-27

**api** (1)

- Prevent documentation exceptions from growing · [`08330215`](https://github.com/cluaiz/cluaiz-app/commit/08330215) · 2026-12-09

**api-explorer** (1)

- Load the shared close stack for the Dropdown · [`7f33d09c`](https://github.com/cluaiz/cluaiz-app/commit/7f33d09c) · 2026-12-26

**developer** (1)

- Old addresses, the switch and the place in the rail · [`85e699ff`](https://github.com/cluaiz/cluaiz-app/commit/85e699ff) · 2026-12-27

**artifacts** (1)

- The check with a real Engine runs on any free port and waits longer for a page · [`46b72c34`](https://github.com/cluaiz/cluaiz-app/commit/46b72c34) · 2026-12-28

**tasks** (1)

- A fixed clock format · [`86123c9d`](https://github.com/cluaiz/cluaiz-app/commit/86123c9d) · 2026-12-30

**tasks,library** (1)

- A held question keeps its own clock, the settings case waits for the start screen, the card menu is open before the arrow keys · [`489242d0`](https://github.com/cluaiz/cluaiz-app/commit/489242d0) · 2026-12-30
