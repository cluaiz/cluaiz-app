**Installed document services.** `GuestWorkspaceHost` chooses credential-bound
`scopedExtensionServices` for installed documents. The bundled App adapter is not
its default. Browser hosts advertise storage only; a package requiring Engine
capabilities gets an explicit desktop-access error. Optional unavailable services
are absent from the granted capability descriptor. Trusted test services can still
be injected explicitly.

**Installed count refresh.** `ModelCatalogue` reads the installed models again (its own list and, through
`modelDownloadStore.installedChanged`, the sidebar's "Installed N") whenever a download stops being tracked,
not only when the task returns a result. `ToolkitSidebar` also reads them again when the shared download entry
goes away and when Local or Cloud is chosen. Before, only a result counted: a download that finished while the
model page was closed (for example while Cloud was open) left "Installed N" at the old number until a reload.
Checked on 2026-11-30 with a real Qwen3.5 0.8B Q4_K_M download on a test Engine (port 8012, its own
`CLUAIZ_HOME`). Downloading with Cloud open, then going back to Local: the count stayed at 1 before this change
(the Engine listed 2) and shows 2 after it. The Engine-restart path was not run.

# Extension workspace view host

- **Purpose:** mount an App-owned bundled contribution inside the existing shell; optionally reuse the chat workspace alongside it.
- **Entry:** `ExtensionWorkspaceHost.tsx` accepts `extensionId`, `viewId` and an optional host registry for composition/tests.
- **Core owner:** [manifest, SDK and lifetime contract](../../extensions/README.md).
- **Design:** existing Button, theme variables, App shell and ChatWorkspace. No separate theme/chat implementation.

## Models & Tools navigation

Phone and tablet (src/core/README.md, Screen sizes): a Toolkit section, a family or an installed model
row calls `showPage()`, so a phone shows that page with Back and a tablet closes the sidebar drawer.

A family card of the App Store and the header of a family row open on a click anywhere; for the keyboard and a screen reader
the "Browse family" button and the family's name are the way in. A `role="button"` on the whole card was not taken, because
the card has a button inside. Test: `node --test test/model_family_keyboard.test.cjs`.

`ModelPackagePanel` is the family view's single package selector. Slider cards summarize package
counts/formats; they keep no independent quantization state. Selection uses variant IDs, and the
existing `chooseModelVariant`/`modelInstallReference` contract owns the command and install target.
Shared Button/Card/Badge components supply theme styling. Invalid or ambiguous package references
are shown before dispatch. `ModelCatalogue` reuses `useCatalogueTask` and `CatalogueTaskStatus` for
progress, errors, rechecks and explicit forgetting; it never automatically discards failed tracking.
An unavailable installed-model inventory is visible with a connection retry action.

`ToolkitWorkspace.tsx` loads Models & Tools at `/models-and-tools`. It
composes the model catalogue and the Connectors, Agent Skills, and Plugins &
Tools listings. These sections restore from the URL. Existing `/toolkit` links
continue to work.

The Apps popup opens App Store (`/app-store`) or App Studio (`/app-studio`).
The rail has a button for the store too, called Cluaiz Store like the page.
`AppStore.tsx` has the tabs Discover, Apps, Models, Plugins, Skills and Connectors, the Installed button and one
search over all of them. It opens bundled contributions and uses the existing package importer,
permission review, and installed app list. Models and packages are `ModelCatalogue` and `ToolCatalogue` with a
`store` prop, which takes their own header and search away and passes the search of the page; downloads and
installs are the same code as in Models & Tools. The tab is `store` in the URL, an open family, model or package
is `family`, `model` or `package`. The App removes these at its start on other pages than Models & Tools, so
`AppStore` keeps the ones of a direct link and puts them back once. With Installed open, a link to a model that is
not installed shows no model page. Installed also names the models that the public list does not have, such as a file
of your own, and says when the Engine does not answer, with a button to try again. The rail's store button leaves an
open model page: `pushViewRoute` tells the page that the URL changed. `store.css` and `store-art.png` hold the look. `test/store_browser.py` checks
the page in a browser with made-up models. App Studio links the devkit build
flow, the component SDK reference, and package import. In developer builds,
its Preview tab opens the existing built-HTML and grant flow. Links to the old
extensions and SDK sections open the corresponding Apps pages.

The Create tab's terminal steps, the developer guide (`src/components/showcase/DeveloperGuide.tsx`) and the
showcase quick start all come from `extensionCreateSteps` in `packages/extension-devkit/src/createSteps.ts`:
build the packages, create `../packs` with a `node -e` mkdir (it works when the folder exists, in cmd,
PowerShell and POSIX shells; plain `mkdir` fails there), `npm pack` the SDK, connect and UI workspaces into it, run
`packages/extension-devkit/src/cli.mjs create` with those three tarballs, then `npm install` and `npm run dev`.
The tarball names come from the three package.json versions. Before, these screens showed
`npx cluaiz-extension create ./my-app --id ...`, which fails: the `cluaiz-extension` command is not on the npm
registry and `create` needs `--sdk`, `--connect` and `--ui`. `test/extension_create_steps.test.ts` checks that the
names match `npm pack --dry-run` and that the shown create line scaffolds a project with the three packages.

```mermaid
flowchart LR
  R["Notebook / Library / identity route"] --> H["ExtensionWorkspaceHost"]
  H --> L["Validated bundled loader"]
  L --> S["Session + optional activation"]
  S --> V["Existing view, optionally alongside shared chat"]
  V --> B["with-chat: showChat(instance handle)"]
  B --> O["SDK read: validate owner and load saved history"]
  O --> C["Existing ChatWorkspace bound to that session"]
  C --> J["Send / Stop through its SDK job"]
  H --> E["Scoped activation/render failure UI"]
  V --> D["Unmount: dispose requests and module cleanup"]
```

The registry supplies reviewed bundled code only. Error boundaries contain React render failures, not malicious JavaScript, CPU loops or native crashes. Downloaded executable packages are rejected by the core registry. Existing screen storage is unchanged.

`ExtensionChatWorkspace.tsx` owns the shared view binding. It mounts the extension
once in a stable workspace position, even before a chat is selected. The extension
creates/reopens its own SDK handle and calls `showChat`; mounting never creates a
chat or shows the main conversation. The existing `ChatWorkspace` scopes its
message actions and input to this handle. Binding changes/unmount cancel only the
UI-owned SDK job, and leave ordinary saved chats in the existing storage system.
Text is supported here; files/tools/microphone controls remain disconnected and
disabled. Notebook/Library retain their existing `full` layouts. No extra database,
theme or player is introduced for these bundled screens.

## Developer document path

In a development build, /extensions/developer.preview/main mounts
DeveloperExtensionWorkspace. It reads one manually selected devkit-built HTML
while inert, validates its embedded metadata and presents its requested grants.
When Chromium/WebView2 exposes `showOpenFilePicker`, **Choose HTML with auto-sync**
polls the selected file every 1.5s and reloads the preview when its `lastModified`
changes. If the extension ID, capabilities, or Engine permissions change, auto-sync
stops and requires fresh approval.
It is for the author's own unsigned output; publisher identity is not verified.

GuestWorkspaceHost gives that document a dedicated existing ExtensionSession,
using the same state/service adapters. Browser execution uses an opaque script
sandbox and private port. Desktop execution uses the caller-bound native WebView
adapter. It handles late async opening, unmount and failures without starting a
global Engine stop. A missing required capability fails before surface creation.

```mermaid
flowchart LR
  D["DEV route / manually selected built HTML"] --> V["Metadata + explicit grants"]
  V --> H["GuestWorkspaceHost / dedicated existing session"]
  H --> W["Browser opaque document"]
  H --> N["Native embedded WebView"]
  W --> S["Existing guest bridge / services / state"]
  N --> S
```

The registry's downloaded React/native-loader rejection remains intact. Normal
local package execution uses a separate installed document host, described below.
Only full workspace/on-demand WebView documents are accepted; external with-chat,
background/floating/native-worker surfaces and publisher authentication remain separate.
See ../../extensions/surfaces/README.md for exact resource and trust boundaries.

## Installed UI packages in App Store

`AppStore` shows the bundled apps and `InstalledExtensions` under Discover, Apps and Installed.
`ExtensionPackageImport` reads
a local devkit `.tgz` while inert and shows explicit approval with shared
`ExtensionPermissions`; developer preview reuses that permission control too.
Installed cards expose Open, Enable/Disable, Permissions and confirmed Uninstall.
Storage errors remain visible and do not become an empty successful catalog.

`InstalledExtensionWorkspace` re-reads the receipt and document before execution.
It refuses missing, disabled, incompatible or changed bytes, then mounts the same
GuestWorkspaceHost. Receipt changes invalidate the previous session; update,
permission changes and disable cannot keep its old SDK handles alive. Deep links
retain the existing extension route; `openInstalledExtensionWorkspace` checks
that the selected installed view is enabled before navigating.

```mermaid
flowchart LR
  T[Toolkit package review] --> P[Shared App package store]
  P --> R[Installed route / receipt verification]
  R --> G[Existing GuestWorkspaceHost]
  G --> S[Existing SDK / jobs / state / App services]
  P --> C[Receipt change notification]
  C --> X[Unmount old guest / revoke session]
```

Package receipts/content are App-owned; saved chat/preferences keep their existing
owners. Uninstall preserves them. No website catalogue or extra Tools installer is
introduced. See ../../extensions/packages/README.md for storage and trust limits.

## App-root floating activities

- **Owner:** ExtensionActivities is mounted beside MainAppContent under the same
  ThemeProvider, outside route selection. Only this owner keeps a floating session
  alive while the user changes the selected App screen.
- **Entry:** Toolkit's Open floating requests one installed package/view. The
  existing InstalledExtensionWorkspace still reads enabled receipts/digests/grants;
  no alternate downloaded loader is introduced.
- **Browser:** a themed drag/resize panel hosts the existing opaque document shell.
  The host owns its header/Close action; author code stays inside the iframe.
- **Desktop:** an offscreen host container owns the existing SDK/bridge and creates
  a separate native guest-only window. Closing the window removes that activity;
  late async opening after Stop closes the returned surface.
- **Controls:** at most three requests, one per package/view; Toolkit exposes Stop.
  Errors stop execution and stay visible until dismissed. Disable/uninstall revokes
  the matching session, and unrelated package changes leave other sessions alone.

```mermaid
flowchart TD
  T["Toolkit Open floating"] --> A["Bounded host activity requests"]
  A --> R["App-root ExtensionActivities"]
  R --> V["Existing installed receipt verification"]
  V --> G["Existing GuestWorkspaceHost / SDK"]
  G --> B["Browser panel + opaque shell"]
  G --> N["Separate native guest window"]
  C["Close / Stop / disable / uninstall"] --> D["Dispose matching session and surface"]
```

This on-demand activity is not persisted/autostarted. Desktop main close hides
the same broker when Run in background is enabled and the tray is ready; otherwise
ordinary close applies. Explicit Quit ends the App. Durable jobs, after-quit execution, native workers,
screen capture and transparent/always-on-top pets remain separate work. Browser
tab throttling is still the browser's behavior. The same App/Engine services are
reused, but each additional view consumes resources; no memory benchmark is claimed.

The App's desktop_lifecycle native owner distinguishes main CloseRequested from
floating Close and full Quit. Hiding main does not destroy its session owner;
existing guests can continue using the same SDK. No extension gains permission
to inspect/change background policy, restore main or quit the platform. Existing
General Settings remains the user control; see ../../core/README.md.

## Catalogue-first onboarding in Toolkit

- **Models:** Toolkit section=models reads the website family/variant list through the public catalogue API. Existing themed family cards/single-model cards, local search/capability/format filters and bounded Show more rendering share the returned snapshot. Actual quantization/package bytes/readiness/support notes come from metadata. Ambiguous/incomplete variants cannot initiate an invented file selection.
- **Install:** one explicit selected catalogue-id:quant is passed to the existing models.download task owner. No download starts on browsing. Final acknowledgment precedes the success notice and real installed-inventory refresh. A refresh failure is distinguished from failed installation. Source/connection/unmount guards suppress stale UI; stopping observation does not cancel server work.
- **Tools:** existing ToolsWorkspace now has Available and Installed views. Installed reuses ToolsSettings and existing offline handling. Available reads root/family pointers, filters locally, loads manifests on deliberate detail opening and uses existing tools.install only for supported skill/plugin/MCP ids. A missing family is an explicit warning. Legacy extension/soul metadata is not executable App UI-package provenance.
- **Common owner:** useCatalogue owns read-view lifetime; api/catalogue owns network/cache/schema. Engine credentials never travel to public website/GitHub. Main App ThemeProvider and existing components remain the design system; no separate dropdown/theme palette or raw HTML renderer is added.

```mermaid
flowchart TD
  T["Toolkit"] --> M["Models: families / models / variants"]
  T --> W["Tools: Available / Installed"]
  M --> P["Public catalogue API / local cache"]
  W --> P
  M --> E["Existing models.download / final task result"]
  W --> I["Existing tools.install / acknowledged result"]
  T --> X["Existing Extensions package admission"]
```

Catalogue availability is not runtime certification. Public signed distribution,
legacy extension conversion and Engine crash recovery remain separate work. The live website
and repository may publish older data than local checkouts; the App displays the
real source or its explicit failure instead of filling missing entries itself.

Models now compose the existing `CatalogueUI` logo/card/search/filter controls and
`catalogueView` filtering: family/model views, provider multi-select, capability,
format and popularity/date/name sorting. Missing popularity/date stays unknown,
after known values. Tool cards use the same themed presentation. Their root list
supplies IDs and kinds; full names, icons and tags appear after deliberately
opening a package. Search includes those opened details without fetching every
manifest. Global tool metadata/OS filters therefore remain separate from the
currently available root metadata; no synthetic package details are filled in.
The initial quantization choice prefers the first package accepted by the shared
install-reference validator, rather than an UNKNOWN/imatrix or incomplete entry.
An explicit user choice keeps its own refusal; format filtering never invents a
different file or bypasses ambiguous quantizations.
Download source is an explicit choice: catalogue ID (default) or the published
Hugging Face `owner/repo:quant`, both through the same Engine task adapter and
package validator. Registry failures are never retried automatically or silently
converted into a direct download. A tracked failed task must be deliberately
forgotten before a new start; changing the source alone sends no request.
Installed badges match the Engine's actual repository, format and primary file;
catalogue references are not compared with Engine-generated installed IDs. An
acknowledged inventory match disables duplicate installation of that package.
Model/tool install actions wait for successful inventory discovery. Opening a
tool's public details cannot clear an Engine-connection error or enable an
offline install; metadata and installed-inventory errors have separate owners.

## A model's page

Under the hero (which already names the maker, architecture and tasks) the selected
model has one bar: the size picker (only with more than one package), the format,
the size, and Download, or Installed with a hold-to-uninstall button. The picker
marks every installed package ("2.55 GiB · ✓ Installed"), not only the chosen one,
so choosing another size that shows Download is not mistaken for a missing install.
Below the bar, small chips show only what the hero does not (parameters, context,
downloads, published month), each left out when the catalogue has no value; then
the `cluaiz run` command with Copy, then the README. An earlier version repeated the
hero's facts in a Details card, put uninstall at its bottom and showed "Your
computer" (RAM and VRAM without saying whether the model fits); the owner found it
spread out and repetitive, so it became this one bar. Whether a model fits the
computer is the Engine's answer (`system.plan`), not shown here yet. Checked with test
catalogue data (one package matching the test Engine's installed Qwen3.5 4B) at 1440
and 320 px: no sideways scroll, no console errors.

The card whose packages the bar shows is the picked card, or else the first card of
the row in the row's own order (search and the family's sort). It used to be the
first model of the page-wide sort, so on the Qwen page the bar showed Qwen3 Coder
Next while the row began with Qwen3 Embedding 4B and the highlighted card was out of
view. A row opened with `pick=` starts scrolled to that card. Download states keep
one height (32 px): the face under the pointer right after Download is clicked reads
"Pause · 16%", not "Pause · hold to cancel", so the percent stays in sight (the
tooltip still says hold to cancel). A paused download keeps its card at "Paused ·
17%" with the bar at 17%, and Resume continues from there. Checked on 2026-11-22
with a real 0.50 GiB download of Qwen3.5 0.8B Q4_K_M on the test Engine (port 8011):
Download, pause at 17%, Resume, Installed, hold to uninstall. That download has two
files (the weights and `mmproj`), and the Engine reports each file's own bytes, so
the percent runs to 100 and starts again for the second file; one total across files
is Engine work in the pull code, not changed here.

## Managing an installed tool

An installed tool's header has three things: Installed, an On/Off switch and a
Manage button. Under it one line says in plain words what the tool uses (each
permission with its icon, or "blocked" when off) and whether it has its API keys
("No API key yet · Add key"); a click opens that tab. Manage opens
`ToolManageDialog` with three tabs, so a new user sees one thing at a time:
Access (the permissions, `ToolPermissionsPanel part="permissions"`), API keys (only
when the tool reads any, `part="settings"`) and Advanced ("When can the AI use
it?", "Ask me before each use?", saved files from `tools.cache` /
`tools.clear_cache`, and uninstall at the bottom). Uninstall is only there, not in
the header. An earlier version put short counts (`1/1`, `0/5`), a second settings
icon and uninstall in the header; the owner found it unclear for new users, so the
counts became words and the controls moved into the tabs. The dialog reuses the
existing panel, `Tabs`, `Dropdown` and `HoldButton`; the approval options live
in `settings/toolModes.ts`, shared with Settings > Tools. Checked at 320 and 1440 px
wide: no sideways scroll, no console errors.

Below the header, one card holds two tabs (`ToolPackageDetails`): Details and
Files; the README stays under the card. Details lists only what the package
states, in plain labels (About, Type, Gives the AI, Internet, API keys it can use,
Used when you ask, Works on, Command), and leaves empty rows out. The earlier
Specifications grid showed "Not listed" / "None" rows, the package id again and
run mode and approvals that now live in Manage. Files is the existing file reader;
a binary file (`.wasm`, libraries, model data, archives; `utils/binaryFiles.ts`,
shared with the catalogue client) is named and explained (`BinaryFileNotice`)
instead of being read as text, where the Engine answered "stream did not contain
valid UTF-8". A read that fails with that answer is shown the same way.

The Engine allows a permission that is not sensitive without asking in the
sandboxed mode (`agents/src/installer/plan.rs`, `decide_permission`). So that this
is never hidden, the panel labels such a permission "allowed by your security
mode", and right after an install a notice names those permissions (or the
optional keys the tool reads). The install question itself is a card with one
line and icon per permission type (`agents/src/permissions.rs` types) and, when
the App is out of sight, a desktop notification (`notifyWaiting`), because the
Engine stops waiting after a while and installs with the asked items refused.

Checked on 2026-11-22 against an isolated Engine (port 8011): Web Search opened
the dialog with "1 of 1 allowed" and its five keys; installing Deep Research showed
the card with Files, and after Allow the page showed "3 of 3 allowed" and the
notice "Internet, Engine methods allowed by your security mode".

## Download and install tracking

**Installed count refresh.** `ModelCatalogue` reads the installed models again (its own list and, through
`modelDownloadStore.installedChanged`, the sidebar's "Installed N") whenever a download stops being tracked,
not only when the task returns a result. Before, only a result counted, so a download that ended any other way
(the Engine restarted or dropped the task while the model was already on disk) left the old number until a
reload. Checked on 2026-11-30 with a real Qwen3.5 0.8B Q4_K_M download on a test Engine (port 8012, own
`CLUAIZ_HOME`): the count went from 1 to 2 when the download finished, also after switching to Cloud during the
download and back to Local. The Engine-restart path itself was not run.

`useCatalogueTask` and `CatalogueTaskStatus` share the existing CEP task owner.
They keep one local receipt per Engine protocol/host/port and model/tool domain:
target plus actual task id, never auth tokens or event logs. The in-memory scope
cache is bounded to32 entries; browser storage remains subject to its quota.
Closing the view aborts its reads, not the Engine task. Returning resumes the same
id and validates the final model/package acknowledgement before showing success.
The App never repeats a start request during recovery. An accepted start with no
captured id remains uncertain; local forgetting requires explicit confirmation.

Actual progress is labelled current transfer while running and last reported
transfer afterward, rather than total-package completion. Unknown totals use an
indeterminate meter. Cancel verifies method/id, then requests `tasks.cancel`;
acknowledgement is cooperative and does not roll back downloaded/installed files.
Expired/restarted/inaccessible tasks and storage corruption stay explicit errors.
Storage failure retains session-only tracking with a warning. Receipt claims
prevent duplicate starts within this JS context; they are not a cross-tab lock,
server admission policy or publisher authentication. Missing receipts cannot
recover tasks started by other clients. Engine TTL/crash recovery remains its own
boundary; no background scheduler or worker is added to the App.
Cloud model details show published inputs, outputs and file limits. Exact
provider/model documentation fills gaps in older provider records.
