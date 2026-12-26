# Visuals of an answer

Draws the code blocks of an answer that are a chart, number cards, a diagram, a page, a drawing or a document. The model writes
text; nothing here asks for a tool call or JSON. What the model is taught is the skill `visuals` in the `cluaiz-tools` repository.

## Parts

| File | What it does |
|---|---|
| `diagram.ts` | `blockKind`: what a block is by its language. `diagramText`: cleans Mermaid text; `MermaidDiagram` uses it too, so no text reaches Mermaid uncleaned |
| `parse.ts` | Reads `chart` and `stats` text into data |
| `options.ts` | Data to settings of ECharts: colours, sizes, narrow width |
| `ChatVisual.tsx` | One block: chart, cards or diagram, else the `fallback` (the plain code block) |
| `ChatChart.tsx` | The chart with its table and copy buttons |
| `useWritten.ts` | The text of a block that may still be written, in steps |
| `artifact.ts` | Finds pages, drawings and documents; builds the closed frame |
| `answerArtifacts.ts` | Every page, drawing and document of a whole answer, with the line of its block, read as the Markdown renderer reads it (`markdown/codeBlocks.ts`) |
| `ChatArtifact.tsx` | The card in the answer (`note`: a word such as Saved) and the view with Preview, Code, Copy, Download, and the caller's `actions` and `onBack` |
| `PageFrame.tsx` | Runs a page or drawing in the closed address of the App, else in a frame made here, and says when it is open |

The App connects them in `src/components/connected/MarkdownCodeBlock.tsx` and `Artifact.tsx`; the open artifact is in
`src/store/chat/useArtifactStore.ts`, and the pane is `ChatSplitSidePane`.

## Decisions

| Decision | Reason | Not taken |
|---|---|---|
| Charts as lines with commas | Small models write them without mistakes, and they can be read where nothing draws them | JSON |
| The forms small models really wrote are read: a chart in a `mermaid` block, the kind as language (`mindmap`, `bar`), a title on its own line, the name of a row as unit | Seen in answers of 0.8B to 4B models on 2026-12-24 | Guessing more forms |
| A growing block gives whole lines, at most every 160 ms | A half number would make a bar jump; a step for each word costs a drawing each | Drawing each word |
| The same chart object takes new rows; it starts anew only when its shape changes (`chartShape`) | Everything new would grow from zero with each row | `notMerge` always |
| A chart never gets lower while it is on the page, and the waiting box is not higher than any visual | The text under it does not jump up | |
| A diagram is drawn when its text rests, and the last drawing stays until the next is ready | One Mermaid drawing takes 50 to 150 ms | Drawing each line |
| Colours written by the model in a diagram are removed | Pale boxes with pale text in a dark theme | |
| The settings of a diagram (`%%{…}%%` and the `---` head, but not its title), pictures and icons of nodes, and `url(` outside of words are removed | Mermaid 12.2.0 loads their addresses as it draws, also with `securityLevel: 'strict'` | `secure` keys of Mermaid: they do not cover pictures, colours and actors |
| An opened artifact stays a card, and when its card goes away the open view takes the last text of the block | Only the card knows when the writing ends. A page that ends with fewer than 15 lines would turn back into code, and its view would say "Writing" for ever | Ending the view only from the card |
| An open artifact is known by its message and the line of its block | A card is built again when its chat is left and opened, and the open page must go on with it | `useId`: new with each build |
| A pie, ring or funnel without a value over zero, and a scatter without a number as x, is shown as its text | An empty drawing would hide the numbers | |
| A page is an ordinary `html` block that starts as a whole page; `svg`; `markdown` with a `# ` title. Page and document need 15 lines | No token more than the page itself, and a short example stays code | An own tag or a tool call |
| The artifact opens on a click | An answer does not move what is being read | Opening by itself |
| While a page is written its text is shown; the preview starts at the end | A half page would run | |

## The frame of a page

`sandbox="allow-scripts allow-forms"` without `allow-same-origin`: the page has no origin, so no access to the App, its storage or its
tokens, and no windows and no navigation of the App.

There are two frames. The outer one is ours and has the rule (Content-Security-Policy: no files from outside, inline script and style only,
`connect-src`, `frame-src` and `form-action` are `'none'`); the page in the inner one inherits it. With one frame a page could still
send data with `location = "https://..."`: `test/visual_browser.mjs` shows that request arriving with one frame and not with two.

`localStorage` would throw without an origin, so the preview gets one in memory. Copy and Download give the text as it was written.

A page that names files on other hosts shows them in a line with **Load them**. That allows exactly these https hosts, for scripts,
styles, fonts and pictures, until the view closes; `fetch` stays closed. Numbers (`127.0.0.1`), `localhost`, `.local` and the like are not
offered. A public name can still point to this computer (`localtest.me`, `nip.io`), and no list knows them all, so there is none. What
limits them: `https` on port 443 only, so a program here would need a valid certificate for that name, and the user sees the name first.

### The closed address

A page that wants to can send out what is in it, without **Load them**: words that were typed into it, and words of the chat that the model
wrote into it. No rule in a document stops these ways. Measured on 2026-12-24 in Chrome 159, Edge 159 and WebView2 159, with `sandbox` and the
rule in place:

| Way | What arrives |
|---|---|
| `<link rel="prerender" href="...">`, in the text or added by a script, http and https | The whole address |
| `<link rel="preconnect">` | The name of the host |
| `location = "https://..."` | A connection that names the host; the rule stops the request in it |
| `RTCPeerConnection` with a STUN or TURN server | A packet to the server it names; Chromium does not know the rule `webrtc 'block'` |

Chromium starts a prerender without asking the rule or the sandbox (`prerender_handle.cc`, `no_state_prefetch_manager.cc`). `prefetch-src`,
a `<meta>` with `Connection-Allowlist` and a `credentialless` frame changed nothing. Taking such links out of the text would not help,
because a script can build them in many ways, so that is not done.

The response header `Connection-Allowlist` stops all of them ([Chrome 152 and later](https://developer.chrome.com/blog/connection-allowlist-announcement)).
A document in `srcdoc` has no headers, so the desktop App serves the outer frame itself: `cluaiz-page`
(`app/src-tauri/src/features/page_frame/`). `PageFrame.tsx` asks for its address (`frameAddress`), waits for `ready`, and hands the page over
with one message.

| State | When | What the user sees |
|---|---|---|
| Closed | All three signs of the measurement are there | Nothing |
| Open | A browser, or a sign is missing | A line above the page: it can send what is in it to other computers |
| Closed, without its files | The address refused the names or did not answer with them for 4 s | A line: the files from these hosts were not loaded |
| Not started | The question for the address fails or gets no answer for 4 s, or the address does not answer without names either for 4 s | A line with **Try again** and **Open anyway**. A page never moves from the address to the open frame by itself |

The document measures in its own frame, before it takes the page:

| Sign | What it excludes |
|---|---|
| `/control` answers its word. Both rules allow it | An address where every request fails |
| `/probe` does not answer. Only the header stops it | A browser that does not obey the header |
| The browser reports a refused WebRTC connection (`ReportingObserver`, type `connection-allowlist`, `enforce`) | A probe that failed for another reason, and Chromium 148 to 150 |

A failed request alone proves nothing, so it needs the report. In the source of Chromium the versions 148 to 150 know the header but do not
ask it before a prerender, and they have no such report; 151 brought both (`no_state_prefetch_processor_impl.cc`,
`connection_allowlist_violation_report_body.idl`). A page can reach `/control` too: that is the App itself, which answers one fixed word and refuses a
query and every method but GET.

With **Load them** the address gets the names (`?hosts=a.com,b.org`), checks each one again, and both headers name exactly these. `isHost` in `artifact.ts` and `is_host` in `mod.rs` are the same check, and
both are tested with one list, `page_frame/hosts.json`.

## Tests

- `test/chat_visual.test.ts`: reading, settings, artifacts, the rule of the frame. 20 tests on 2026-12-24.
- `test/visual_browser.mjs`: a real Chromium writes every kind letter by letter and checks that nothing jumps up or goes away, then runs
  a page that tries twelve ways to reach an address, nine diagrams with an address, a card that is built again while its page is open, the open page of a spoken answer that is logged under another id, an
  open page whose card ends in six ways, the closed address with eighteen ways, five cases that must count as open, refused hosts, an address that
  does not answer, and a question for the address that fails or gets no answer. One line `OPEN` lists what still arrives without the address.
- The Rust tests of `page_frame`: what is served, what is refused, the names in both headers, the two
  requests of the measurement.

## When something fails

- A text that is no chart or diagram is shown as its code block, 1.5 s after the last word.
- When ECharts cannot be loaded the numbers are shown as a table.

## Pending

| Open | |
|---|---|
| The first diagram of a session loads Mermaid | It stops the page once for 0.1 to 0.4 s |
| The first chart of a session loads ECharts, in four steps | One step took 90 ms in a cold test build; every later chart stayed under 50 ms |
| The closed address on macOS and Linux | Not measured. `Connection-Allowlist` is known from Chromium only, so the page is expected to run with the line above it |
| Preview in WKWebView and WebKitGTK | Not run yet |
