# Chat attachment regression tests

## SDK consumer and platform checks

Run `npm run build:extensions`, then `npm run test:sdk-consumer`. The consumer is
created outside the checkout, installs SDK, connect and UI tarballs without changing generated
dependencies, and runs the installed CLI, strict declarations, check/build/pack
and standalone-endpoint refusal. No private Cluaiz package dependency is installed.
Add `-- --browser` after installing Python Playwright 1.58.0 and its Chromium.
`SDK_TEST_PYTHON` selects the Python executable; `SDK_BROWSER_CHANNEL=chrome` uses
an existing Chrome install instead of Playwright Chromium.

The browser checks real preview theme changes and App package review/install/open
with working controls. It allows HTTP only to its two ephemeral loopback servers;
Engine tests are separate. This is web App acceptance, not a native credential-store
or Tauri certification. It does not claim universal network isolation.

`sdk_test_process.mjs` owns command deadlines and failure logs. Its regression
suite, `node --test test/sdk_test_process.test.mjs`, checks error output, a live-root
timeout, a parent that exits before its piped child and bounded output failure. Test cleanup validates the
owned temporary root. Results, logs and screenshots are under
`node_modules/.cache/cluaiz-tests/sdk-consumer/<run>/`; temporary dependencies are
removed. Re-run from npm so the actual npm CLI path is available.

`.github/workflows/sdk-check.yml` defines macOS Node 20.19.0/24 checks on reviewed
`sdk-check/**` branch pushes, pull requests or manual dispatch. It uploads only
JSON/log/screenshot proof and has no publish/release step. Linux uses the same
commands on the approved Google CPU VM. A workflow file is not evidence that its
remote jobs passed; record each actual run before claiming platform acceptance.

## Toolkit / component reference

Build private packages with npm run build:extensions, then run
npm run test:component-reference. Four checks cover all 29 real source owners,
truthful availability labels/public exports, direct/hash reference routes, guide
commands, SDK CSS and the UI graph's lack of App stores or API clients.

Add -- --browser to start the actual browser fixture and open its printed
COMPONENT_REFERENCE_BROWSER_URL. The runner binds distinct unused loopback ports
and accepts results from that exact origin only. It exercises every gallery entry,
the shared dropdown, copy success/failure, the actual preview theme store and
Toolkit's reuse of the gallery. Clipboard is controlled in the fixture, then
restored; no system clipboard is written. No model/Engine is launched. The runner
closes its own servers and saves ignored evidence under component-reference/.

npm run test:extension-artifact -- --component-reference uses the existing
independent author runner to write all eight displayed SDK examples into a new
project outside the App, install actual local tarballs offline, typecheck, build
and pack. It does not publish packages or certify a downloaded installer.

## Screen capture

`screen_capture.test.ts` runs the real rules, menu rows, packet reader and serializer with the native commands replaced
at the Tauri boundary (`helpers/fakeCapture.ts`): the form for each kind of model, the longest time, a model change,
every mode of the bar, several attachments, sound (as sound, as words, missing, failed, silent), the microphone as it was left, cancel and errors, another chat or none meanwhile, a private chat. `screen_capture_support.test.ts` checks the row for
each system; what the system can do is asked once per start, so each `CASE` is a run of its own.

```bash
for t in screen_capture screen_capture_support; do node_modules/.bin/esbuild test/$t.test.ts --bundle --platform=node --format=esm --jsx=automatic --alias:@cluaiz/ui=./packages/ui/src --alias:react=./test/helpers/hookReact --alias:react-dom=./test/helpers/hookReact --external:yaml --loader:.css=empty --loader:.svg=text --loader:.png=empty --outfile=node_modules/.cache/cluaiz-tests/$t.test.mjs; done
node node_modules/.cache/cluaiz-tests/screen_capture.test.mjs
for c in web none failed pictures; do CASE=$c node node_modules/.cache/cluaiz-tests/screen_capture_support.test.mjs; done
```

`capture_send.test.ts` (the `chat_waiting_send` command below) sends a recording from the real `ChatWorkspace`: Enter twice
while speech becomes text, another chat opened meanwhile, the note for a slow send, and a chat with sound that goes on with an
installed model or a connection without sound, by a send and by compaction.

## Web links and menu rows

`browser_open_url.test.ts` opens a web link from every page of the App, with and without a linked IDE project, and expects
the pane beside the main chat to be in sight and an open Settings window to close. `dropdown_icon.test.tsx` renders the
menu rows with the real React and hovers them, with an animated and with a plain icon. `hold_button.test.tsx` takes the same command:
the click of a screen reader on a `HoldButton` asks for a second one, and the click after a mouse or a finger does nothing. The command:

```bash
node_modules/.bin/esbuild test/browser_open_url.test.ts --bundle --platform=node --format=esm --jsx=automatic --alias:@cluaiz/ui=./packages/ui/src --alias:@cluaiz/ui/code=./test/helpers/hookReact --alias:react=./test/helpers/hookReact --alias:react-dom=./test/helpers/hookReact --external:yaml --loader:.css=empty --loader:.svg=text --loader:.png=empty --outfile=node_modules/.cache/cluaiz-tests/browser_open_url.test.mjs
node node_modules/.cache/cluaiz-tests/browser_open_url.test.mjs
node_modules/.bin/esbuild test/dropdown_icon.test.tsx --bundle --platform=node --format=esm --tsconfig-raw='{"compilerOptions":{"jsx":"react"}}' --banner:js="import{createRequire}from'node:module';const require=createRequire(import.meta.url);" --alias:@cluaiz/ui=./packages/ui/src --external:react --external:react-dom --external:react/* --external:react-dom/* --external:yaml --loader:.css=empty --loader:.svg=text --loader:.png=empty --outfile=node_modules/.cache/cluaiz-tests/dropdown_icon.test.mjs
node node_modules/.cache/cluaiz-tests/dropdown_icon.test.mjs
```

## Native transport checks

`native_transport.test.ts` exercises the actual fetch-compatible native adapter with an injected Tauri command boundary: request encoding, real Response streams, bounded reads, abort/start/header/body races, origin refusal, status/errors and no TCP fallback. It also checks that Developer Hub native mode returns the actual response status/body and refuses the old browser simulation. Bundle with the same esbuild/Node workflow below.

`test/native-transport/` compiles the actual Rust client, response owner and startup guard without Tauri/model loading. Its default Windows suite uses real named pipes. Run from the App repo:

```powershell
cargo test --offline --manifest-path test/native-transport/Cargo.toml --target-dir app/src-tauri/target -- --nocapture
```

The ignored child helper is invoked only by its bounded ownership test. `actual_cli_acceptance` is a separate ignored test requiring an explicitly supplied disposable Engine home and native endpoint; it never silently connects to the user's Engine. The P7 private acceptance runner launches/stops its own fresh-home CLI and records real health/auth/model-list/text-ingest plus zero Engine TCP listeners. See the foundation plan for executed output; these checks do not certify native WebView dispatch, Linux/macOS or model inference.

The chat-hook regression needs React external to avoid bundling its server CommonJS loader. Bundle the large icon-data package rather than importing its full module graph at test startup. Run this bundle directly: Node's `--test` discovery can exclude a bundle placed inside `node_modules`.

```powershell
node -e "require('esbuild').buildSync({entryPoints:['test/chat_send.test.ts'],bundle:true,platform:'node',format:'esm',jsx:'automatic',outfile:'node_modules/.cache/cluaiz-tests/chat_send-p7-bundled-icons.test.mjs',external:['react','react/*','react-dom','react-dom/*','zustand','zustand/*','@tauri-apps/*','framer-motion','lucide-react','@hugeicons/react']})"
node node_modules/.cache/cluaiz-tests/chat_send-p7-bundled-icons.test.mjs
```

## Extension foundation checks

`extension_chat.test.ts` runs the real SDK, session adapter, Zustand store,
ChatStorageManager and EngineFs JSON/JSONL driver with only filesystem HTTP and
model response boundaries replaced. It checks same-catalog saving, unchanged main
selection/URL, saved owner/history restoration, copied/cross-package handles,
independent grants, incognito, busy admission, failure/retry, abort/disposal, stale
loads and missing-history refusal. A minimal browser DB boundary also exercises
IndexedDB catalog/metadata owner recovery. No real user files, browser DB or model
are accessed. Bundling uses the same React externals as the chat-hook command above.

`extension_foundation.test.ts` runs the actual manifest, registry, owned state, granted SDK and request-job modules. It covers invalid/incompatible/duplicate registrations, downloaded-code refusal, cross-owner data separation, denied service calls, real quota failures, bounded state and immediate cancellation with late provider results. `extension_routes_services.test.ts` covers the router, including Work links with relative names, and shared domain adapter delegation. Bundle these with the existing esbuild/Node workflow below; no new package is required.

These checks do not certify third-party sandboxing, native inference cancellation or downloadable package install/update. Existing Notebook/Library browser acceptance and build results are recorded in the foundation plan.

P6 adds `extension_contracts.test.ts` for normalized metadata, current-host compatibility, exact catalogue selection, explicit identity mapping, package-relative entry validation and alias conflicts. `extension_identity.test.ts` checks host-minted session IDs, same-package job/cancel separation, stable package state, immutable discovery and session grants. These execute the actual modules with service/storage boundaries supplied by the tests; no downloaded code or native Engine principal is exercised.

`extension_stream.test.ts` checks `ai.stream` discovery and its independent grant,
validation before adapter execution, forwarding to the actual chat stream adapter,
split UTF-8 SSE text/reasoning delivery, Engine error/truncated-stream failure,
listener failure, cancellation before dispatch, disposal and late callbacks, and
same-package instance separation. Network responses/providers are test boundaries;
the SDK, domain adapter, SSE parser and request-job owner are real source modules.
No Engine process, model inference, screen layout or native UI is tested here.

```powershell
node -e "require('esbuild').buildSync({entryPoints:['test/extension_stream.test.ts'],bundle:true,platform:'node',format:'esm',outfile:'node_modules/.cache/cluaiz-tests/extension_stream.test.mjs'})"
node node_modules/.cache/cluaiz-tests/extension_stream.test.mjs
```

Bundle each with the installed esbuild API and run Node's test runner (from the App repo, no install):

```powershell
node -e "require('esbuild').buildSync({entryPoints:['test/extension_contracts.test.ts'],bundle:true,platform:'node',format:'esm',outfile:'node_modules/.cache/cluaiz-tests/extension_contracts.test.mjs'})"
node --test node_modules/.cache/cluaiz-tests/extension_contracts.test.mjs
```

Use the same command with `extension_identity` for the session checks. The broader foundation/service/audio checks use the same ESM format.

`attachment_serializer.test.ts` runs the actual upload serializer with browser FileReader as the transport boundary. It checks video payload compatibility (no unsupported `fps`), preservation of audio MIME/bytes through `audio_url`, and unchanged code/PDF/image/pasted-text order. Run it with the same esbuild/Node commands below; actual codec/model execution is tested separately by the engine's isolated media acceptance.

Run from the App repository with the existing Node and esbuild dependencies; no package installation is required.

```powershell
node_modules/.bin/esbuild.cmd test/chat_request.test.ts --bundle --platform=node --format=esm --packages=external --alias:@cluaiz/ui=./packages/ui/src --outfile=node_modules/.cache/cluaiz-tests/chat_request.test.mjs
node node_modules/.cache/cluaiz-tests/chat_request.test.mjs
node --experimental-strip-types --test test/chat_retention.test.ts
node_modules/.bin/esbuild.cmd test/sse.test.ts --bundle --platform=node --format=esm --packages=external --alias:@cluaiz/ui=./packages/ui/src --outfile=node_modules/.cache/cluaiz-tests/sse.test.mjs
node node_modules/.cache/cluaiz-tests/sse.test.mjs
node_modules/.bin/esbuild.cmd test/chat_send.test.ts --bundle --platform=node --format=esm --packages=external --alias:@cluaiz/ui=./packages/ui/src --outfile=node_modules/.cache/cluaiz-tests/chat_send.test.mjs
node node_modules/.cache/cluaiz-tests/chat_send.test.mjs
```

`--packages=external` leaves every bare package name unbundled, and `@cluaiz/ui` ships TypeScript source, so
`--alias:@cluaiz/ui=./packages/ui/src` makes esbuild bundle it. Without the alias Node fails with
`ERR_MODULE_NOT_FOUND` inside `packages/ui/src`. The same applies to the other tests bundled this way
(`attachment_serializer`, `extension_chat`, `extension_chat_ui`, `extension_routes_services`, `extension_stream`,
`tts_response`).

`chat_request.test.ts` is bundled because `chatRequest.ts` imports sibling modules without the `.ts` extension, which
Node's type stripping cannot resolve (`ERR_MODULE_NOT_FOUND` for `useChatControlsStore`).

History tests preserve successful/current attachments and exclude failed or legacy unanswered turns. A failed plain-text prompt stays in the next request at the same position, and a failed attachment turn stays there as its text parts without the media (a media-only failed turn is still left out) (the Engine matches messages by position, so a shifted prompt would be logged as edited); a real edit sends its new text at that position, and Retry sends the same messages as the failed attempt with the prompt once. A reopened chat with more saved messages than its first page sends all of them, oldest first, so the request starts at the Engine's position 0. Retrying a failed save redoes only the failed writes (it never replaces the saved chat); `chat_save_retry.test.ts` checks the exact saved ids for a failed delete then scroll up, a retry during a running delete, request history during a failed delete, a save during a retry, a chat whose page never loaded, a chat with every loaded message deleted, a retry after the chat was reloaded, and the banner after an unrelated save, plus the request history of a chat whose page never loaded (read whole, or the send fails when that read fails), of a new chat (no read), and of a chat whose loaded messages were all deleted before a new message failed to save. It also checks a retry during an answer, unsaved messages across a connection change and a change during a retry, older pages past 1 and 3 unsaved messages, a message that keeps failing, a second Retry, a Retry during a failing save, a send whose prompt fails right after every loaded message was deleted, and no banner after the chat is deleted, and that a message sent during a retry of several unsaved messages is saved after all of them, and that older pages keep arriving past 50 uncounted system cards or 49 failed deletes (bundle and run it like `chat_send.test.ts`). `chat_older_pages.test.ts` checks that messages saved by another window between two page reads show once and are sent once, that a Retry that finishes failed deletes during a page read brings none back and leaves no saved message unshown, and that loaded messages deleted by another window do not make a scroll skip saved messages (shown and sent), and that a message another window saved is not put above older ones when one loaded message is left. `chat_compact.test.ts` checks that compacting a reopened 120-message chat summarizes all 120 messages, that a failed read sends nothing and adds no card, that Context Diagnostics counts the whole chat, that an answer streamed while a compaction reads the chat is kept whole, that older pages read or a deleted card or message during the summary never overwrite a saved message, that a message sent during the summary is sent after it live and after a reload, that a card saved before `covers` still covers the messages above it, that a compaction asked for while the chat streams does nothing, that a failed prompt left out of the summary is not covered and is still sent, that a prompt and a half-written answer saved while a never-loaded chat is read stay out of the summary, and that after a failed compaction Compact now can try again at once while automatic compaction waits. Stream tests cover structured errors, one completion notification, HTTP413, premature EOF, cancellation and consumer failures. The React hook test runs the actual hook, engine adapter, SSE reader and store, with storage/network boundaries replaced for isolation. It verifies the visible error message and same-chat retry payload; it does not inspect browser layout or run a model.

`chat_upload.browser.cjs` uses an existing Playwright package and installed Chrome with an isolated browser profile, an isolated release engine and the built App. It exercises the real upload button/file chooser, browser FileReader, HTTP/SSE, rendered answer and reload persistence. No inference response is replaced. The App picker offers audio, and also video when the selected model supports visual input; the existing staging checks still reject archives/executables.

Supply these environment variables from the App repository:

- `CLUAIZ_BROWSER_PLAYWRIGHT`: existing Playwright package directory (no installation by the test).
- `CLUAIZ_BROWSER_ENGINE`: release engine executable.
- `CLUAIZ_BROWSER_SEED_HOME`: disposable engine fixture home with registry, settings and native media assets; model weights remain external/read-only. Native assets are hardlinked, so both homes must be on the same volume.
- `CLUAIZ_BROWSER_VISION_MODEL`: installed compatible model ID in that registry.
- `CLUAIZ_BROWSER_MEDIA_FIXTURES`: existing genuine `jfk.wav` and `red-blue-audio.mp4` fixture directory, used for picker/media cases.
- `CLUAIZ_BROWSER_GUARD_HOME`: optional original home whose settings/registry/permission/token hashes must stay unchanged (only equality is reported).

Run `node test/chat_upload.browser.cjs --picker` for filters, real audio/video staging/removal and executable rejection; `--text` for real TSX/Markdown answers and chat refresh; `--visual` for image/PDF and optional audio/video recognition; no flag runs text and media. Build the App first. By default the test starts its own local preview; optional `CLUAIZ_BROWSER_APP_URL` uses an existing App server. Only the App and isolated local engine origins are allowed by the browser network boundary. Test-owned processes close on success/failure. Evidence goes into ignored `node_modules/.cache/cluaiz-tests/browser-upload/`.

The fixture uses thinking off and temperature zero; byte/context/RAM limits stay at their seed values. Optional `CLUAIZ_BROWSER_BATCH_TOKENS` sets batch and microbatch only in the disposable home. An observed memory refusal is recorded separately and leaves exit code 2; it never counts as successful recognition. Screenshots/requests/answers are retained per case. Windows browser behavior does not certify Tauri native dialogs, other platforms, arbitrary codecs or recognition accuracy outside these fixtures.

Retention tests cover Settings → Chats & History: defaults never delete, archive timers count from the archive time (legacy archived chats start their timer instead of being deleted), protected/open/private chats are untouched, and delete-inactive and keep-at-most order.

TTS response regressions run with the same esbuild/Node workflow using `test/tts_response.test.ts`. They cover WAV data URI/raw Base64 decoding, WAV versus WebP RIFF signatures, JSON-envelope and binary speech responses, visible structured errors, missing-audio rejection, and default/custom voice payload mapping. These tests replace the network boundary; real model/API synthesis and audible speech quality need separate evidence.

Streamed chat speech runs the same way with `test/tts_stream.test.ts`: `speechStream` hands over each `speech.audio.delta` part even when an SSE event is split across network reads, returns the whole WAV, shows engine errors, and `speechTurns` lets only one message speak (auto-play waits, a user request takes over). Audible playback in a browser is not covered.

Read-aloud queue regressions: `node --test test/persistent_audio_player.test.cjs`. This executes the actual player TSX and turn manager, with deterministic hook, speech and media boundaries (the existing App TypeScript dependency is used, no new package). It checks completed and live messages, metadata duration, pause/resume before metadata arrives, cached replay, abort/unmount, stale replies/events, speaker takeover, visible engine/decode/play errors and retry. This is not a React DOM, browser autoplay or audio-device test. `tts_response.test.ts` also checks that cancellation reaches fetch and rejects with `AbortError`.

Speaker languages run with `node --experimental-strip-types --test test/speaker_languages.test.ts`: no choice sends no list (every language), a choice is kept up to the engine's limit of 10, unreadable storage falls back to none, and languages show their English and own names. The Settings page and the microphone in a browser are not covered.

`memory_contract.test.ts` uses the same esbuild/Node command above: actual adapters/store preserve image/text payloads and retention, retain partial extraction without claiming complete success, expose403/413 failures and keep native ingest model-free. No inference vectors or OCR quality are certified by network-boundary fixtures.

The player suite additionally covers one complete/reference-conditioned request for coherent models, buffering before playback, per-run capability lookup, settings-change cancellation and cached replay. Settings tests check same-document save notifications; speech response/stream tests check bounded busy retries, abort while waiting, unrelated errors and no replay after a delivered part. Existing player icon/metadata test boundaries match the current UI; these tests do not change that UI or prove browser autoplay.

Owned shared chat UI: bundle `test/extension_chat_ui.test.tsx` with the same
esbuild/Node setup as the session tests. It executes the real hook/SDK/store with
filesystem and model boundaries replaced. Three cases check session routing,
missing model/attachments/tools/busy admission and scoped Stop/late tokens.
`test/fixtures/extensions/chat-ui.html` is the browser acceptance entry. Run Vite
from the repo root with `--config app/vite.config.ts --host 127.0.0.1 --port 1438`,
then open that HTML URL. It uses real host/UI/SDK/store under React StrictMode,
with only model/server/storage boundaries replaced. The fixture's visible counters
show main selection/messages, global-stop calls and owned aborts.
Create/bind, copied-main-handle refusal, Send, Stop, late tokens, main new-chat
events, binding changes and workspace close can be checked without loading a
model or writing user chat files. This does not certify native Tauri, model
inference, actual disk persistence or external untrusted extensions.

Input getter regression: `node --test test/inline_prompt_input.test.cjs`. It runs
the actual TSX component with controlled hook/DOM boundaries: text, whitespace,
chips and an unmounted editor return emptiness without setting state; real event
callbacks still update placeholder state. Browser/native checks cover React itself.

Windows native saved-chat acceptance: set `CLUAIZ_ACCEPT_ENGINE` to an existing
compatible release executable and `CLUAIZ_ACCEPT_MODEL` to an installed chat ID,
then run `node test/native_chat_acceptance.cjs` from the App repo. Optional
`CLUAIZ_ACCEPT_SEED` supplies the existing Engine home. It starts Vite and two
actual Tauri/WebView launches, uses native IPC and the real selected model, and
checks streamed rendering, save/restart/read, unchanged main chat, Stop and the
render warning. Existing runtime files are linked/copied into a disposable home;
there is no Engine rebuild or model download. Process-only PATH and offline proxy
settings isolate bootstrap; four real-user files and User PATH are guarded.

The test selects the production EngineFs disk driver only in its fixture, using
native transport to keep real files in its disposable home. It does not certify
the default TauriFs Windows profile directory. Browser HTTP outside the fixture/
report origins is refused; Tauri's own IPC protocol remains allowed. Existing
auxiliary tools/context telemetry HTTP calls may be refused by that guard. Test
results therefore do not certify full UI transport parity. Model/service/disk
responses are not mocked in this run. The runner restores the default debug build
after the test so its temporary dev URL is not left in the usual App artifact.
Evidence, profiles and logs stay under ignored
`node_modules/.cache/cluaiz-tests/extension-chat-hardening/`. One Windows model
case is not a general model/platform compatibility or performance result.

## Bundled extension theme fixture

Start Vite from the repo root using `--config app/vite.config.ts --host 127.0.0.1
--port 1446 --strictPort`, then open `/test/fixtures/extensions/theme.html`. Use
a separate test port/origin, never the running user's App origin: the fixture
initializes the existing theme store for this test. It loads the real stylesheet,
ThemeProvider, extension host and `src/extensions/ui.ts` re-exports. It requests no
model/chat/storage capabilities and needs no Engine or downloaded model.

Type a local draft and increment the counter; switch themes using the host
selector. Compare the host and extension primary buttons, surfaces, text, borders
and corners. The draft/count must remain. Change the accent and font, inspect
hover/focus, and check that the disabled button cannot increment the counter.
The custom panel uses CSS variables, and the secondary button uses exported
semantic classes. This fixture is not registered in production navigation.

This checks same-document CSS reuse. Separate windows, isolated webviews,
downloaded package execution and every possible custom CSS override are outside
this fixture's scope.

## Independent author SDK/devkit

`test/extension_create_steps.test.ts` checks the create steps that App Studio, the developer guide and the
showcase show: the tarball names equal what `npm pack --dry-run` writes, and the shown `cli.mjs create` line
scaffolds a project that declares the SDK, connect and UI packages. `test/app_studio_create_tab.test.tsx` renders the
App Studio Create tab with those steps and checks that the create-steps import is a module import, not text inside a
starter template. Run both bundled:

```powershell
node_modules/.bin/esbuild.cmd test/extension_create_steps.test.ts --bundle --platform=node --format=esm --packages=external --alias:@cluaiz/ui=./packages/ui/src --jsx=automatic --outfile=node_modules/.cache/cluaiz-tests/extension_create_steps.test.mjs
node node_modules/.cache/cluaiz-tests/extension_create_steps.test.mjs
node_modules/.bin/esbuild.cmd test/app_studio_create_tab.test.tsx --bundle --platform=node --format=esm --packages=external --alias:@cluaiz/ui=./packages/ui/src --jsx=automatic --outfile=node_modules/.cache/cluaiz-tests/app_studio_create_tab.test.mjs
node node_modules/.cache/cluaiz-tests/app_studio_create_tab.test.mjs
```

Build private packages with `npm run build:extensions`; behavior tests run with
`npm run test:extensions`. The latter needs npm's supplied CLI path for its actual
archive test; it creates disposable projects, validates rejection cases and uses
real Vite/npm builds. Cases cover scaffold overwrite, bad metadata/type errors,
path traversal/output junctions, ignored config/.env, receipt-listed packing,
hash changes, immutable artifact output and receipt invalidation on failed rebuild.
Temporary cleanup verifies resolved absolute paths stay inside the test temp root.

Independent-project acceptance packs the actual SDK/devkit, installs the tarballs
in a directory outside the App repo, imports SDK types and UI, then runs that
project's check/build/pack/dev scripts. Keep the preview on its own loopback origin;
the real user's App profile is not connected. The preview must show UI-only,
match App themes and respond to draft/count interactions and source reload. Its
production archive must exclude preview controls, source, .env and node_modules.

This is author tooling acceptance, not external runtime installation, per-package
Engine authority or native platform certification. Local evidence lives under
`node_modules/.cache/cluaiz-tests/extension-devkit/`.

## Portable guest bridge (W1-W4)

Bundle test/extension_guest.test.ts with the existing esbuild/ESM workflow and run
its absolute output path with Node. It uses real MessagePorts and existing
SDK/jobs/storage with controlled model/chat service boundaries: negotiation,
grants, storage acknowledgement/quota, original handles, cross-instance tokens,
late results, cancellation, raw ingress abuse, stream credits and oversized audio.
It is not native isolation evidence.

After build:extensions, serve test/fixtures/extensions/guest.html on a separate Vite
test origin. Same-origin guest consumes built SDK guest/UI entries; host uses
real ThemeProvider and test-owned memory storage. Save a draft, edit it and read
back. Switch light/pixel themes; compare computed button color/font/radius and
retained draft/count. Close host; save must fail without increasing write count.

The fixture bootstrap is test-only. No production route/loader, native permission,
Engine/model or user chat profile is involved. Evidence lives in the ignored
node_modules/.cache/cluaiz-tests/extension-guest/ directory.

## Actual developer document runtime (W5-W6)

For browser-only diagnosis, use `npm run test:extension-runtime -- --web-only`.
That mode does not launch/rebuild Desktop and cannot establish native acceptance.

From the App repo, build the private packages, prepare the independent author
artifact, then start the two-host acceptance:

```text
npm run build:extensions
npm run test:extension-artifact
npm run test:extension-runtime
```

Open the printed EXTENSION_RUNTIME_BROWSER_URL in the test browser while the
runner starts a hidden, separately identified Windows Tauri App. Both load the
same self-contained author HTML; the runner compares its SHA-256. The author
project installs actual local tarballs in a disposable directory outside the App
checkout. Installation is offline with scripts disabled and installed-version
pins in that test project; --online can be supplied explicitly if the npm cache
does not contain those versions. Source/artifacts/logs are retained before guarded
temporary cleanup. This helper is test-only and publishes no package.

runtime.tsx uses the actual GuestWorkspaceHost, theme/state owners and surface
adapters. runtime-guest.tsx is independent author source consuming public SDK
imports. Checks cover invalid metadata before execution, actual opaque/native
bootstrap, host DOM/storage separation, resource-policy fetch denial, light/pixel
computed styles, retained draft/count, close/reopen identity and saved state,
an unavailable model service, exact binary sentinel bytes, literal JSON keys
resembling a binary envelope, and two streams with scoped individual stop over
the real channel. Sentinels are controlled transport data, not synthesized audio
or model-generated tokens. No inference is claimed.

On Desktop the guest attempts actual token, Engine, chat-storage, host-message,
surface-create and event-listen commands and must receive Tauri ACL denials.
Closing must revoke its old native label. The runner uses an empty test Engine
home and no real model/Engine. It stops only its own process tree/servers and
rebuilds the ordinary debug binary so a test URL is not left embedded there.
Other desktop OSes/mobile and signed installed execution are not certified.

extension_surface.test.ts also exercises the real source-bound bootstrap with
MessagePorts and bounded native Blob encoding/decoding. Rust surface-state tests
run with cargo test --offline --locked --manifest-path app/src-tauri/Cargo.toml
--lib features::extensions::surfaces::tests. The earlier standalone
extension-surface/ crate retains the limited experimental API/ACL probe.
Runtime evidence is ignored under node_modules/.cache/cluaiz-tests/extension-finish/.

## Real developer WebView chat acceptance (Windows)

Build the independent author fixture with `npm run test:extension-artifact -- --live-chat`.
It scaffolds a project from the real SDK, connect and UI tarballs and produces
`node_modules/.cache/cluaiz-tests/extension-finish/live-chat-document.html`.

Set `CLUAIZ_ACCEPT_ENGINE` to an existing compatible release executable,
`CLUAIZ_ACCEPT_MODEL` to an installed chat model ID, and
`CLUAIZ_ACCEPT_DOCUMENT` to that built HTML. Run
`node test/native_chat_acceptance.cjs`. Omitting DOCUMENT preserves the earlier
bundled/shared-chat-UI acceptance. Neither mode downloads or builds an Engine.

The developer mode runs actual GuestWorkspaceHost, the separate native WebView
and public guest SDK against the installed model. It creates an owned ordinary
App chat, streams a short answer, checks the existing JSONL driver, closes the
App, then relaunches with the same test profile/home and reopens that answer.
A second model request is stopped through its own SDK job; main selection and
messages must remain unchanged. No fixed generated response is substituted.

The runner reuses its existing disposable Engine/config preparation and seed
hash guards. Developer mode bounds context/CPU threads and avoids GPU offload
only in that disposable config. Native guest profiles remain separate from the host;
no global WebView2 profile override is used. It uses the App-installed Vite,
records startup failures and restores the ordinary debug binary afterward.
Each native run uses a unique test application identifier, retained across its
two launches. Tauri 2.11.2 does not forward WindowConfig dataDirectory to the
runtime attributes; that ineffective setting is no longer used for isolation.

As in the earlier native-chat fixture, only this test selects the existing
EngineChatStorageDriver so sessions stay in the isolated Engine store. This does
not certify the default Windows TauriFs path, browser live inference, other OSes,
production downloaded install/signing or every model. Runtime/test logs live
under the existing ignored extension-chat-hardening/native/<run-id>/ folder.

## Real browser developer chat acceptance

Use the same built live-chat document, Engine and model variables above. Also set
CLUAIZ_ACCEPT_BROWSER=1, CLUAIZ_ACCEPT_HTTP_PORT to an unused loopback API port,
and CLUAIZ_ACCEPT_VITE_PORT to a different unused port. Run the same
node test/native_chat_acceptance.cjs command, then open the printed
EXTENSION_LIVE_BROWSER_URL in a real browser while the runner is waiting.
A unique Vite port isolates browser state from the user's ordinary App origin.

This mode launches the existing Engine on 127.0.0.1 and skips Cargo/native builds.
Its temporary token is delivered only to the exact fixture Origin by a no-store
config response, never placed in the URL/results. Missing/wrong Origin returns
403. The guest has no native transport and must not read parent credential
storage. The host clears its token after the successful second phase.

The fixture configures the owned connection before importing ChatStore, then
waits for its existing automatic hydration. It does not launch a competing manual
hydration. It remembers its original fixture URL because normal chat hydration
changes browser history to the production chat route. Reload returns to that
fixture, restores the saved answer, and stops a second real request through the
same public SDK. Main chat selection/messages and exact JSONL rows are checked.
The runner records results/seed-file guards and stops its own Engine/Vite.

## Isolated desktop storage command checks

Run cargo test --offline --locked --manifest-path app/src-tauri/Cargo.toml
--lib features::chat::storage::tests -- --nocapture from the App repo.
The actual storage.rs commands use a cfg(test)-only task-local UUID temp root;
normal App builds keep the existing Known Folder path. Checks cover save/read/
replace/delete, assets, malformed catalog/tail recovery, pagination and invalid
session refusal. This is filesystem-command evidence, not a GUI test writing to
the user's default catalog. See the native chat owner README for details.

## App-owned UI package lifecycle

Run `node test/extension_packages.mjs` (or npm run test:extension-packages) for
bounded USTAR/gzip admission tests, including bad paths/links/checksums and a small
compressed expansion bomb. Native filesystem checks:

```sh
cargo test --offline --locked --manifest-path app/src-tauri/Cargo.toml --lib features::extensions::packages::tests -- --test-threads=1
```

Prepare the actual independent guest with npm run test:extension-artifact, then
run `node test/extension_runtime_acceptance.mjs --packages`. Open its printed
browser URL while it waits. `--web-only` and `--desktop-only` run one host each.
The browser uses an unused origin; Windows uses a unique test application ID.
Its user profile/installed packages are separate from the ordinary App. Logs live
in ignored extension-finish/packages-runtime/<UUID>/; failures remain retained.
The runner stops only its own process tree and restores the ordinary debug build.

The fixture chooses the actual devkit tarball through the UI, checks explicit
installation and permission editing, runs the built guest through the installed
host, verifies storage/theme/scoped jobs and native raw-command denial, then
exercises bad update, new version, stale revision, disable/re-enable and confirmed
uninstall. Saved preferences remain in their original owner. A controlled new
version is re-inventoried by a test-only helper; this is not another production
packer. The local report listener counts actual guest fetch/navigation attempts.
Provider failures/binary sentinels are controlled transport boundaries; this test
does not establish audio or model inference quality or publisher authentication.

## Floating extension presentation

Run node test/extension_packages.mjs --activities for host activity identity,
duplicate/limit, selected Stop, immutable snapshots and late-error/subscription
checks. The same reusable runner accepts --floating with --web-only or
--desktop-only. Logs use extension-finish/floating-runtime/<UUID>/.

The actual Toolkit Open floating action starts the same built package. The fixture
unmounts its package screen/changes route while the App-root activity remains;
instance identity, shared theme and saved state are checked. Browser Close and
the native window close-request path revoke the activity, then it reopens with
saved data. Native close is performed with main's existing window-close API,
which emits the same CloseRequested path as the OS button; no physical mouse
click on the window X is claimed. Main survives, and the old native label is
unusable. All nine existing guest raw-command probes still apply.

A second controlled, inventoried package runs concurrently. Installing, disabling
and uninstalling it must preserve the original guest's instance. Existing bad
update, approved replacement, stale revision and confirmed uninstall checks also
run. Browser self-navigation/fetch probes still count escaped requests. These are
controlled provider/transport tests, not fresh model inference, durable job,
physical drag/resize, background scheduling or other OS acceptance evidence.

## Desktop close-to-tray lifetime

node test/extension_packages.mjs --desktop runs preference/acknowledgement,
rollback, storage denial, native unavailable and browser unsupported checks.
Native lib tests include tray-ready/enable/main-label/quitting close policy and
guest caller refusal. Tauri's existing locked tray dependency is enabled; no
package version upgrade is required.

Run node test/extension_runtime_acceptance.mjs --background after the normal
independent runtime artifact build. It implies desktop/floating/package mode and
does not require opening a browser URL. A visible isolated Windows test window
is used so actual hide/restore can be observed. Logs use
extension-finish/background-runtime/<UUID>/.

Phase 1 checks native tray registration, actual main CloseRequested hiding,
SDK operation from a still-open floating guest while main is hidden, restoration
of the same window/instance, and the real existing preference UI saving false.
The 13 raw guest command attempts include all four desktop commands and must be
denied. The earlier package/floating/sibling checks still run. It leaves an active
floating guest, then requests full Quit. Runner requires process exit code 0;
taskkill cannot count as a successful Quit.

Phase 2 relaunches the same test identity/profile/config, reads persisted false,
removes the controlled installed package, requests normal main close and requires
another process exit code 0. Ordinary debug build is restored afterward. No user
profile is the fixture target and no model download/inference is performed.

Tray icon/menu callbacks share native Show/Quit functions with the tested commands.
Physical tray-menu mouse clicks, Linux/macOS desktop, OS sleep/power scheduling,
startup registration and owned real Engine/model shutdown are not certified by
this controlled fixture. A Chromium class-unregister diagnostic may appear at
Windows shutdown; the runner still requires actual normal native exits.

## AI Memory note contracts

`node --test test/cep_notes.test.cjs` runs actual notes adapters through the shared
CEP transport harness. It checks complete records, UTF-8 byte limits, exact
mutation acknowledgments, pin versus confirmation, supersession scope, malformed
lists, permission/not-found failures, AbortSignal forwarding and no adapter retry.
Rendered lifecycle/race/private-mode and isolated Engine persistence evidence is
recorded in the existing App integration proof; controlled records are not model
behavior proof. Test fixtures never write the user's notes or chat history.

`node --test test/conversation_memory_lifecycle.test.cjs test/chat_preview_options.test.cjs test/catalogue_view.test.cjs`
covers search/source cancellation state, stale chat/private results, score origin,
the actual Preview button's current composer/history payload (the whole saved chat,
not only the loaded page; a failed read shows the error and sends nothing), private refusal,
combined catalogue filters/sorting and logo URL refusal. Controlled hook/component
boundaries are used; this does not certify packaged native rendering or real model
inference/downloads.

`node --test test/cep_task_tracking.test.cjs test/catalogue_task_lifecycle.test.cjs`
covers observed start-once/progress, same-id resume, cancellation preflight and
acknowledgement/refusal, wrong identities/results, expired tasks, stale Engine
switches (including A→B→A), missing accepted ids, receipt reload/corruption and
storage failure. Test receipt stores and Engine responses are controlled; actual
isolated Engine and browser checks are recorded in the existing integration proof.
`node --test test/cep_providers.test.cjs` checks provider response contracts and
the exact cloud model metadata fallback, including saved blank values.

## Automation canvas and node window

`node --test test/automation_*.test.cjs` runs the canvas model (lines, inputs of a step, references, notes, pins), the
node window's condition rows and schedule form (`automation_node_forms.test.cjs`: every operator written and read back
as the Engine's expression, cron lines written and read back, lines the form cannot show kept as typed) and the lines of
every node kind (`automation_ports.test.cjs`: the canvas draws and refuses exactly what `nodes/ports.ts` says), a webhook added from the nodes panel listing its secret (`automation_canvas_lines.test.cjs`) and `{ any: [] }` kept as YAML. 88 tests
on 2026-12-21. Browser checks are listed in `src/features/automation/README.md`.

`automation_editor_home.test.tsx` (bundle with `--jsx=automatic`): the step panels of an automation editor read the editor's home (`useEditorHome`), and a run step's automation is read from that home (Personal sends no project).

`call_open.test.ts`, `call_talk.test.ts`, `call_turn.test.ts`, `call_pause.test.ts`, `call_lost.test.ts`, `call_texts.test.ts` and `call_type.test.ts` run a voice call: the App's real `useVoiceCall` and API client on the same hook runtime, against `test/helpers/fakeVoiceEngine.ts`, an Engine that follows the `voice.*` contract without models (packets, commands, events, sound, lease, and the chat's log with the rules of `sessions.messages`). `test/helpers/callHarness.ts` holds the fake microphone and speaker. Lost replies, outages, a slow chat model, texts over 8 KB, refused numbers, an expired lease, a second window, a failed model and an unknown event are played there. A run with real models is a separate check. Run each one so (Git Bash):

```bash
node node_modules/esbuild/bin/esbuild test/call_turn.test.ts --bundle --platform=node --format=esm --jsx=automatic \
  --packages=external --alias:@cluaiz/ui=./packages/ui/src --alias:react=./test/helpers/hookReact \
  --alias:react-dom=./test/helpers/hookReact --outfile=node_modules/.cache/cluaiz-tests/call_turn.test.mjs
node node_modules/.cache/cluaiz-tests/call_turn.test.mjs
```

`call_waiting.test.ts` (same command, about 65 s) lets the user talk again while the chat model has not answered: the answer is heard, the new words are answered after it, and the call says that it waits.

`call_joined.test.ts`, `chat_question.test.ts`, `call_hands_free.test.ts`, `call_echo.test.ts`, `call_says.test.ts`, `call_words.test.ts`, `call_detector.test.ts` and `speech_mark.test.ts` run with the same command: several turns that the Engine asks as one question, which of several waiting agents asks, turns without a button, the App's own sounds in the microphone, a voice that speaks first, the marked word of a call, the turn detector alone on made-up signals, and the painted marks on a page in memory (`test/helpers/fakePage.ts`). In `call_echo` and most of `call_hands_free` the microphone gets its samples faster than their own time, while the App's sound follows the clock. The "hmm" test holds the clock of `callHarness.ts` (`clock`): only the samples of the microphone move the time, for the loudspeaker too, so a busy computer changes nothing.

`chat_jobs.test.ts` (agents beside a chat) and `automation_permissions.test.ts` (permission questions of automations) and `automation_phone_nodes.test.ts` (the real `FlowStudio` on a phone: + shows the nodes, Close brings the canvas back; the size of the areas a finger taps) use the `chat_waiting_send` command below.

`speech_browser.mjs` opens `test/fixtures/speech-page.html` in a real Chromium, without Engine, models or network: Read aloud changes nothing on the page of a finished answer, and a spoken answer that grows in a chat of 200 rows stays smooth, keeps its row and is followed by the list. With a folder it also takes pictures in a dark and a light theme:

```bash
CHROME=<path of a Chromium> node test/speech_browser.mjs [picture folder]
```

`chat_visual.test.ts` reads charts, number cards and diagrams in every form models wrote, finds pages and documents, and checks the rule of the closed frame. `visual_browser.mjs` opens `test/fixtures/visual-page.html` in a real Chromium, without Engine, models or network: every kind grows as a model writes it without a jump up, and a page of a model tries twelve ways to reach an address and none arrives, nor does one of nine diagrams. A line `OPEN` lists what no rule in a document stops, and the closed address of the App stops those too (`packages/ui/src/chat/visual/README.md`, "The closed address"); its document is read from `app/src-tauri/src/features/page_frame/page.html` (or `PAGE_HTML`), and the list of host names of `chat_visual.test.ts` from `hosts.json` beside it (or `PAGE_HOSTS`). It also prints the longest frame:

```bash
node node_modules/esbuild/bin/esbuild test/chat_visual.test.ts --bundle --platform=node --format=esm --outfile=node_modules/.cache/cluaiz-tests/chat_visual.test.mjs
node node_modules/.cache/cluaiz-tests/chat_visual.test.mjs
CHROME=<path of a Chromium> node test/visual_browser.mjs
```

`call_speech.test.ts` (same command, about 70 s) runs hands-free calls with the speech check: the App's real network and weights behind a worker in memory (`test/helpers/fakeSpeechWorker.ts`), worked-out noises (`test/helpers/roomSounds.ts`) and Hindi and English words of synthetic voices (`test/fixtures/speech`, made with Kokoro). Noises are not sent, and do not stop, lower or lose an answer; words, also quiet ones, are heard from their first sound; without the check the call listens by loudness. The other call tests have no `Worker`, so they run a call by loudness.

`speech_check_browser.mjs` runs the same microphone code, worker and turn detector in a real Chromium that plays sound files as its microphone, and prints how long the check takes. It needs about 60 s:

```bash
CHROME=<path of a Chromium> node test/speech_check_browser.mjs
```

`wav_stream_stop.test.ts` (same command) stops Read aloud while a part is decoded. `call_sounds.test.ts` (same command) plays the call sounds into the real `turnDetector.ts` and checks which moment gives which sound.

`agent_view.test.tsx` draws the agents and the call with the real React: step words, approval sentences, pictures, and which call states are words. Bundle it without the React aliases:

```bash
node node_modules/esbuild/bin/esbuild test/agent_view.test.tsx --bundle --platform=node --format=esm --jsx=automatic \
  --alias:@cluaiz/ui=./packages/ui/src --loader:.css=empty --banner:js="import{createRequire as __c}from'module';const require=__c(import.meta.url);" \
  --outfile=node_modules/.cache/cluaiz-tests/agent_view.test.mjs
node node_modules/.cache/cluaiz-tests/agent_view.test.mjs
```

`markdown_lists.test.tsx` (same command) draws numbered lists: each item has its number, also from another start and around points.

`markdown_own_blocks.test.ts` (the `chat_waiting_send` command below) checks which code blocks of an answer a page may draw itself.

`chat_people.test.tsx` (same command as `agent_view`) draws a chat between a visitor, the AI and a team: sides and names, ticks, not sent, private note, form, system line, typing sign, plain text of people, no change for the AI chat, and the `Avatar`.

`voice_drawing.test.ts` checks the voice of a call without a graphics card: silence is flat, each state of the call has its own movement, no height leaves 0 to 1, the light follows the loudness, and a picture with an earlier time than the one before changes nothing. A quiet voice moves nearly as much as a loud one, the noise of a room goes flat, and the first sound shows within 100 ms. `voice_mascot.test.ts` checks the shape of the logo: what is inside and outside, and its heights. `listed_chats.test.ts` checks that the list of chats stays the same object while words come, and changes for a finished message, a new, a renamed and a removed chat; that the page is not drawn for words of a typed answer or its thinking; and that an update without a change makes no new state. `text_parts.test.ts` checks where a growing Markdown text is cut: the parts are the whole text, closed parts stay the same at every cut position (also when `---`, `<!DOCTYPE`, `<script`, `<!--`, a link target or a footnote comes later), a fence closes as CommonMark says, and 400 random documents drawn in parts give the same page as drawn whole. Bundle them with the same command.

`chat_delete_writing.test.ts` (same command as `chat_streaming_save.test.ts` below, about 20 s) deletes a turn while its answer is written: in its words, its thinking, a running tool, a question for a yes and before the request went out. The request stops, the answer before it stays as it was, and the turn is still gone when the chat is read again. With two answers in one chat it checks that a delete stops only its own request and that Stop ends both. It also checks Stop while the Engine still starts, regenerate, an edited question, the next question, a private chat, another open chat and a spoken row behind the answer.

`chat_typed_messages.test.ts` (bundled like `automation_run_pages.test.ts`) checks that sent words outlive an App that closes before they are saved: into their chat with its mark, never twice, not while their window lives, not for a deleted chat, and into the message box of the same user when there was no chat yet.

`chat_two_answers.test.ts` (the `chat_waiting_send` command below) runs the real send hook with the real numbers of an answer: with two answers in one chat each keeps its own numbers, waiting label, question for a yes and read-aloud state. It also checks that Stop ends a turn whose saved chat is still being read, that a private chat can be deleted right after Stop, that reading the list of chats again loses nothing of an answer, and that no request stays open after an end, an error, a stop, a delete or a chat switch.

`chat_streaming_save.test.ts` runs the real send hook, stream reader and chat store and checks when a half-written answer is saved: at once before a tool call, at most 2 s after the last unsaved word, once in 2 s while words flow, when the page closes, never late after an end, a break or a stop, and never for a private chat. It also checks that read aloud follows an answer that is still written. It uses the installed React and takes about 20 s:

```bash
node node_modules/esbuild/bin/esbuild test/chat_streaming_save.test.ts --bundle --platform=node --format=esm --jsx=automatic --packages=external --alias:@cluaiz/ui=./packages/ui/src --loader:.css=empty --loader:.svg=text --outfile=node_modules/.cache/cluaiz-tests/chat_streaming_save.test.mjs
node node_modules/.cache/cluaiz-tests/chat_streaming_save.test.mjs
```

`call_browser.mjs` opens `test/fixtures/call-page.html` in a real Chromium, without Engine, microphone or network: after a call that began in an empty chat in the large form the messages go down to the message box again, the greeting of an empty chat stands over the voice, a note does not change the height of the box, and with several waiting agents a click on the box or in the list of agents answers only the question that was read. Places are measured once nothing moves any more, so a busy computer gives the same numbers. It needs about 80 s:

```bash
CHROME=<path of a Chromium> node test/call_browser.mjs
```

`long_call_browser.mjs [minutes] [speed] [sound | no-draw | no-check]` opens `test/fixtures/long-call-page.html` in a real Chromium and holds a call of 60 minutes, 20 times as fast: the App's own call, chat store and chat window, with all samples of the microphone (a recorded sentence every 12 s) and of the answers. The Engine is `helpers/fakeVoiceEngine.ts` in the process of the test. Twelve times in the call it collects the garbage and prints the JavaScript heap, the elements and listeners of the page and the memory of its process, then the same after the call, after the browser was told that memory is short, and for the chat alone. `measures` counts the entries that React for development leaves in the browser for each drawn part; the page runs React for production as the released App does, and `REACT=development` shows the other. A last word leaves a part out: `sound` (only the sound, no call), `no-draw` (no chat window) or `no-check` (no speech check). It only measures; it does not fail by itself. The numbers are in `src/features/chat/call/README.md`.

```bash
CHROME=<path of a Chromium> node test/long_call_browser.mjs 60 20
```

`chat_waiting_send.test.ts` runs the real `ChatWorkspace` on that runtime and reads Send and Retry from the elements it would draw, while the words of a stopped spoken turn are on the way. It also checks that an answer with a row behind it is still shown as written, that with a date filter each action changes the message on the screen, and that the message box stays while the App asks a second time who the user is: Send, Retry, a yes to a tool, the settings of the Engine and a message to an agent wait for the answer and do nothing for a viewer, Enter twice sends one message, and "Try again" of a call opens none until then. It bundles all packages:

```bash
node node_modules/esbuild/bin/esbuild test/chat_waiting_send.test.ts --bundle --platform=node --format=esm --jsx=automatic \
  --alias:@cluaiz/ui=./packages/ui/src --alias:@cluaiz/ui/code=./test/helpers/hookReact --alias:react=./test/helpers/hookReact \
  --alias:react-dom=./test/helpers/hookReact --external:yaml --loader:.css=empty --loader:.svg=text --loader:.png=empty \
  --outfile=node_modules/.cache/cluaiz-tests/chat_waiting_send.test.mjs
node node_modules/.cache/cluaiz-tests/chat_waiting_send.test.mjs
```

`tasks.test.ts` takes the same command: the rows of the Tasks page (late, next, moved, missed, waiting, each once), repeats as RFC 5545, the words of reminders, the settings, the weeks of the calendar and what the card of a chat shows. `python test/tasks_browser.py <folder for pictures> [case]` opens the real App at `PAGE` with a made-up Engine that follows the contract of `todos.*`: Today, own tasks, undo, a stale change, calendar with drag and keys, no tasks, 1,000 tasks, an older Engine, a project, the card in a chat (change, delete, bring back), reminders in the App and by the system, settings, and pictures at 390, 1024 and 1440 px in dark and light. Port 8000 is blocked.

`chat_first_question.test.ts` and `engine_off.test.ts` take the same command. The first runs the real send hook, store and storage against an Engine in memory that logs the question itself: a new chat has its question once when the first save is slow, fails, or meets another window or a closing page; the first typed question after a call is there once, and its request does not wait, whatever the save takes; no row of the call goes away or comes twice when the window holds no page of it or 50 of 60 rows, when the first save fails until Retry, when a second question or a delete comes before it, when the chat is read again and opened or scrolled up meanwhile, and when the page closes; the same words spoken without an answer and then typed, an empty chat after a reload, a saved chat that cannot be read, and one that needs 12 s to be read (on a clock that runs 20 times as fast) while another chat opens; a private chat is deleted without the Engine; Stop at an open approval ends the tool and withdraws the question. The second ends the Engine while the App is open: the offline line comes, nothing is started without a press, a failed start says why, an Engine at another address is never started, and Resume Generating starts it once, also in the moment before the App has seen that it ended.

### A voice call with real models

The tests above use no models. This run needs an Engine that has `voice.start` in `rpc.discover`, an installed chat model,
a speech-to-text and a text-to-speech model.

1. Engine: start it with its own data and port, `CLUAIZ_HOME=<new folder> CLUAIZ_PORT=8011 cluaiz serve`, and choose the three
   models in Settings.
2. App: `npm run dev` in `app/`. On another machine, tunnel both ports (`ssh -L 1420:127.0.0.1:1420 -L 8011:127.0.0.1:8011 <host>`)
   and open `http://localhost:1420`: a browser gives the microphone to `localhost` or HTTPS only.
3. Connect the App to that Engine: in the browser console
   `localStorage.setItem('cluaiz_connection_fallback', JSON.stringify({ protocol: 'http', host: '127.0.0.1', port: 8011 }))`, then reload.
4. Without a microphone: Chromium with `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream
   --use-file-for-fake-audio-capture=<speech.wav>` plays a WAV file as the microphone.
5. Check: ask; the words, the growing answer and the voice; talk over the answer; Escape; microphone off and on; a typed message and a spoken one after it; a reload in the call; End. Reload at last: every message is there
   once, in order. Measure the time from the end of the question to the first sound, and listen for gaps between the parts.

`automation_run_pages.test.ts` runs `useFlows` and `useFlowRuns` with their effects and state on a minimal hook runtime (`test/helpers/hookReact`; bundle without `--packages=external` and with `--alias:react=./test/helpers/hookReact --alias:react-dom=./test/helpers/hookReact`, so zustand uses it too): a home or automation change while older runs load, a refresh after more than a page of new runs or during a load of older runs, a running run on an older page and removed runs, a cursor whose run was removed (also with a new run on top), an empty page with a `next` from an older Engine, one call per refresh for 200 runs, and a failed click.

`automation_places.test.ts` (bundled the same way) checks where automations live: a run finds its place however its folder is written, the address keeps section, place and filters and opens older Activity links, all places are read four lists at a time with one runs call, two automations with the same name stay apart, an action goes to the item's own place and re-reads only that list, and a place that cannot be read is named while the others are shown.

`automation_run_filters.test.ts` (bundled the same way) checks the Runs page: a time in the address, which filters go to the Engine and which stay in the App, that a filter over the runs read so far says so, and the Activity tab: a local day made of UTC days, a line's place through its chat, and the filters.

`automation_asks.test.ts` (bundled the same way) checks Approvals and Connections: what a request says in plain words, its run and place, that an approval step is counted once, what the history reads from failed runs, and that a connection is found in a file by its whole name.

`automation_overview.test.ts` (bundled the same way) checks the Overview: which automations need the person, that a count of today and the list it opens begin at the same time, the next scheduled runs, and which automations cannot start.

`automation_helpers.test.ts` (bundled the same way) checks the helper agents: which chat and place each belongs to, search, the chats offered for a new one, that the list is one call with a second one only for an Engine without the `kind` filter, and the name.

`automation_tool_rows.test.ts` checks which tool rows of a chat name an automation (one that ran, one that was saved, a file in `.agents/automations/`), and that other rows stay as they are.

`automation_home_actions.test.ts` (same hook runtime and flags) checks that Remove, on and off, Run and Move to folder taken on home A's list reach home A after a switch to home B, where an automation has the same name.

`chat_panels_whole.test.ts` (same hook runtime and bundle flags) checks that an open Context Diagnostics reads the saved chat once while an answer streams, and that after a chat switch it shows neither the earlier chat's count nor its read error.

`node --test test/cep_flows.test.cjs` runs the automation adapter through the CEP harness; it includes older runs read page by page with the Engine's `next` cursor (`after`), in a project and in Personal, and the older-Engine fallback.

`project_sources`, `project_websites` and `project_connections` (`.test.ts`) run websites and APIs (`src/features/sources`) against an Engine in memory (`test/helpers/fakeSourcesEngine.ts`: files, open workspace, tool answers). Bundle with the `call_turn` command above.

`project_source_pages.test.tsx` (same command as `work_home_tiles` below) checks the pages of websites and APIs on the hook runtime: what a test of an endpoint shows, and that leaving it leaves no question open.

`source_page_copy.test.tsx` renders page copies of websites: nothing is loaded from the website, and links lead to it. Bundle with `--packages=external --alias:@cluaiz/ui=./packages/ui/src` and the real `react`.

`work_home_tiles.test.tsx` checks the top level of a project and of Personal (`.agents` and `sources` beside it, never `sources` inside `.agents`), what the `sources` folder says it holds, and a + with one action. Bundle with the `chat_waiting_send` command above and `--external:*/MarkdownFileEditor`.

`artifacts_save.test.ts` runs the real send hook against `helpers/fakeArtifacts.ts` (the Engine's artifacts in memory): an answer is saved once at its end, a reopened, temporary or stopped chat, an open item, delete both ways, an Engine without artifacts, a refusal and a retry. `library_list.test.ts` checks the list of the Library and reading the sent files while the Engine still builds them. Bundle both with the `chat_waiting_send` command above.

`artifacts_browser.py` drives the running App page with a real Engine on port 8011 (another one with `ENGINE_PORT`) and a home of its own; the answers are written in the test, so no model is needed. It never reaches port 8000 and stops the Engine it started. `old` runs the steps for an Engine without artifacts:

```
python test/artifacts_browser.py <cluaiz.exe> <folder for pictures>
python test/artifacts_browser.py <older cluaiz.exe> <folder for pictures> old
```

`node --test test/macos_permissions.test.mjs` checks that the macOS App has a text for the microphone question, in the file that Tauri reads.

`automation_slot_tap.test.ts` presses the remove button of a round card with a finger, a mouse and a key. It is bundled as `chat_waiting_send.test.ts`.

`node --test test/table_file.test.ts` checks the CSV, Excel and JSON files of the SDK's table export.

`node --test test/store.test.mjs` checks the Cluaiz Store without a page: old and new addresses, search, order, filters with counts, front page rows, the recommendation, the main button of each kind, workspaces that are part of Cluaiz, and that samples are in development builds only. `node --test test/store_tasks.test.mjs` checks its downloads and installs with the real hooks and page and a made-up Engine: what failed is said once on every page, a refused or early pause and cancel, Retry. `python test/store_browser.py [folder for pictures]` opens the running dev App (`PAGE`, default `http://localhost:1420`; `CHANNEL=msedge` for Edge) with made-up models and a made-up Engine: the rail, tabs, search, filters beside the list and in a sheet, 400 px, reload, Back, keyboard, an Engine that does not answer, old addresses, a running download and what failed. Every other address is blocked. `node --test test/developer.test.cjs` checks the Developer button and its APIs and SDK tabs.

`data_table.test.tsx` checks the table, the board, the facts list and the time line of the SDK: row window, selection, keys, and what a screen reader gets. Bundle it with

```
node node_modules/esbuild/bin/esbuild test/data_table.test.tsx --bundle --platform=node --format=esm --packages=external --alias:@cluaiz/ui=./packages/ui/src --jsx=automatic --outfile=node_modules/.cache/cluaiz-tests/data_table.test.mjs
node node_modules/.cache/cluaiz-tests/data_table.test.mjs
```

`page_builder.test.tsx` checks `@cluaiz/page-builder`: the tree of blocks, the saved format of every element, template and starter page, what visitors do not get, pictures, the cover, the most pages, a viewer. Bundle it with

```
node node_modules/esbuild/bin/esbuild test/page_builder.test.tsx --bundle --platform=node --format=esm --packages=external --alias:@cluaiz/ui=./packages/ui/src --alias:@cluaiz/page-builder=./packages/page-builder/src --jsx=automatic --loader:.css=empty --loader:.svg=text --loader:.png=empty --outfile=node_modules/.cache/cluaiz-tests/page_builder.test.mjs
node node_modules/.cache/cluaiz-tests/page_builder.test.mjs
```

`node --test test/chat_scroll.test.cjs` also checks that older messages that load above are not counted as unread. `node --test test/theme_derive.test.cjs` also checks that muted text has a contrast of 4.5 to 1 or more in every theme, that a chosen background and brand colour never move each other, and the contrast of text over 6,088 backgrounds. `python test/theme_colours_browser.py <folder for pictures>` picks both colours in the running dev App with a made-up Engine.

`code_send.test.ts` (bundled like `chat_send.test.ts`) checks what the Code chat sends: only for its own open project and account, after the files are saved, and with the tool that is installed. `code_terminal_recovery.test.cjs` (`node --test`) checks the terminal: a command is started once, found again after a reload, takes keys in order, and the refusal while command lines are off.

`chat_origins.test.ts` checks where a chat belongs (marks only, never its title), the tabs of the Chats list, where a click opens a chat, the question about unsaved changes, and that a chat of unknown length is not saved as empty. `rail_fit.test.ts` checks how many app icons fit in the rail. `automation_histories.test.ts` (bundled as the first) checks the rows of automations made from the Engine's sessions of kind `automation` and `run`: one row each, last run, number of runs, the chats under it. `automation_flow_groups.test.ts` checks the groups of the automation list, the projects without automations, which folders are read first, and the chat that started a run. Both are bundled as `chat_waiting_send.test.ts`, the first with `--resolve-extensions=.ts,.tsx,.mjs,.js,.json` and `--alias:@cluaiz/page-builder=./packages/page-builder/src/index.ts` too.

`python test/close_stack_browser.py` opens a dialog of the SDK in the running dev App (port 1420, no other address is reached) and presses Escape with a dropdown, a submenu, a date picker, a picker and an action menu open: only that layer closes and typed text stays.

`python test/storage_browser.py [folder for pictures] [part of a case name]` opens Settings > Storage in the running dev App with a made-up Engine: used space and its kinds, the low-disk warning, delete to the bin and for good, a server without a bin, an older Engine, a failed and a slow count, cloud storage, databases, and 390 px dark and 1024 px light. Run it in parts (`external`, `database`, `look`) on a busy computer.

