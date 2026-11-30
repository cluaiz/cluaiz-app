## Cluaiz App 0.1.0 (first release)

**425 commits** from [`127a062`](https://github.com/cluaiz/cluaiz-app/commit/127a062) (2026-06-13) to [`e209990`](https://github.com/cluaiz/cluaiz-app/commit/e209990) (2026-11-30). Every commit is listed below; click a hash to open it on GitHub.

[Changelog](https://github.com/cluaiz/cluaiz-app/blob/main/CHANGELOG.md) · [All commits](https://github.com/cluaiz/cluaiz-app/commits/main)

### At a glance

| Kind | Commits |
|---|---:|
| New features | 166 |
| Fixes | 143 |
| Refactors, build, CI and cleanup | 34 |
| Docs | 74 |
| Tests | 8 |
| **Total** | **425** |

### Areas

| Area | New | Fixed | Updated |
|---|---:|---:|---:|
| [Chat](#chat) | 32 | 38 | 4 |
| [Voice and audio](#voice-and-audio) | 8 | 7 | 0 |
| [API explorer](#api-explorer) | 19 | 11 | 1 |
| [Models and catalogue](#models-and-catalogue) | 20 | 20 | 1 |
| [Toolkit and tools](#toolkit-and-tools) | 23 | 9 | 1 |
| [Workspace, files and editor](#workspace-files-and-editor) | 14 | 12 | 3 |
| [Settings and themes](#settings-and-themes) | 9 | 14 | 3 |
| [Automation](#automation) | 6 | 3 | 0 |
| [Layout, navigation and UI](#layout-navigation-and-ui) | 23 | 18 | 9 |
| [Desktop, Engine link and release](#desktop-engine-link-and-release) | 12 | 11 | 7 |
| [Other](#other) | 0 | 0 | 5 |
| [Docs](#docs) | | | 74 |
| [Tests](#tests) | | | 8 |

### Chat

**New**

- Add parity attachment menu with dynamic tools and reusable toggle · [`cf9d506`](https://github.com/cluaiz/cluaiz-app/commit/cf9d506) · 2026-09-27
- Decouple think_mode, reasoning_effort, response_length and polish submenu layout · [`e163ac1`](https://github.com/cluaiz/cluaiz-app/commit/e163ac1) · 2026-09-27
- Implement live telemetry, tool call accordion, and chat workspace enhancements · [`1e0cfce`](https://github.com/cluaiz/cluaiz-app/commit/1e0cfce) · 2026-09-29
- Modernize unboxed message layout, dynamic bubble accents, and clean tool telemetry · [`62cab85`](https://github.com/cluaiz/cluaiz-app/commit/62cab85) · 2026-09-29
- Add real-time human-in-the-loop permission approval card and capability flow · [`e048f8d`](https://github.com/cluaiz/cluaiz-app/commit/e048f8d) · 2026-10-02
- Improve real-time streaming, tool call detection, and offline connection guard · [`f5fc738`](https://github.com/cluaiz/cluaiz-app/commit/f5fc738) · 2026-10-04
- Add dynamic greeting with time-aware salutations and lottie emoji · [`eff4ce4`](https://github.com/cluaiz/cluaiz-app/commit/eff4ce4) · 2026-10-07
- Add voice input control and audio reactive glow integration · [`e9fc197`](https://github.com/cluaiz/cluaiz-app/commit/e9fc197) · 2026-10-13
- Integrate compact attachment deck inside input with clean borders and edge fade · [`b89fd23`](https://github.com/cluaiz/cluaiz-app/commit/b89fd23) · 2026-10-14
- Integrate attachment serialization, message chips, and inference docs · [`97a0308`](https://github.com/cluaiz/cluaiz-app/commit/97a0308) · 2026-10-15
- Unify staging deck with message bubble slider, restore 5-category rich cards, and allow attachment-only prompts · [`00d2084`](https://github.com/cluaiz/cluaiz-app/commit/00d2084) · 2026-10-16
- Optimize send lifecycle, SSE streaming, and client tests · [`1343ef8`](https://github.com/cluaiz/cluaiz-app/commit/1343ef8) · 2026-10-17
- Implement voice dictation, input controls, and settings · [`5d45f06`](https://github.com/cluaiz/cluaiz-app/commit/5d45f06) · 2026-10-18
- Implement independent scroll, adaptive smoke mask, and portal preview · [`3f69147`](https://github.com/cluaiz/cluaiz-app/commit/3f69147) · 2026-10-19
- Add queued prompt edit action, flush shoulder inset, and auto-dispatch · [`ad3d2bf`](https://github.com/cluaiz/cluaiz-app/commit/ad3d2bf) · 2026-10-19
- Attach docked reply tab, multi-paragraph highlight and silent paste · [`aadd928`](https://github.com/cluaiz/cluaiz-app/commit/aadd928) · 2026-10-20
- Enable multi-node word highlighting across code and formatted blocks · [`c52d080`](https://github.com/cluaiz/cluaiz-app/commit/c52d080) · 2026-10-20
- Enhance sidebar filtering, disk persistence, and workspace attachment preview · [`c3358c2`](https://github.com/cluaiz/cluaiz-app/commit/c3358c2) · 2026-10-21
- Attachment staging, serialization, and message bubble improvements · [`e343db0`](https://github.com/cluaiz/cluaiz-app/commit/e343db0) · 2026-10-21
- Improve ChatInput attachments, effort selector, and send button states · [`f7679fd`](https://github.com/cluaiz/cluaiz-app/commit/f7679fd) · 2026-10-22
- Add scoped AI Memory note controls · [`31f6170`](https://github.com/cluaiz/cluaiz-app/commit/31f6170) · 2026-10-28
- Add conversation memory and context diagnostics panels · [`4449fc8`](https://github.com/cluaiz/cluaiz-app/commit/4449fc8) · 2026-10-28
- Add offline Engine retry action · [`125adeb`](https://github.com/cluaiz/cluaiz-app/commit/125adeb) · 2026-10-29
- Add spring reveal to sidebar scrolling · [`f85fc20`](https://github.com/cluaiz/cluaiz-app/commit/f85fc20) · 2026-10-30
- Approvals as a card on the input, and a notification with Approve and Reject · [`efb3a11`](https://github.com/cluaiz/cluaiz-app/commit/efb3a11) · 2026-11-13
- The approval card offers Allow in chat, so a tool asked about again in the same chat runs without a new question for an hour · [`aa5be9d`](https://github.com/cluaiz/cluaiz-app/commit/aa5be9d) · 2026-11-22
- The model picker moves to the chat's top bar, and a settings panel beside the chat sets the system prompt and sampling per chat and shows live RAM, VRAM and the loaded model's plan (always, while open or off) · [`e626bc0`](https://github.com/cluaiz/cluaiz-app/commit/e626bc0) · 2026-11-23
- Chat settings move to a window from the + menu and the effort popover, with sliders, the thinking budget and Advanced; this chat's approval mode is a picker in the input; live RAM and VRAM sit beside the context meter · [`4a26361`](https://github.com/cluaiz/cluaiz-app/commit/4a26361) · 2026-11-23
- A chat menu in the top bar with search (marks matches as you type, filters by files, code, starred, reactions and date), select, export as Markdown or JSON, archive and delete; the + button's round background is centred · [`09f9572`](https://github.com/cluaiz/cluaiz-app/commit/09f9572) · 2026-11-23
- The go-to-bottom button spins while the answer is still being written below, and shows its arrow on hover · [`42de3d0`](https://github.com/cluaiz/cluaiz-app/commit/42de3d0) · 2026-11-23
- The go-to-bottom button shows the chat's bouncing dots (shared TypingDots) while the answer is written, instead of a spinner · [`78d5356`](https://github.com/cluaiz/cluaiz-app/commit/78d5356) · 2026-11-23
- The menu of your last message offers Edit, which puts it back in the input to change and send again · [`b0d2981`](https://github.com/cluaiz/cluaiz-app/commit/b0d2981) · 2026-11-23

**Fixed**

- Synchronize border glow beam and shadow flow on speech · [`d1fe257`](https://github.com/cluaiz/cluaiz-app/commit/d1fe257) · 2026-10-14
- Resolve input blowout, anchor attach popover, unify snippet theme, and fix drag-drop card removal · [`31a2a16`](https://github.com/cluaiz/cluaiz-app/commit/31a2a16) · 2026-10-15
- Correct unread counter contrast and center ribbon modal with theme tokens · [`447e9ac`](https://github.com/cluaiz/cluaiz-app/commit/447e9ac) · 2026-10-17
- Keep phrases under the 30 s STT window, drop leading silence, commit phrases in spoken order, ignore late readings · [`aa49541`](https://github.com/cluaiz/cluaiz-app/commit/aa49541) · 2026-10-19
- Typing, deleting or pasting in the box stops the microphone so dictation never overwrites it · [`a657652`](https://github.com/cluaiz/cluaiz-app/commit/a657652) · 2026-10-19
- Prevent old chat resurrection on new chat browser refresh · [`73465ef`](https://github.com/cluaiz/cluaiz-app/commit/73465ef) · 2026-10-19
- Align user speech bubble tail flush with border and remove header · [`d4a4ddc`](https://github.com/cluaiz/cluaiz-app/commit/d4a4ddc) · 2026-10-20
- Apply hairline input border and top message smoke fade mask · [`5fa5755`](https://github.com/cluaiz/cluaiz-app/commit/5fa5755) · 2026-10-20
- Offer audio and video in attachment picker · [`2adc517`](https://github.com/cluaiz/cluaiz-app/commit/2adc517) · 2026-10-21
- Migrate controls and context reads to shared CEP adapters · [`ba2a26c`](https://github.com/cluaiz/cluaiz-app/commit/ba2a26c) · 2026-10-26
- Apply only acknowledged approval decisions · [`5fa19ed`](https://github.com/cluaiz/cluaiz-app/commit/5fa19ed) · 2026-10-27
- Enable adaptive history mode, 1-word card search, and right-click memory menu · [`f2f3209`](https://github.com/cluaiz/cluaiz-app/commit/f2f3209) · 2026-10-28
- Clear cancelled inspection state and label scores · [`ae6de1f`](https://github.com/cluaiz/cluaiz-app/commit/ae6de1f) · 2026-10-29
- Share composer settings with explicit preview · [`0ba8dc5`](https://github.com/cluaiz/cluaiz-app/commit/0ba8dc5) · 2026-10-29
- A waiting approval is marked expired when its turn ends; the card stayed above the input though the Engine no longer waited · [`67be4da`](https://github.com/cluaiz/cluaiz-app/commit/67be4da) · 2026-11-22
- The greeting animation passes only the props its player takes; animationData reached the DOM and React warned on every chat page · [`6b4977f`](https://github.com/cluaiz/cluaiz-app/commit/6b4977f) · 2026-11-22
- Every approval of one answer stays in the chat with its outcome; a second call overwrote the first, so an approved web search showed only "Approval expired" · [`eafcd92`](https://github.com/cluaiz/cluaiz-app/commit/eafcd92) · 2026-11-22
- The model picker shows each model's logo: a local model's from the catalogue, a cloud model's maker or provider logo, else the plain icon · [`2d20592`](https://github.com/cluaiz/cluaiz-app/commit/2d20592) · 2026-11-23
- Choosing Date in the search filters closes the filter menu so the calendar is not drawn under it · [`466ba91`](https://github.com/cluaiz/cluaiz-app/commit/466ba91) · 2026-11-23
- The top bar has the same gap on the left and right · [`1e818bf`](https://github.com/cluaiz/cluaiz-app/commit/1e818bf) · 2026-11-23
- Edit keeps the chat as it is and puts the message in the input with an Edit tab; only sending the edit replaces that message and its answer · [`2497631`](https://github.com/cluaiz/cluaiz-app/commit/2497631) · 2026-11-23
- The chat pane sizes by its own width: 300px minimum beside a workspace, compact toolbar, popovers kept inside, words no longer split mid-word, short telemetry and code-block headers · [`623dad3`](https://github.com/cluaiz/cluaiz-app/commit/623dad3) · 2026-11-23
- The chat pane scales its whole content down in steps as it narrows (0.94 to 0.8), like a phone screen · [`60824cd`](https://github.com/cluaiz/cluaiz-app/commit/60824cd) · 2026-11-23
- Model picker list is taller and scrolls to the chosen model, has a search past six models, and always offers Install models and Add provider · [`353f42f`](https://github.com/cluaiz/cluaiz-app/commit/353f42f) · 2026-11-23
- Live speed stats stay on one line while an answer streams; a narrow chat shows speed and tokens only, VRAM from 448px · [`890071c`](https://github.com/cluaiz/cluaiz-app/commit/890071c) · 2026-11-23
- The model dropdown reads installed models and providers again each time it opens and after a Toolkit install or removal, without emptying the list · [`0e21244`](https://github.com/cluaiz/cluaiz-app/commit/0e21244) · 2026-11-23
- Render only structured tool calls as activity · [`e58d854`](https://github.com/cluaiz/cluaiz-app/commit/e58d854) · 2026-11-25
- Show denied and failed tool results · [`ef63af1`](https://github.com/cluaiz/cluaiz-app/commit/ef63af1) · 2026-11-25
- Expire approval cards at the engine deadline · [`78df6e0`](https://github.com/cluaiz/cluaiz-app/commit/78df6e0) · 2026-11-25
- Skip redundant scroll state updates · [`3dde2be`](https://github.com/cluaiz/cluaiz-app/commit/3dde2be) · 2026-11-25
- Avoid refetching context for streamed tokens · [`f1eb7da`](https://github.com/cluaiz/cluaiz-app/commit/f1eb7da) · 2026-11-25
- Show Engine model load progress · [`1d52c0b`](https://github.com/cluaiz/cluaiz-app/commit/1d52c0b) · 2026-11-27
- Timestamp system readings · [`9dcb1de`](https://github.com/cluaiz/cluaiz-app/commit/9dcb1de) · 2026-11-27
- Chat history comes only from the Engine; no hidden local copy, read errors shown in the sidebar · [`fbff7e4`](https://github.com/cluaiz/cluaiz-app/commit/fbff7e4) · 2026-11-28
- The @ list opens under the typed @, and a picked tool's chip shows the tool's own logo · [`d018048`](https://github.com/cluaiz/cluaiz-app/commit/d018048) · 2026-11-29
- Context panel counts the model the chat runs on, shows no assumed sizes, and follows the theme · [`744944e`](https://github.com/cluaiz/cluaiz-app/commit/744944e) · 2026-11-29
- Say that effort and Thinking Mode are the default for all chats and the same setting as Think Mode · [`b506f14`](https://github.com/cluaiz/cluaiz-app/commit/b506f14) · 2026-11-29
- Count tokens, not stream chunks, and leave tool wait out of tokens per second · [`8c322af`](https://github.com/cluaiz/cluaiz-app/commit/8c322af) · 2026-11-30

**Updated**

- Resize stop and send buttons to compact toolbar size · [`786a7be`](https://github.com/cluaiz/cluaiz-app/commit/786a7be) · 2026-10-16
- Restore clean plain text input and stabilize chat message bubbles · [`b6cb0d2`](https://github.com/cluaiz/cluaiz-app/commit/b6cb0d2) · 2026-10-17
- Streamline layout state, router navigation, and speech sync · [`2d798c3`](https://github.com/cluaiz/cluaiz-app/commit/2d798c3) · 2026-10-20
- Compact a conversation into a summary from the context popover, or on its own at 80% context · [`e84a06c`](https://github.com/cluaiz/cluaiz-app/commit/e84a06c) · 2026-10-31

### Voice and audio

**New**

- Add audio engine endpoints and client bindings · [`29af5e3`](https://github.com/cluaiz/cluaiz-app/commit/29af5e3) · 2026-10-18
- Choose the languages you speak; the microphone identifies each phrase among them · [`7768c28`](https://github.com/cluaiz/cluaiz-app/commit/7768c28) · 2026-10-19
- Add real-time word highlighting and cached audio playback · [`2c94cb5`](https://github.com/cluaiz/cluaiz-app/commit/2c94cb5) · 2026-10-19
- Show chosen languages the current speech model does not know as skipped · [`092442e`](https://github.com/cluaiz/cluaiz-app/commit/092442e) · 2026-10-19
- Integrate tts voices, stt languages, and auto-search dropdowns in engine settings · [`8560a9c`](https://github.com/cluaiz/cluaiz-app/commit/8560a9c) · 2026-10-19
- Add persistent tts settings service and voice selection modal · [`59607be`](https://github.com/cluaiz/cluaiz-app/commit/59607be) · 2026-10-20
- Sync playback state with os and browser media session api · [`dbb5186`](https://github.com/cluaiz/cluaiz-app/commit/dbb5186) · 2026-10-20
- Pin top audio player, add hover-reveal close button, and click-to-jump timer · [`7ac3d85`](https://github.com/cluaiz/cluaiz-app/commit/7ac3d85) · 2026-10-21

**Fixed**

- Strip markdown horizontal rules and visual symbols from TTS speech · [`d6e50bc`](https://github.com/cluaiz/cluaiz-app/commit/d6e50bc) · 2026-10-18
- Keep completed-message speech queued until synthesis settles · [`4ebd97c`](https://github.com/cluaiz/cluaiz-app/commit/4ebd97c) · 2026-10-19
- Calibrate speech waveform frequency spectrum and left-to-right sweep · [`b7be9d0`](https://github.com/cluaiz/cluaiz-app/commit/b7be9d0) · 2026-10-20
- Retry speech admission with bounded cancellation · [`6db32a5`](https://github.com/cluaiz/cluaiz-app/commit/6db32a5) · 2026-10-21
- Notify playback of speech preference changes · [`6af18ef`](https://github.com/cluaiz/cluaiz-app/commit/6af18ef) · 2026-10-21
- Buffer coherent speech and preserve playback lifecycle · [`405ebeb`](https://github.com/cluaiz/cluaiz-app/commit/405ebeb) · 2026-10-21
- Migrate voice and language discovery to CEP · [`c68c50b`](https://github.com/cluaiz/cluaiz-app/commit/c68c50b) · 2026-10-26

### API explorer

**New**

- Add dynamic multi-format live preview and dual split layout switcher · [`431ac14`](https://github.com/cluaiz/cluaiz-app/commit/431ac14) · 2026-09-29
- Add filesystem endpoints, approval APIs, and auto bearer auth in API workspace · [`ab228b7`](https://github.com/cluaiz/cluaiz-app/commit/ab228b7) · 2026-10-02
- Modularize unified frontend client and transport services · [`ab6c5e4`](https://github.com/cluaiz/cluaiz-app/commit/ab6c5e4) · 2026-10-04
- Persist split view, sync url routes, and modernize request header · [`7eb330a`](https://github.com/cluaiz/cluaiz-app/commit/7eb330a) · 2026-10-12
- Add context-aware model filtering by endpoint and enable plan models · [`6ad1256`](https://github.com/cluaiz/cluaiz-app/commit/6ad1256) · 2026-10-13
- Register pick_folder endpoint in api explorer catalog and docs · [`6a96441`](https://github.com/cluaiz/cluaiz-app/commit/6a96441) · 2026-10-13
- Complete audio speech and transcriptions schemas and documentation · [`d0dc3a0`](https://github.com/cluaiz/cluaiz-app/commit/d0dc3a0) · 2026-10-18
- Conditionally render response panel and add schema reset button · [`6453ccd`](https://github.com/cluaiz/cluaiz-app/commit/6453ccd) · 2026-10-18
- Integrate audio visualizer and model selector · [`ad011e5`](https://github.com/cluaiz/cluaiz-app/commit/ad011e5) · 2026-10-18
- Add GET /v1/audio/voices and /v1/audio/languages, the languages field, and sync audio docs · [`6e69f18`](https://github.com/cluaiz/cluaiz-app/commit/6e69f18) · 2026-10-19
- Language field on /v1/audio/speech and synced speech docs · [`0df3f30`](https://github.com/cluaiz/cluaiz-app/commit/0df3f30) · 2026-10-19
- Enhanced API explorer with embedding and ingest examples · [`33dca92`](https://github.com/cluaiz/cluaiz-app/commit/33dca92) · 2026-10-21
- Add /v1/audio/execute and document remove/cache errors · [`10ded9f`](https://github.com/cluaiz/cluaiz-app/commit/10ded9f) · 2026-10-23
- Derive references and examples from engine docs · [`57dbf67`](https://github.com/cluaiz/cluaiz-app/commit/57dbf67) · 2026-10-26
- Add interactive architecture overview · [`851ff38`](https://github.com/cluaiz/cluaiz-app/commit/851ff38) · 2026-10-27
- Add reset control for the architecture graph · [`a5e0635`](https://github.com/cluaiz/cluaiz-app/commit/a5e0635) · 2026-10-28
- Add conversation memory and context inspection adapters · [`2a295f1`](https://github.com/cluaiz/cluaiz-app/commit/2a295f1) · 2026-10-28
- Expose progress resume and cancellation · [`5f64333`](https://github.com/cluaiz/cluaiz-app/commit/5f64333) · 2026-10-29
- Add memory.import adapter for external-mode RAM recovery · [`2c76fc1`](https://github.com/cluaiz/cluaiz-app/commit/2c76fc1) · 2026-10-30

**Fixed**

- Align endpoint schemas and types with engine routes · [`ea15ce8`](https://github.com/cluaiz/cluaiz-app/commit/ea15ce8) · 2026-09-29
- Align ingestion and embedding contracts · [`e1adc5a`](https://github.com/cluaiz/cluaiz-app/commit/e1adc5a) · 2026-10-21
- Expose compatible GGUF embedding models · [`e28b256`](https://github.com/cluaiz/cluaiz-app/commit/e28b256) · 2026-10-21
- Wait for the engine's real install result · [`6ac3d95`](https://github.com/cluaiz/cluaiz-app/commit/6ac3d95) · 2026-10-23
- Read MCP servers from the engine's mcp_servers field · [`d00bf45`](https://github.com/cluaiz/cluaiz-app/commit/d00bf45) · 2026-10-23
- Expand architecture details in graph and correct zoom · [`240710a`](https://github.com/cluaiz/cluaiz-app/commit/240710a) · 2026-10-28
- Preserve graph context and reuse Mermaid rendering · [`dda2cad`](https://github.com/cluaiz/cluaiz-app/commit/dda2cad) · 2026-10-28
- Repaint graph text at the current zoom scale · [`8d146a2`](https://github.com/cluaiz/cluaiz-app/commit/8d146a2) · 2026-10-28
- Place graph expansions in nearby free space · [`db74829`](https://github.com/cluaiz/cluaiz-app/commit/db74829) · 2026-10-28
- Explorer model list includes cloud provider models, and accent buttons keep readable text · [`82c0cd0`](https://github.com/cluaiz/cluaiz-app/commit/82c0cd0) · 2026-11-29
- Response and code snippets use the read-only code editor, and the snippet tab text stays readable · [`5abd67b`](https://github.com/cluaiz/cluaiz-app/commit/5abd67b) · 2026-11-29

**Updated**

- Drop retired control and ingest-file callers; API Explorer lists Automation methods · [`f301650`](https://github.com/cluaiz/cluaiz-app/commit/f301650) · 2026-11-12

### Models and catalogue

**New**

- Browse website models and registry tools · [`709014a`](https://github.com/cluaiz/cluaiz-app/commit/709014a) · 2026-10-27
- Restore tracked installs and expose task controls · [`ff89d55`](https://github.com/cluaiz/cluaiz-app/commit/ff89d55) · 2026-10-29
- Finish browsing and explicit download fallback · [`930a321`](https://github.com/cluaiz/cluaiz-app/commit/930a321) · 2026-10-30
- Implement 3-tier model browsing, list view explorer, and html sanitization · [`0967675`](https://github.com/cluaiz/cluaiz-app/commit/0967675) · 2026-10-30
- Add family master cards with models horizontal slider and wave scrubber · [`db3f881`](https://github.com/cluaiz/cluaiz-app/commit/db3f881) · 2026-10-30
- Add cards drag-to-scroll, edge fade shadows, and square-dots quantization stepper · [`e424f01`](https://github.com/cluaiz/cluaiz-app/commit/e424f01) · 2026-10-30
- Adaptive layout - 100% full width for 1 model, 50-50 grid for 2 models, slider for 3+ · [`760aaaa`](https://github.com/cluaiz/cluaiz-app/commit/760aaaa) · 2026-10-30
- Breadcrumb in sticky header, atmospheric smoke hero logo, and detailed quant preview list · [`76c3287`](https://github.com/cluaiz/cluaiz-app/commit/76c3287) · 2026-10-30
- Hide header title on detail pages and dissolve family logo into background · [`f2f60d7`](https://github.com/cluaiz/cluaiz-app/commit/f2f60d7) · 2026-10-30
- Apply all-sided radial dissolve mask to family hero logo watermark · [`436416b`](https://github.com/cluaiz/cluaiz-app/commit/436416b) · 2026-10-31
- Redesign model detail hero banner with all-sided radial watermark logo · [`5ef0fe2`](https://github.com/cluaiz/cluaiz-app/commit/5ef0fe2) · 2026-10-31
- Make family header and model cards clickable, remove view all button, and sync url search params · [`853c26f`](https://github.com/cluaiz/cluaiz-app/commit/853c26f) · 2026-10-31
- Remove download and details buttons from slider card · [`9a721b9`](https://github.com/cluaiz/cluaiz-app/commit/9a721b9) · 2026-10-31
- Redesign family detail page with borderless layout and model slider · [`977758f`](https://github.com/cluaiz/cluaiz-app/commit/977758f) · 2026-10-31
- Completely remove legacy flat grid view of models · [`3c47a35`](https://github.com/cluaiz/cluaiz-app/commit/3c47a35) · 2026-10-31
- Add hardware recommendation, dynamic specs panel, and quant download controls · [`14bd5da`](https://github.com/cluaiz/cluaiz-app/commit/14bd5da) · 2026-10-31
- Dialog for a cloud provider's key and base URL · [`aa7a618`](https://github.com/cluaiz/cluaiz-app/commit/aa7a618) · 2026-11-14
- Add CEP model load progress, load history UI, and post-load hardware split diagram · [`3345aff`](https://github.com/cluaiz/cluaiz-app/commit/3345aff) · 2026-11-20
- Provider catalogue data and logos for cloud models · [`154828b`](https://github.com/cluaiz/cluaiz-app/commit/154828b) · 2026-11-29
- One model list with Local and Cloud tabs and family groups for chat and the API explorer · [`44c5295`](https://github.com/cluaiz/cluaiz-app/commit/44c5295) · 2026-11-29

**Fixed**

- Migrate inventory and chat selection to CEP · [`20e136d`](https://github.com/cluaiz/cluaiz-app/commit/20e136d) · 2026-10-26
- Restore last acknowledged config on failed debounced save · [`56fb60d`](https://github.com/cluaiz/cluaiz-app/commit/56fb60d) · 2026-10-26
- Migrate lifecycle and header actions to CEP · [`dd820f0`](https://github.com/cluaiz/cluaiz-app/commit/dd820f0) · 2026-10-27
- Connect Inspector metadata and preserve action state · [`e643aa8`](https://github.com/cluaiz/cluaiz-app/commit/e643aa8) · 2026-10-27
- Surface replaced and already tracked operations · [`511dbe5`](https://github.com/cluaiz/cluaiz-app/commit/511dbe5) · 2026-10-29
- Compact card layout and Toolkit navigation per App theme · [`46ee8d5`](https://github.com/cluaiz/cluaiz-app/commit/46ee8d5) · 2026-10-30
- Lock card width and handle single vs multiple quantization slider · [`03b2d34`](https://github.com/cluaiz/cluaiz-app/commit/03b2d34) · 2026-10-30
- Fluid responsive card width, font scaling and mobile view alignment · [`7aa91fc`](https://github.com/cluaiz/cluaiz-app/commit/7aa91fc) · 2026-10-30
- 300px extreme mobile view optimization with 2-tier bottom bar and compact spacing · [`a819b7d`](https://github.com/cluaiz/cluaiz-app/commit/a819b7d) · 2026-10-30
- Resolve CDN logo URL and apply smooth linear gradient smoke watermark · [`10aa42e`](https://github.com/cluaiz/cluaiz-app/commit/10aa42e) · 2026-10-31
- Unify navigation to borderless detail page from sidebar and card clicks · [`0e4ff51`](https://github.com/cluaiz/cluaiz-app/commit/0e4ff51) · 2026-10-31
- Resolve logo cut-off with top-aligned smooth radial mask and make landing cards fully clickable · [`eeffad0`](https://github.com/cluaiz/cluaiz-app/commit/eeffad0) · 2026-10-31
- Position hero logo flush to top with ambient shadow without circular clipping and fix landing navigation · [`9e40363`](https://github.com/cluaiz/cluaiz-app/commit/9e40363) · 2026-10-31
- Seamlessly blend square logos into background with soft 4-way elliptical feathering · [`1080d05`](https://github.com/cluaiz/cluaiz-app/commit/1080d05) · 2026-10-31
- The Engine events watcher first reads the newest events and looks again after an Engine restart; it read the oldest 50 and kept a cursor the restarted Engine never reached · [`b885196`](https://github.com/cluaiz/cluaiz-app/commit/b885196) · 2026-11-22
- A model whose packages the registry could not look up on Hugging Face says so with Try again instead of 0 packages, and an install of its repository stays Installed · [`d0eecca`](https://github.com/cluaiz/cluaiz-app/commit/d0eecca) · 2026-11-22
- A Hugging Face timeout at the registry keeps the last saved packages of the same model, the model registry gets 45 s to answer, and a model without packages shows no empty bar · [`c6c312b`](https://github.com/cluaiz/cluaiz-app/commit/c6c312b) · 2026-11-22
- A reload during a slow first read loads the list instead of 'temporarily limited', a failed list says why with Try again and no empty family page, the package bar follows the row's first card, and a paused download keeps its card and Pause shows the percent · [`9959f86`](https://github.com/cluaiz/cluaiz-app/commit/9959f86) · 2026-11-22
- Family and view come only from the URL defaults (work from another agent, committed on the owner's request) · [`11f715e`](https://github.com/cluaiz/cluaiz-app/commit/11f715e) · 2026-11-23
- Refresh the Installed count when a download ends, also when the model page was closed · [`234d601`](https://github.com/cluaiz/cluaiz-app/commit/234d601) · 2026-11-30

**Updated**

- Use exact 1:1 cluaiz.com waveform scrubber and clean card styling · [`dfcc9f1`](https://github.com/cluaiz/cluaiz-app/commit/dfcc9f1) · 2026-10-30

### Toolkit and tools

**New**

- Add interactive tool inspector modal and offline guard · [`2ed710c`](https://github.com/cluaiz/cluaiz-app/commit/2ed710c) · 2026-10-04
- Add dedicated /tools workspace view and remove tools tab from settings · [`0308a44`](https://github.com/cluaiz/cluaiz-app/commit/0308a44) · 2026-10-04
- Add extensions contract, runtime, and registry · [`7ef3edf`](https://github.com/cluaiz/cluaiz-app/commit/7ef3edf) · 2026-10-26
- Integrate native tauri extensions, packages devkit, and UI workspaces · [`bb81a51`](https://github.com/cluaiz/cluaiz-app/commit/bb81a51) · 2026-10-26
- Create unified landing hub and 1-click contextual navigation · [`c0e26c2`](https://github.com/cluaiz/cluaiz-app/commit/c0e26c2) · 2026-10-30
- Remove Hub Overview and split into 6 dedicated categories · [`c592f35`](https://github.com/cluaiz/cluaiz-app/commit/c592f35) · 2026-10-30
- Add reusable sticky catalogue header with collapsible filter toggle · [`7eeda2c`](https://github.com/cluaiz/cluaiz-app/commit/7eeda2c) · 2026-10-30
- Place installed tab first, crisp tab pills, and remove redundant tools settings toolbar · [`c9ad13d`](https://github.com/cluaiz/cluaiz-app/commit/c9ad13d) · 2026-10-30
- Integrate catalogue sticky header and search filter in app extensions · [`ae6263c`](https://github.com/cluaiz/cluaiz-app/commit/ae6263c) · 2026-10-30
- Replace sticky header with persistent models second sidebar directory · [`d046ac7`](https://github.com/cluaiz/cluaiz-app/commit/d046ac7) · 2026-10-31
- Right-align filter flyout, move back navigation to title bar, and add scroll reveal animation · [`b52f838`](https://github.com/cluaiz/cluaiz-app/commit/b52f838) · 2026-10-31
- Render filter dropdown via portal and keep models list page active on sidebar selection · [`c9f8fdc`](https://github.com/cluaiz/cluaiz-app/commit/c9f8fdc) · 2026-10-31
- Fix sidebar to permanently remain active and expanded without hiding · [`bfbcd8a`](https://github.com/cluaiz/cluaiz-app/commit/bfbcd8a) · 2026-10-31
- Match APIs sidebar behavior with default expanded, close button enabled, and hover flyout when collapsed · [`f79d85b`](https://github.com/cluaiz/cluaiz-app/commit/f79d85b) · 2026-10-31
- Model catalogue, cloud providers and shared sidebar list · [`1dea56f`](https://github.com/cluaiz/cluaiz-app/commit/1dea56f) · 2026-11-13
- Show each tool's permissions and the settings it reads · [`aa0e7d3`](https://github.com/cluaiz/cluaiz-app/commit/aa0e7d3) · 2026-11-13
- MCP, skills and plugins pages like the models pages; pause and resume model downloads · [`43f8300`](https://github.com/cluaiz/cluaiz-app/commit/43f8300) · 2026-11-13
- One sidebar for every section; remove the separate Tools and Showroom pages · [`08318b4`](https://github.com/cluaiz/cluaiz-app/commit/08318b4) · 2026-11-13
- An installed tool's page opens one settings dialog for run mode, permissions, keys, cache and uninstall; the install question is a card per permission with a desktop notification, and permissions the security mode allowed are named · [`b3c3162`](https://github.com/cluaiz/cluaiz-app/commit/b3c3162) · 2026-11-22
- A tool's header shows Installed, On and Manage, with one plain line on what it uses and its API keys; Manage opens Access, API keys and Advanced tabs · [`369cac1`](https://github.com/cluaiz/cluaiz-app/commit/369cac1) · 2026-11-22
- A tool's details and files share one card with Details and Files tabs; details show only stated facts in plain labels, and a binary file such as .wasm is explained instead of a UTF-8 error · [`c79933e`](https://github.com/cluaiz/cluaiz-app/commit/c79933e) · 2026-11-22
- A model's page has one top card with size, download and run command, and plain Details rows without Unknown values; uninstall moves to Details · [`0a4b71d`](https://github.com/cluaiz/cluaiz-app/commit/0a4b71d) · 2026-11-22
- A model's package is one bar (size, format, Download or Installed with uninstall) with facts the hero lacks as chips; the size picker marks every installed package · [`80db56a`](https://github.com/cluaiz/cluaiz-app/commit/80db56a) · 2026-11-22

**Fixed**

- Share CEP catalog discovery across existing consumers · [`16f23a9`](https://github.com/cluaiz/cluaiz-app/commit/16f23a9) · 2026-10-26
- Await CEP install outcomes and migrate removal · [`513418d`](https://github.com/cluaiz/cluaiz-app/commit/513418d) · 2026-10-26
- Connect settings and cache controls to CEP · [`31ec1d9`](https://github.com/cluaiz/cluaiz-app/commit/31ec1d9) · 2026-10-26
- Migrate package file operations and guard Inspector reads · [`4c56c2a`](https://github.com/cluaiz/cluaiz-app/commit/4c56c2a) · 2026-10-27
- Route explicit tool calls through CEP · [`f508761`](https://github.com/cluaiz/cluaiz-app/commit/f508761) · 2026-10-27
- Migrate per-chat tool bindings to CEP · [`09ea7a3`](https://github.com/cluaiz/cluaiz-app/commit/09ea7a3) · 2026-10-27
- Remove intrusive persistent task status card from catalogue top · [`7e4cbcc`](https://github.com/cluaiz/cluaiz-app/commit/7e4cbcc) · 2026-10-30
- The permissions button shows short counts with icons, and on a phone the tool header keeps to two lines with uninstall in the settings dialog · [`7fa48ef`](https://github.com/cluaiz/cluaiz-app/commit/7fa48ef) · 2026-11-22
- The small hold button is the size of the small button so Download, Pause and Resume do not jump; a resumed download starts from its paused percent; the selected model card stands out · [`c8f0279`](https://github.com/cluaiz/cluaiz-app/commit/c8f0279) · 2026-11-22

**Updated**

- Clean Models header and position Browse and Installed tabs below sticky header · [`87ed5ef`](https://github.com/cluaiz/cluaiz-app/commit/87ed5ef) · 2026-10-30

### Workspace, files and editor

**New**

- Add full-featured monaco diff editor and fix options types · [`306f33f`](https://github.com/cluaiz/cluaiz-app/commit/306f33f) · 2026-09-29
- Add dual-mode agentic code workspace and in-chat code block editor · [`1c3ec86`](https://github.com/cluaiz/cluaiz-app/commit/1c3ec86) · 2026-09-29
- Implement shallow directory loading and instant action response · [`fcb4d48`](https://github.com/cluaiz/cluaiz-app/commit/fcb4d48) · 2026-10-01
- Modernize audio, video, image, pdf and binary file previews · [`d79347b`](https://github.com/cluaiz/cluaiz-app/commit/d79347b) · 2026-10-04
- Enhance monaco code editor, diff viewer and theme tokens · [`873ac3c`](https://github.com/cluaiz/cluaiz-app/commit/873ac3c) · 2026-10-04
- Enhance context chips flow, editor file navigation, and theme selection styles · [`d520c9d`](https://github.com/cluaiz/cluaiz-app/commit/d520c9d) · 2026-10-13
- Decouple UI chat storage from legacy engine and deduplicate messages · [`cd6d1a9`](https://github.com/cluaiz/cluaiz-app/commit/cd6d1a9) · 2026-10-18
- Implement EngineFsChatStorageDriver via centralized api client · [`6d23828`](https://github.com/cluaiz/cluaiz-app/commit/6d23828) · 2026-10-18
- Move chats to data/chats, clean ghost payloads, use readable IDs, and sync URL routing · [`4ce9fc6`](https://github.com/cluaiz/cluaiz-app/commit/4ce9fc6) · 2026-10-18
- Responsive hub redesign and unified action dropdown system · [`16957b1`](https://github.com/cluaiz/cluaiz-app/commit/16957b1) · 2026-10-21
- Notion-style notebook hub with books, pages, and shelf UI · [`6b2147b`](https://github.com/cluaiz/cluaiz-app/commit/6b2147b) · 2026-10-21
- Add inline creation and editable themed covers · [`429d6d1`](https://github.com/cluaiz/cluaiz-app/commit/429d6d1) · 2026-10-21
- Add validated CEP notes adapter · [`8fd4dad`](https://github.com/cluaiz/cluaiz-app/commit/8fd4dad) · 2026-10-28
- Chat projects with a sidebar directory, project pane and project store (work from another agent, committed on the owner's request) · [`fd7cfab`](https://github.com/cluaiz/cluaiz-app/commit/fd7cfab) · 2026-11-23

**Fixed**

- Harmonize active line highlight with theme accent and remove red borders · [`f822847`](https://github.com/cluaiz/cluaiz-app/commit/f822847) · 2026-10-04
- Migrate terminal and approval card to authenticated api layer · [`3a4f0b5`](https://github.com/cluaiz/cluaiz-app/commit/3a4f0b5) · 2026-10-04
- Preserve new chat state on refresh and completely wipe localStorage backup · [`1e1b426`](https://github.com/cluaiz/cluaiz-app/commit/1e1b426) · 2026-10-18
- Connect filesystem and workspace operations to CEP · [`82687cf`](https://github.com/cluaiz/cluaiz-app/commit/82687cf) · 2026-10-26
- Reuse CEP filesystem for browser history and assets · [`803f5f3`](https://github.com/cluaiz/cluaiz-app/commit/803f5f3) · 2026-10-26
- Connect command execution and approvals to CEP · [`a8257a3`](https://github.com/cluaiz/cluaiz-app/commit/a8257a3) · 2026-10-27
- Send the open project folder to the Engine again on every connect · [`2dfa93a`](https://github.com/cluaiz/cluaiz-app/commit/2dfa93a) · 2026-11-22
- Switching to another project sends its folder to the Engine too · [`2a8ed0e`](https://github.com/cluaiz/cluaiz-app/commit/2a8ed0e) · 2026-11-22
- Ask AI over a selection only in the project editor, selection state settles after the drag, readable button text · [`03e5419`](https://github.com/cluaiz/cluaiz-app/commit/03e5419) · 2026-11-29
- Keep the hidden code workspace closed even when an old split width is saved · [`8b54596`](https://github.com/cluaiz/cluaiz-app/commit/8b54596) · 2026-11-29
- The delete question counts chats, not messages, where the file was attached · [`6fd1154`](https://github.com/cluaiz/cluaiz-app/commit/6fd1154) · 2026-11-29
- Load Monaco from the App bundle instead of cdn.jsdelivr.net so editors work offline · [`9d79c88`](https://github.com/cluaiz/cluaiz-app/commit/9d79c88) · 2026-11-30

**Updated**

- Modularize workspace store and remove legacy cdql dependencies · [`d20d41b`](https://github.com/cluaiz/cluaiz-app/commit/d20d41b) · 2026-10-04
- Split project and library screens into parts; chat storage fixes · [`5ee7fa9`](https://github.com/cluaiz/cluaiz-app/commit/5ee7fa9) · 2026-11-29
- Delete the unused IndexedDB and desktop-folder chat drivers; chats are kept only by the Engine · [`9eba67a`](https://github.com/cluaiz/cluaiz-app/commit/9eba67a) · 2026-11-29

### Settings and themes

**New**

- Implement security, vector, general and connection controls · [`0e09d1c`](https://github.com/cluaiz/cluaiz-app/commit/0e09d1c) · 2026-10-04
- Add reusable ConfirmationModal, chat retention, and fix action cursor pointers · [`c7e0d61`](https://github.com/cluaiz/cluaiz-app/commit/c7e0d61) · 2026-10-17
- Categorize audio cues, add inline previews, and remove email digests · [`bdded6b`](https://github.com/cluaiz/cluaiz-app/commit/bdded6b) · 2026-10-19
- Add per-chat saved KV cache inspection and deletion · [`cf934df`](https://github.com/cluaiz/cluaiz-app/commit/cf934df) · 2026-10-28
- The security modes come from the Engine; switches it does not use are marked · [`6f8132c`](https://github.com/cluaiz/cluaiz-app/commit/6f8132c) · 2026-11-14
- Islands and Bordered panel styles · [`66b4c11`](https://github.com/cluaiz/cluaiz-app/commit/66b4c11) · 2026-11-29
- Panel shadow None / Outside / Inside, softer shadows, Islands rail and panel as separate cards · [`aad3145`](https://github.com/cluaiz/cluaiz-app/commit/aad3145) · 2026-11-29
- Group Model Prompts by purpose, most used first, warn on format-critical texts · [`58d15bd`](https://github.com/cluaiz/cluaiz-app/commit/58d15bd) · 2026-11-29
- Add a Model default button that clears a moved sampler slider · [`18cc5b6`](https://github.com/cluaiz/cluaiz-app/commit/18cc5b6) · 2026-11-30

**Fixed**

- Reject malformed patches and document CEP ownership · [`e25d8cc`](https://github.com/cluaiz/cluaiz-app/commit/e25d8cc) · 2026-10-26
- Preserve saved memory acknowledgments and scope · [`b83f7c1`](https://github.com/cluaiz/cluaiz-app/commit/b83f7c1) · 2026-10-27
- Show what the Engine saved, not what was asked for · [`d692d2c`](https://github.com/cluaiz/cluaiz-app/commit/d692d2c) · 2026-11-13
- Islands Settings starts after the rail card in rem, so Compact density shows no edge of the panel card · [`5985041`](https://github.com/cluaiz/cluaiz-app/commit/5985041) · 2026-11-29
- Wider panel style tiles, three-card Islands preview, softer dark Islands frame, glow in the theme card · [`9d12002`](https://github.com/cluaiz/cluaiz-app/commit/9d12002) · 2026-11-29
- Agent security modes get their own icons, text starts under the title with no gap, long summaries clamp to three lines · [`943068e`](https://github.com/cluaiz/cluaiz-app/commit/943068e) · 2026-11-29
- Show Launch on startup as not available yet instead of a switch that did nothing · [`9a1bf57`](https://github.com/cluaiz/cluaiz-app/commit/9a1bf57) · 2026-11-29
- Remove the Vectorize switches from Vector Generation, the Engine does not use them · [`f7d7be7`](https://github.com/cluaiz/cluaiz-app/commit/f7d7be7) · 2026-11-29
- Show Cleanup Policy as not available yet because the Engine never applies it · [`7ba2f24`](https://github.com/cluaiz/cluaiz-app/commit/7ba2f24) · 2026-11-30
- Describe Stream Telemetry as context details in the chat stream, not anonymous data · [`36b9dc7`](https://github.com/cluaiz/cluaiz-app/commit/36b9dc7) · 2026-11-30
- Show only Engine-reported model facts on the model card, ? when unknown · [`0b70b2e`](https://github.com/cluaiz/cluaiz-app/commit/0b70b2e) · 2026-11-30
- Describe the VRAM Safety Buffer without promising zero out-of-memory crashes · [`c1e8ee1`](https://github.com/cluaiz/cluaiz-app/commit/c1e8ee1) · 2026-11-30
- Say chats are saved in the Engine, not on this device · [`cd1583e`](https://github.com/cluaiz/cluaiz-app/commit/cd1583e) · 2026-11-30
- Rename Dashboard glow tint to App background tint, which is what it changes · [`293243f`](https://github.com/cluaiz/cluaiz-app/commit/293243f) · 2026-11-30

**Updated**

- Remove obsolete mock panels and integrate custom thinking effort controls · [`aaaaade`](https://github.com/cluaiz/cluaiz-app/commit/aaaaade) · 2026-10-12
- Modularize design system into tokens, base, components, and editor stylesheets · [`855638f`](https://github.com/cluaiz/cluaiz-app/commit/855638f) · 2026-10-22
- Remove chat card model badge, comment out preview toolkit sections, and align Help & Support with theme · [`41e645f`](https://github.com/cluaiz/cluaiz-app/commit/41e645f) · 2026-11-20

### Automation

**New**

- Visual flow builder beside the chat · [`b28b056`](https://github.com/cluaiz/cluaiz-app/commit/b28b056) · 2026-11-13
- Apply a flow from a chat answer, with a review on the canvas · [`2b9bd56`](https://github.com/cluaiz/cluaiz-app/commit/2b9bd56) · 2026-11-13
- Home page for workflows without the chat; cards say what starts each workflow in plain words, with on/off, Run and a menu · [`d6140d9`](https://github.com/cluaiz/cluaiz-app/commit/d6140d9) · 2026-11-23
- Home with its own header, a strip of on/off/runs/failed counts, a workflow table with filters and search, and a first-visit page that explains a workflow in three steps · [`07f30d4`](https://github.com/cluaiz/cluaiz-app/commit/07f30d4) · 2026-11-23
- Landing page with a hero, counts with 7-day bars, create/import/history actions, a filtered and sorted workflow table, recent runs and a health panel; import saves a flow file from disk · [`c8ed8ee`](https://github.com/cluaiz/cluaiz-app/commit/c8ed8ee) · 2026-11-23
- Sections (Overview, Workflows, Agents, Runs, Approvals); folders saved in each flow file's meta.folder with a folder tree, bulk move/on/off/remove and paged table; agents are tool-trigger workflows made from one form and offered to chats · [`4707eb5`](https://github.com/cluaiz/cluaiz-app/commit/4707eb5) · 2026-11-23

**Fixed**

- A flow card's actions wrap inside a narrow card instead of running past its edge · [`8c1282a`](https://github.com/cluaiz/cluaiz-app/commit/8c1282a) · 2026-11-22
- The address keeps the section and open workflow (refresh, links, Back work); a chat beside Automation no longer rewrites the URL to the chat, and Automation's split no longer opens the code workspace in plain chat · [`51a1a2c`](https://github.com/cluaiz/cluaiz-app/commit/51a1a2c) · 2026-11-23
- Use the shared app sidebar · [`df23700`](https://github.com/cluaiz/cluaiz-app/commit/df23700) · 2026-11-26

### Layout, navigation and UI

**New**

- Add dynamic descriptions to all settings and professionalize text · [`89dab7b`](https://github.com/cluaiz/cluaiz-app/commit/89dab7b) · 2026-06-18
- Add reusable toggle switch, custom dropdown and alert banner · [`5d61454`](https://github.com/cluaiz/cluaiz-app/commit/5d61454) · 2026-10-04
- Synchronize active context telemetry and engine settings connection · [`f67ba56`](https://github.com/cluaiz/cluaiz-app/commit/f67ba56) · 2026-10-11
- Route folder picker through engine native API across web and desktop · [`6d85549`](https://github.com/cluaiz/cluaiz-app/commit/6d85549) · 2026-10-13
- Refine voice dynamic glow, collapsed sidebar flyout rail, and brand typography · [`389fa95`](https://github.com/cluaiz/cluaiz-app/commit/389fa95) · 2026-10-14
- Synchronize dynamic theme typography across chat messages, telemetry, popovers, tooltips, and markdown preview · [`49291bb`](https://github.com/cluaiz/cluaiz-app/commit/49291bb) · 2026-10-16
- Integrate animate-ui and hugeicons icon system · [`c1c2726`](https://github.com/cluaiz/cluaiz-app/commit/c1c2726) · 2026-10-22
- Add interactive primitives, showcase, and branded logo components · [`3d0eefb`](https://github.com/cluaiz/cluaiz-app/commit/3d0eefb) · 2026-10-22
- Enhance title bar, sidebar navigation, and swipeable cards · [`fea7aa1`](https://github.com/cluaiz/cluaiz-app/commit/fea7aa1) · 2026-10-22
- Update chat components, layout store, and test suites · [`c0311fd`](https://github.com/cluaiz/cluaiz-app/commit/c0311fd) · 2026-10-26
- Reuse sidebar scroll reveal in chat and API lists · [`f809047`](https://github.com/cluaiz/cluaiz-app/commit/f809047) · 2026-10-30
- Integrate native ToolkitSidebar and remove workspace header · [`9b6fbb2`](https://github.com/cluaiz/cluaiz-app/commit/9b6fbb2) · 2026-10-30
- Enable dual dock flyout triggers for search, toolkit, and apis · [`b21d348`](https://github.com/cluaiz/cluaiz-app/commit/b21d348) · 2026-10-30
- Add MultiLevelDropdown cascading filter and 100% full-width sticky header · [`31ca01f`](https://github.com/cluaiz/cluaiz-app/commit/31ca01f) · 2026-10-30
- Unify header into borderless dynamic view title and remove tabs · [`34d6b73`](https://github.com/cluaiz/cluaiz-app/commit/34d6b73) · 2026-10-31
- Switch CluaizLogo to vector svg with dynamic theme resolution · [`d6c4d1f`](https://github.com/cluaiz/cluaiz-app/commit/d6c4d1f) · 2026-10-31
- Update application and taskbar icons across all platforms using new brand asset · [`2891d88`](https://github.com/cluaiz/cluaiz-app/commit/2891d88) · 2026-10-31
- Use tightly-cropped website mascot svg and full-bleed icons for browser and app · [`6353412`](https://github.com/cluaiz/cluaiz-app/commit/6353412) · 2026-10-31
- Add background model download spinner indicator · [`aee962e`](https://github.com/cluaiz/cluaiz-app/commit/aee962e) · 2026-10-31
- Serve the embedded App in web mode · [`04988a3`](https://github.com/cluaiz/cluaiz-app/commit/04988a3) · 2026-11-27
- Discover and start the Engine with install consent · [`261f332`](https://github.com/cluaiz/cluaiz-app/commit/261f332) · 2026-11-27
- Theme settings end to end (8 themes, text size, code colours, borders, panel shades), animated icons, chat sources, spoken-word and reply marks, theme-safe popups · [`395ab5f`](https://github.com/cluaiz/cluaiz-app/commit/395ab5f) · 2026-11-29
- Phone and tablet layouts down to 300px wide, desktop unchanged · [`5c7f20a`](https://github.com/cluaiz/cluaiz-app/commit/5c7f20a) · 2026-11-29

**Fixed**

- Fix chat input layout wrap and responsive bugs · [`25327c0`](https://github.com/cluaiz/cluaiz-app/commit/25327c0) · 2026-06-19
- Resolve lottie-react v3 animationData prop incompatibility · [`fa23a75`](https://github.com/cluaiz/cluaiz-app/commit/fa23a75) · 2026-09-29
- Add responsive table wrapping and frontmatter card inspector · [`0a74a3d`](https://github.com/cluaiz/cluaiz-app/commit/0a74a3d) · 2026-10-04
- Update system api endpoints and types for plan api · [`5f3ea28`](https://github.com/cluaiz/cluaiz-app/commit/5f3ea28) · 2026-10-08
- Restore checkbox contrast, unify context menu themes, and stabilize flyout drawer · [`53cdada`](https://github.com/cluaiz/cluaiz-app/commit/53cdada) · 2026-10-17
- Keep picker header visible in static containers · [`c56a1ee`](https://github.com/cluaiz/cluaiz-app/commit/c56a1ee) · 2026-10-21
- Await chat deletion and retention cleanup · [`a484c93`](https://github.com/cluaiz/cluaiz-app/commit/a484c93) · 2026-10-27
- Prevent Mermaid label clipping at fractional zoom · [`75d694f`](https://github.com/cluaiz/cluaiz-app/commit/75d694f) · 2026-10-28
- Strip stale API Explorer params and guard empty-chat context menu · [`56ad3ff`](https://github.com/cluaiz/cluaiz-app/commit/56ad3ff) · 2026-10-30
- Retain search tooltip text and guard empty dock bubbles · [`3ba37b0`](https://github.com/cluaiz/cluaiz-app/commit/3ba37b0) · 2026-10-30
- The same message shows once · [`df1753e`](https://github.com/cluaiz/cluaiz-app/commit/df1753e) · 2026-11-14
- Preserve active view, query params, and chat session across browser refresh · [`88f8231`](https://github.com/cluaiz/cluaiz-app/commit/88f8231) · 2026-11-20
- A file or folder chip inside a paragraph draws its icon in a span; the icon pack's div was invalid HTML there and React warned on every tool page · [`b162c01`](https://github.com/cluaiz/cluaiz-app/commit/b162c01) · 2026-11-22
- Rail icons use the main text colour instead of the faded grey · [`e25cb38`](https://github.com/cluaiz/cluaiz-app/commit/e25cb38) · 2026-11-29
- No line under the title bar with floating panels, so bar and frame read as one surface · [`20736e6`](https://github.com/cluaiz/cluaiz-app/commit/20736e6) · 2026-11-29
- Show pin, archive and hold-to-delete on row hover for mouse users, keep the swipe for touch · [`50b0dec`](https://github.com/cluaiz/cluaiz-app/commit/50b0dec) · 2026-11-29
- Esc closes only the open menu, not the Settings window around it · [`ec5782b`](https://github.com/cluaiz/cluaiz-app/commit/ec5782b) · 2026-11-30
- Play the checkmark once when it appears so the tick is visible without hover · [`2a490a3`](https://github.com/cluaiz/cluaiz-app/commit/2a490a3) · 2026-11-30

**Updated**

- Streamline native folder picker to call engine fs endpoint directly · [`0c2113c`](https://github.com/cluaiz/cluaiz-app/commit/0c2113c) · 2026-10-13
- Refine sidebar layout, offline guards, and theme styles · [`c946625`](https://github.com/cluaiz/cluaiz-app/commit/c946625) · 2026-10-17
- Align base UI primitives with unified CSS variable tokens · [`25c18d2`](https://github.com/cluaiz/cluaiz-app/commit/25c18d2) · 2026-10-22
- Replace the ghost mascot with the hooded mascot · [`61ba9a8`](https://github.com/cluaiz/cluaiz-app/commit/61ba9a8) · 2026-11-07
- One logo: logo.png, logo.svg and logo.ico · [`2658364`](https://github.com/cluaiz/cluaiz-app/commit/2658364) · 2026-11-07
- Replace the mascot logo with the new fox head · [`6b7c624`](https://github.com/cluaiz/cluaiz-app/commit/6b7c624) · 2026-11-25
- Desktop and mobile app icons from the new fox-head logo · [`f539307`](https://github.com/cluaiz/cluaiz-app/commit/f539307) · 2026-11-25
- New logo: the fox head with a thick dark outline · [`187def8`](https://github.com/cluaiz/cluaiz-app/commit/187def8) · 2026-11-26
- Remove the hover pin, archive and delete buttons; swipe and right-click stay · [`986faa6`](https://github.com/cluaiz/cluaiz-app/commit/986faa6) · 2026-11-30

### Desktop, Engine link and release

**New**

- Update tauri engine spawner, state channels and dependencies · [`7293bd1`](https://github.com/cluaiz/cluaiz-app/commit/7293bd1) · 2026-10-04
- Add native token discovery fallback and theme-matched disconnect modal · [`8e79326`](https://github.com/cluaiz/cluaiz-app/commit/8e79326) · 2026-10-04
- Align system and control endpoints with unified optimization types · [`6d1a699`](https://github.com/cluaiz/cluaiz-app/commit/6d1a699) · 2026-10-12
- Multi-platform storage driver, clean chat header, and stream lifecycle · [`e4510b9`](https://github.com/cluaiz/cluaiz-app/commit/e4510b9) · 2026-10-16
- Implement desktop lifecycle, native transport, and client APIs · [`df0d68c`](https://github.com/cluaiz/cluaiz-app/commit/df0d68c) · 2026-10-26
- Automation workspace, model prompts, project memory and Engine maintenance screens · [`a013d8f`](https://github.com/cluaiz/cluaiz-app/commit/a013d8f) · 2026-11-12
- Unload the loaded model from the header · [`9be1ceb`](https://github.com/cluaiz/cluaiz-app/commit/9be1ceb) · 2026-11-27
- Hide the code workspace for now; chat and tool calls only · [`ab967a7`](https://github.com/cluaiz/cluaiz-app/commit/ab967a7) · 2026-11-27
- Add the App command to Windows PATH · [`a5ff165`](https://github.com/cluaiz/cluaiz-app/commit/a5ff165) · 2026-11-27
- Show available App releases in the sidebar · [`df08743`](https://github.com/cluaiz/cluaiz-app/commit/df08743) · 2026-11-27
- Allow mic and notifications in WebView2 at every start, App zoom 50-150% · [`dc53f76`](https://github.com/cluaiz/cluaiz-app/commit/dc53f76) · 2026-11-29
- Launch screen with the logo and name for 2 seconds, pop-in and a left-to-right light · [`2e7d129`](https://github.com/cluaiz/cluaiz-app/commit/2e7d129) · 2026-11-29

**Fixed**

- Sanitize tool svg rendering to prevent script injection · [`863af81`](https://github.com/cluaiz/cluaiz-app/commit/863af81) · 2026-10-04
- Migrate token and approval actions to CEP · [`3a1d083`](https://github.com/cluaiz/cluaiz-app/commit/3a1d083) · 2026-10-27
- Bind auth retries to their request scope · [`1d649c6`](https://github.com/cluaiz/cluaiz-app/commit/1d649c6) · 2026-10-27
- Configure tauri bundle icons and rebuild triggers for taskbar icon · [`af2fabf`](https://github.com/cluaiz/cluaiz-app/commit/af2fabf) · 2026-10-31
- File preview has one header, no workspace or download button, and a staged PDF opens · [`0d55beb`](https://github.com/cluaiz/cluaiz-app/commit/0d55beb) · 2026-11-27
- A sent Markdown file shows its text, previews are read-only, Code view only before sending · [`92eb204`](https://github.com/cluaiz/cluaiz-app/commit/92eb204) · 2026-11-27
- Include Engine documentation link targets · [`ce9363f`](https://github.com/cluaiz/cluaiz-app/commit/ce9363f) · 2026-11-27
- Track release feature switches · [`47cec27`](https://github.com/cluaiz/cluaiz-app/commit/47cec27) · 2026-11-27
- Cluaiz logo on setup, offer the Engine during Windows setup, working Install button, no empty sidebar on the install screen · [`1e6d67d`](https://github.com/cluaiz/cluaiz-app/commit/1e6d67d) · 2026-11-27
- Run the Engine installer with 64-bit PowerShell from the 32-bit setup · [`db9c4bd`](https://github.com/cluaiz/cluaiz-app/commit/db9c4bd) · 2026-11-28
- The web launcher also answers to localhost:<port>; document tunnels and the Linux server libraries · [`2a515f5`](https://github.com/cluaiz/cluaiz-app/commit/2a515f5) · 2026-11-29

**Updated**

- Restructure settings and notebook modules into features directory · [`dcbcf8b`](https://github.com/cluaiz/cluaiz-app/commit/dcbcf8b) · 2026-09-27
- Update notebook hub, library, workspace tree, and settings styling · [`59e1bb5`](https://github.com/cluaiz/cluaiz-app/commit/59e1bb5) · 2026-10-22
- Simplify native folder picker using modal parent window · [`759e316`](https://github.com/cluaiz/cluaiz-app/commit/759e316) · 2026-10-30
- The copyright holder is Cluaiz · [`c77d42c`](https://github.com/cluaiz/cluaiz-app/commit/c77d42c) · 2026-11-09
- Build App prereleases from app tags · [`5da25cf`](https://github.com/cluaiz/cluaiz-app/commit/5da25cf) · 2026-11-27
- Give the UI build more Node memory so the macOS bundle finishes · [`a260a44`](https://github.com/cluaiz/cluaiz-app/commit/a260a44) · 2026-11-27
- App release notes like the Engine's and a SHA256SUMS.txt the Engine installer checks · [`db254c1`](https://github.com/cluaiz/cluaiz-app/commit/db254c1) · 2026-11-29

### Other

**Updated**

- Initial commit · [`127a062`](https://github.com/cluaiz/cluaiz-app/commit/127a062) · 2026-06-13
- Exclude agent logs from version control · [`e7ed191`](https://github.com/cluaiz/cluaiz-app/commit/e7ed191) · 2026-06-13
- Save current progress before restructuring apps folder · [`181405c`](https://github.com/cluaiz/cluaiz-app/commit/181405c) · 2026-06-15
- Consolidate into a single Omni-Platform 'app' directory, added mobile scripts · [`91d5441`](https://github.com/cluaiz/cluaiz-app/commit/91d5441) · 2026-06-15
- Update app UI and engine spawner · [`e9cb0fd`](https://github.com/cluaiz/cluaiz-app/commit/e9cb0fd) · 2026-06-21

### Docs

**api** (36)

- Sync transcriptions docs (long recordings, size limit) · [`e61a1be`](https://github.com/cluaiz/cluaiz-app/commit/e61a1be) · 2026-10-19
- Clarify embedding token usage by backend · [`6922dae`](https://github.com/cluaiz/cluaiz-app/commit/6922dae) · 2026-10-21
- Describe tool_search and tool_choice none in the chat explorer · [`b064027`](https://github.com/cluaiz/cluaiz-app/commit/b064027) · 2026-10-23
- Describe tools on demand (load_tool, unload_tool, find_tools) in the chat explorer · [`951439c`](https://github.com/cluaiz/cluaiz-app/commit/951439c) · 2026-10-23
- Tools discover endpoint, context report and per-chat tool ledger · [`18a9191`](https://github.com/cluaiz/cluaiz-app/commit/18a9191) · 2026-10-24
- Explain flag of the tools discover endpoint · [`f82b7e9`](https://github.com/cluaiz/cluaiz-app/commit/f82b7e9) · 2026-10-24
- Context report token counts come from the tokenizer · [`d721d57`](https://github.com/cluaiz/cluaiz-app/commit/d721d57) · 2026-10-24
- Kv_reuse request field and once-per-answer chat memory save · [`a659902`](https://github.com/cluaiz/cluaiz-app/commit/a659902) · 2026-10-24
- History_mode, context plan and compaction · [`6b203b7`](https://github.com/cluaiz/cluaiz-app/commit/6b203b7) · 2026-10-24
- Context runtime endpoints and context_policy · [`6757cbc`](https://github.com/cluaiz/cluaiz-app/commit/6757cbc) · 2026-10-24
- Processed tokens, cause, compact_to_pct · [`22381d2`](https://github.com/cluaiz/cluaiz-app/commit/22381d2) · 2026-10-24
- Chat event log and history: engine · [`18ddf56`](https://github.com/cluaiz/cluaiz-app/commit/18ddf56) · 2026-10-24
- Recall and history_mode adaptive · [`1b903bb`](https://github.com/cluaiz/cluaiz-app/commit/1b903bb) · 2026-10-24
- Chat history and memory endpoints · [`13e2082`](https://github.com/cluaiz/cluaiz-app/commit/13e2082) · 2026-10-24
- App chat import, recall tools, memory suite numbers · [`701566a`](https://github.com/cluaiz/cluaiz-app/commit/701566a) · 2026-10-24
- Execution records, approvals, episodes · [`bb4d8fa`](https://github.com/cluaiz/cluaiz-app/commit/bb4d8fa) · 2026-10-24
- Indexer policy and model-written cards · [`66775a1`](https://github.com/cluaiz/cluaiz-app/commit/66775a1) · 2026-10-24
- Chat Map graph in /index · [`837efb0`](https://github.com/cluaiz/cluaiz-app/commit/837efb0) · 2026-10-24
- Resumable idle-time cards and /v1/context/jobs · [`ed95cc0`](https://github.com/cluaiz/cluaiz-app/commit/ed95cc0) · 2026-10-24
- Tasks, episode summaries, per-chat tool grants · [`7b1732a`](https://github.com/cluaiz/cluaiz-app/commit/7b1732a) · 2026-10-24
- Notes API and policy · [`7b6c88e`](https://github.com/cluaiz/cluaiz-app/commit/7b6c88e) · 2026-10-24
- Cross-chat recall and the cross_chat policy · [`fa3eed3`](https://github.com/cluaiz/cluaiz-app/commit/fa3eed3) · 2026-10-24
- Chat storage modes, chat import endpoint and export format · [`987560d`](https://github.com/cluaiz/cluaiz-app/commit/987560d) · 2026-10-24
- Native tool calls (tool_format) · [`ed70a64`](https://github.com/cluaiz/cluaiz-app/commit/ed70a64) · 2026-10-24
- Native tool calls by default · [`d9bcca5`](https://github.com/cluaiz/cluaiz-app/commit/d9bcca5) · 2026-10-24
- Idle card limits · [`0040528`](https://github.com/cluaiz/cluaiz-app/commit/0040528) · 2026-10-24
- Trust_annotations component setting · [`2d6cd62`](https://github.com/cluaiz/cluaiz-app/commit/2d6cd62) · 2026-10-24
- Auto_load, mcp_prewarm and native loaded tools · [`318ecd9`](https://github.com/cluaiz/cluaiz-app/commit/318ecd9) · 2026-10-24
- Grammar and response_format, card grammar · [`e43b571`](https://github.com/cluaiz/cluaiz-app/commit/e43b571) · 2026-10-24
- MCP prewarm on by default · [`79bb8c4`](https://github.com/cluaiz/cluaiz-app/commit/79bb8c4) · 2026-10-24
- Engine docs copy and return_prompt in the API explorer · [`5bc0dd0`](https://github.com/cluaiz/cluaiz-app/commit/5bc0dd0) · 2026-10-24
- Tool_only recall · [`c28d7e3`](https://github.com/cluaiz/cluaiz-app/commit/c28d7e3) · 2026-10-24
- Job preemption and preflight timing parts · [`e204586`](https://github.com/cluaiz/cluaiz-app/commit/e204586) · 2026-10-24
- Matcher time and preflight numbers · [`ff44593`](https://github.com/cluaiz/cluaiz-app/commit/ff44593) · 2026-10-24
- Grammar sampling and card speed · [`39c2a95`](https://github.com/cluaiz/cluaiz-app/commit/39c2a95) · 2026-10-25
- Cards and notes of external chats · [`dc47c21`](https://github.com/cluaiz/cluaiz-app/commit/dc47c21) · 2026-10-25

**readme** (18)

- Add the App demo GIF and describe what each screen does · [`0043ca2`](https://github.com/cluaiz/cluaiz-app/commit/0043ca2) · 2026-11-29
- The App has 8 themes, not 11 · [`5f9fb90`](https://github.com/cluaiz/cluaiz-app/commit/5f9fb90) · 2026-11-29
- Replace demo with real-clip App tour starting at the launch logo · [`2ad5387`](https://github.com/cluaiz/cluaiz-app/commit/2ad5387) · 2026-11-30
- Replace the App tour with a new 2-minute recording and GIF · [`58b6d33`](https://github.com/cluaiz/cluaiz-app/commit/58b6d33) · 2026-11-30
- Replace the tour with a 14-second intro that uses only the built-in themes · [`58d8dfb`](https://github.com/cluaiz/cluaiz-app/commit/58d8dfb) · 2026-11-30
- Add the three recorded chats after the intro in the App tour · [`85bb049`](https://github.com/cluaiz/cluaiz-app/commit/85bb049) · 2026-11-30
- Edited App intro with camera zooms in place of the plain tour · [`0e37e90`](https://github.com/cluaiz/cluaiz-app/commit/0e37e90) · 2026-11-30
- App tour from raw recordings in the default theme · [`0de9d71`](https://github.com/cluaiz/cluaiz-app/commit/0de9d71) · 2026-11-30
- Replace the 6-minute tour with an 84-second cut · [`2ea7ae5`](https://github.com/cluaiz/cluaiz-app/commit/2ea7ae5) · 2026-11-30
- Drop the tour MP4 from the repo · [`dd99736`](https://github.com/cluaiz/cluaiz-app/commit/dd99736) · 2026-11-30
- Tour GIF with a local and a cloud model · [`aa3f204`](https://github.com/cluaiz/cluaiz-app/commit/aa3f204) · 2026-11-30
- Tour caption says only what the clips show · [`e84e655`](https://github.com/cluaiz/cluaiz-app/commit/e84e655) · 2026-11-30
- Tour intro goes from the logo straight to Theme settings · [`335a1b2`](https://github.com/cluaiz/cluaiz-app/commit/335a1b2) · 2026-11-30
- Tour GIF at full 1920 px with 256 colours · [`240d21c`](https://github.com/cluaiz/cluaiz-app/commit/240d21c) · 2026-11-30
- Rename the tour GIF so viewers load the new one · [`54f9e41`](https://github.com/cluaiz/cluaiz-app/commit/54f9e41) · 2026-11-30
- Rebuilt tour GIF that keeps the logo and theme intro · [`60d16e3`](https://github.com/cluaiz/cluaiz-app/commit/60d16e3) · 2026-11-30
- Remove the in-development warning block · [`26270ee`](https://github.com/cluaiz/cluaiz-app/commit/26270ee) · 2026-11-30
- Drop the remaining in-development badge and notes · [`a965095`](https://github.com/cluaiz/cluaiz-app/commit/a965095) · 2026-11-30

**general** (4)

- Update README with UI Features and IPC architecture · [`8676e6e`](https://github.com/cluaiz/cluaiz-app/commit/8676e6e) · 2026-06-29
- Add generated repository file tree · [`b8ba19c`](https://github.com/cluaiz/cluaiz-app/commit/b8ba19c) · 2026-10-21
- README, VISION, SECURITY and CONTRIBUTING for the App in development, with issue forms · [`d44cedd`](https://github.com/cluaiz/cluaiz-app/commit/d44cedd) · 2026-11-09
- Remove VISION.md, and correct claims in README, SECURITY and CONTRIBUTING · [`035ff16`](https://github.com/cluaiz/cluaiz-app/commit/035ff16) · 2026-11-09

**guide** (4)

- User guide with GIFs for every screen and setting · [`463995d`](https://github.com/cluaiz/cluaiz-app/commit/463995d) · 2026-11-29
- Effort default applies only to programs that send no effort; Vector Generation has no embedding switches · [`7862e0c`](https://github.com/cluaiz/cluaiz-app/commit/7862e0c) · 2026-11-29
- Registry so cluaiz.com lists the App guide pages · [`1f74b72`](https://github.com/cluaiz/cluaiz-app/commit/1f74b72) · 2026-11-29
- Install-a-model walkthrough with download GIFs, common problems page, search titles, descriptions and alt text with titles on every page, registry for the new pages · [`78846c5`](https://github.com/cluaiz/cluaiz-app/commit/78846c5) · 2026-11-30

**speech** (2)

- Clarify GGUF SSE, retention and inline reference limits · [`3bb14ce`](https://github.com/cluaiz/cluaiz-app/commit/3bb14ce) · 2026-10-19
- Sync native tempo and progressive audio contract · [`d7eb984`](https://github.com/cluaiz/cluaiz-app/commit/d7eb984) · 2026-10-20

**release** (2)

- The Engine installer waits 30 seconds for the App question · [`21952de`](https://github.com/cluaiz/cluaiz-app/commit/21952de) · 2026-11-29
- App 0.1.0 release notes with every commit, and CHANGELOG.md · [`575fb65`](https://github.com/cluaiz/cluaiz-app/commit/575fb65) · 2026-11-30

**api/explorer** (1)

- Note the experimental flag on installed models · [`95a4b13`](https://github.com/cluaiz/cluaiz-app/commit/95a4b13) · 2026-10-19

**inference** (1)

- Sync audio speech parameters and gguf documentation · [`7741103`](https://github.com/cluaiz/cluaiz-app/commit/7741103) · 2026-10-19

**arch** (1)

- Add application architecture and directory engineering guide · [`4a8a624`](https://github.com/cluaiz/cluaiz-app/commit/4a8a624) · 2026-10-22

**app** (1)

- Explain installation and launch modes · [`a7e9f9b`](https://github.com/cluaiz/cluaiz-app/commit/a7e9f9b) · 2026-11-27

**structure** (1)

- Move the App guide to docs/<section>/<page>.md with media in docs/assets/<section>/, like the Engine docs · [`137751a`](https://github.com/cluaiz/cluaiz-app/commit/137751a) · 2026-11-30

**themes** (1)

- Colour GIFs of all 8 themes and every Theme option; split into Change the theme and Text size and layout pages · [`222333b`](https://github.com/cluaiz/cluaiz-app/commit/222333b) · 2026-11-30

**settings** (1)

- One page per Settings tab with every setting checked against the code, and GIFs that scroll each tab and change its values · [`1263130`](https://github.com/cluaiz/cluaiz-app/commit/1263130) · 2026-11-30

**contributing** (1)

- How a change gets in; drop the pre-release and pull request notes elsewhere · [`e209990`](https://github.com/cluaiz/cluaiz-app/commit/e209990) · 2026-11-30

### Tests

**app** (2)

- Add API explorer and attachment serializer test suites · [`4526a7e`](https://github.com/cluaiz/cluaiz-app/commit/4526a7e) · 2026-10-21
- Stub the chat controls store; api docs count includes /api/delete · [`4aa8a8b`](https://github.com/cluaiz/cluaiz-app/commit/4aa8a8b) · 2026-11-27

**general** (2)

- Add failed debounced settings save restoration test · [`aa6f934`](https://github.com/cluaiz/cluaiz-app/commit/aa6f934) · 2026-10-26
- Load TypeScript through the shared resolver; drop outdated ingest selector checks · [`b31caf3`](https://github.com/cluaiz/cluaiz-app/commit/b31caf3) · 2026-11-12

**audio** (1)

- Add test suites for STT/TTS streams and model filtering · [`8a4f97d`](https://github.com/cluaiz/cluaiz-app/commit/8a4f97d) · 2026-10-18

**system** (1)

- Load the system events module and the load history section the system API and Engine settings screen now import · [`bcd42e5`](https://github.com/cluaiz/cluaiz-app/commit/bcd42e5) · 2026-11-22

**api** (1)

- The docs check counts nine dedicated HTTP pages; the Engine documents Ollama's /api/show now · [`1796de8`](https://github.com/cluaiz/cluaiz-app/commit/1796de8) · 2026-11-22

**launcher** (1)

- Cover startup and fix smoke-test findings · [`b5cc934`](https://github.com/cluaiz/cluaiz-app/commit/b5cc934) · 2026-11-27
