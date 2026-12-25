# The address of a page that a model wrote

An answer can hold a whole HTML page with its own script. The App shows it in a frame, and what is in that page (words the
user typed, words of the chat) must not leave the computer, except to hosts that the user has allowed with **Load them**.
This folder serves the outer frame of it from an address of the App, because only an address can send the response header
that closes the ways a rule in the document leaves open. The window side is
`packages/ui/src/chat/visual/PageFrame.tsx`; what was measured, and what the user sees in each state, is in
[its README](../../../../../packages/ui/src/chat/visual/README.md#the-closed-address).

| File | What it does |
|---|---|
| `mod.rs` | Registers `cluaiz-page` and builds each answer: which request is allowed, the two rules, the names of hosts |
| `page.html` | The one document that is served. It measures whether the browser obeys the header, tells the App, takes the page with one message and shows it in a second frame |
| `hosts.json` | Names that are accepted and refused. The Rust tests and `test/chat_visual.test.ts` both read it |

## What is answered

The address is `http://cluaiz-page.localhost` on Windows and Android, `cluaiz-page://localhost` elsewhere. The App asks for it with
the command `page_frame_address`.

| Request (GET, from the `main` WebView) | Answer |
|---|---|
| `/` | `page.html` with both rules, no host allowed |
| `/?hosts=a.com,b.org` | The same document; both rules name exactly these hosts, `https` only. At most 12 |
| `/control`, `/probe` | One fixed word |
| Anything else: another path, method, query, WebView, or one refused name | 403, empty, with the rules that allow no host |

The way of a page: `PageFrame.tsx` opens the address, the document posts `{ pageFrame: 'ready', closed }`, the App posts
`{ page }`, and the document puts it into the inner frame. It takes one page, only from the window around it, and only from an
origin of the App.

## Decisions

| Decision | Reason | Not taken |
|---|---|---|
| The header `Connection-Allowlist`, beside the Content-Security-Policy | No rule in a document stops `<link rel="prerender">`, `preconnect` or WebRTC. The header does, in Chromium and WebView2 152 and later | A `<meta>` with the same text: it changed nothing. Taking such links out of the text: a script can build them |
| An own address | A document in `srcdoc` has no response headers | |
| One document that never changes; the page comes by message | Nothing of a request stands in the document, so there is nothing to escape | The page as part of the address or of the answer |
| Two frames | With one, `location = "https://..."` still sent a request; the inner frame inherits both rules | |
| "Closed" is measured each time, with three signs: `/control` answers, `/probe` does not, and the browser reports that it refused a WebRTC connection | A request that merely failed proves nothing, and a version number says nothing about WebKit | Asking for the browser version |
| Host names are checked here again, and the headers are built from the checked names | The window side checks them too, but this side writes them into a header | |
| Only the `main` WebView | Extensions and the browser view have no page to show | |

Lists that stand in two places, each held together by a test:

- the check of a host: `is_host` here and `isHost` in `packages/ui/src/chat/visual/artifact.ts` (`hosts.json`);
- the origins of the App: `APP` here and `app` in `page.html` (`the_document_knows_the_same_app`);
- the fixed word: `WORD` here and in `page.html` (`the_measurement_gets_one_word_and_nothing_else`).

The development address in both lists is `http://localhost:1420`. An App window from another port gets no page.

## When something fails

- A sign is missing, for example in an older WebView2: the document answers `closed: false`. The page still runs, and the App
  says above it that it can send what is in it to other computers.
- The address does not answer: the App waits 4 s, then offers **Try again** and **Open anyway**. It never changes to the open
  frame by itself.
- A refused name: the App shows the page without the files of those hosts and says so.
- On Windows the scripts of Tauri are put into every frame, so `window.__TAURI__` is there in the page too. Both rules stop
  its requests, and WebView2 does not hand a message of a frame to the App (tried with `window|maximize`).

## Tests

- `cargo test page_frame` in `app/src-tauri`: 6 tests of the served document, the hosts in both headers, 17 refused queries and
  5 refused requests, the two requests of the measurement, `hosts.json`, and the list of origins.
- `node --test` of `test/chat_visual.test.ts` (command in `test/README.md`): the same names in the window side.
- `node test/visual_browser.mjs` with `CHROME`: a real Chromium loads `page.html` with this header and tries eighteen ways out; five
  cases must count as open.

## Pending

| Item | Why it is open |
|---|---|
| macOS and Linux | Not measured. The header is known from Chromium only, so a page is expected to run there with the line above it |
| The headers of `visual_browser.mjs` are written in the test | The browser test does not start the App, so only the Rust tests read the headers of `mod.rs` |
