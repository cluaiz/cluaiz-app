# Extension SDK — private author alpha

- **Purpose:** installable metadata/types/UI package built from existing Cluaiz App sources.
- **Scope:** local npm tarballs; not published and not a stable external runtime API.
- **Owners:** `src/extensions/client.ts` owns SDK types; existing `contract.ts` and
  `validation.ts` own manifest/path checks; existing UI controls/CSS own rendering.

```mermaid
flowchart LR
  A["Existing contract + client types"] --> B["SDK root + declarations"]
  C["Existing shared UI controls + CSS"] --> D["SDK /ui and compiled /ui.css"]
  B --> E["Independent author project"]
  D --> E
```

## Imports

```tsx
import type { ExtensionSDK, ExtensionContract } from '@cluaiz/extension-sdk';
import { validateExtensionContract } from '@cluaiz/extension-sdk';
import { Button, Input, Card, themeTokens } from '@cluaiz/extension-sdk/ui';
import '@cluaiz/extension-sdk/ui.css';
```

The UI entry also exports Badge, Tag, ToggleSwitch, Dropdown, DropdownItem
and Tooltip, with their owning public props types. React and ReactDOM 19 are
peer dependencies; the package does not embed a second React renderer. Card's
header/title/description/content/footer exports remain available.

Open /components or Toolkit → App SDK for live examples, imports,
props/defaults and CSS setup. Only entries labelled SDK export are standalone
package imports. App-connected and source-reference entries are not advertised
as independently available controls. Import ui.css once; custom author utility
classes need the author's own CSS/build. Connected documents receive host theme
variables through the existing bridge; standalone preview uses the existing
ThemeProvider and is UI-only.

`ExtensionSDK` describes the current host-issued bundled service object. Importing
that type does not create a connection, obtain credentials or grant permissions.
The root entry exports no Engine fetch client or global App store. Metadata
validation does not certify host runtime compatibility or publisher identity.

The UI subpath exports the same components as `src/extensions/ui.ts`; React is a
peer, not embedded into the UI library bundle. An independent web UI bundles its
own runtime dependency. It cannot import the privileged App's live React context.
Compiled CSS includes public control utilities and the existing semantic classes;
authors do not need Tailwind. Existing variables such as `--bg-primary`,
`--text-primary`, `--border-color`, `--radius-lg` and `--font-family` remain the
theme contract. The devkit supplies a disconnected preview provider. The guest
entry can receive host theme updates through an explicitly supplied private
connection; installed guest execution is still a later phase.

## Portable guest connection (private alpha)

Import connectExtension, messagePortTransport, bindExtensionTheme and ExtensionError
from `@cluaiz/extension-sdk/guest`. This exports author-side code only; host
dispatch/stores/credentials are absent.

Pass a transport supplied by a reviewed host adapter to connectExtension. It returns
a Promise of `{sdk, close}`. The same GuestExtensionSDK covers Web/Desktop descriptors;
choosing a descriptor does not implement native execution. No automatic
window/global discovery or Engine connection is performed.

Guest models/AI/audio/chat use the existing job API. Guest storage is asynchronous:
await host acknowledgement. Old bundled ExtensionSDK storage stays synchronous
and source compatible. Public chat handles are opaque; copied objects fail.

Use bindExtensionTheme(connection.sdk.theme, document.documentElement), retaining
its cleanup. Existing semantic variables/classes update without another palette
or theme store. The view owner must close its connection. Check grants and handle
unavailable services.

bootstrapExtension() returns null in a standalone document. Inside a reviewed
App developer surface it waits for the private source-bound port and returns an
ExtensionConnection. Retain its close method and the theme cleanup. The generated
author entry uses this automatically; it never discovers an Engine URL/token.

The DEV-only App route /extensions/developer.preview/main opens the devkit-built
dist/index.html after showing its declared capabilities. Browser and Windows
adapters reuse this guest API; this manual developer run is not package
installation or authenticated publisher identity. Run your own unsigned output.
The App guest/surface READMEs document protocol/resource limits and platform proof.

## Files and build

The same build also compiles all 24 `@cluaiz/ui/*` subpaths (including `/chat`,
`/file`, `/feedback`, and `/icon/lucide`) into `packages/ui/dist/` with shared chunks, prepares
the root `@cluaiz/ui` entry and `@cluaiz/ui/styles.css`, and builds the
companion zero-dependency `@cluaiz/cep` package in `packages/cep/dist/`.
The author command (`dist/cli.mjs`, bin `cluaiz-extension`) and the preview
(`@cluaiz/extension-sdk/preview`) are bundled into this package's `dist`, so a
short project needs only this package and `@cluaiz/ui` (plus `@cluaiz/cep` when
using typed CEP calls).

- `src/index.ts`: pure metadata validation and type exports only.
- `src/ui.ts`: direct shared UI entry; `src/guest.ts`: author connection entry.
- `src/client.ts`: the lazy `cluaiz` client, exported from `src/guest.ts`.
- Generated `dist`: ESM, compiled CSS and the complete declaration dependency
  graph, so consumers need no App source checkout. Do not hand-edit generated files.
- Declaration generation checks TypeScript sources individually. JSON dependencies
  have no declaration output and are excluded from this emission pass. Vite client
  declarations provide the CSS import types used by the shared components.
- From the App repo run `npm run build:extensions`, then `npm pack --workspace
  @cluaiz/extension-sdk --ignore-scripts --pack-destination <existing-output-folder>`.
  `private: true` prevents accidental publication; local pack/install is allowed.

Failures from the existing validator propagate as errors. There is no fake SDK.
Services require a real supplied host connection. External installation and
publisher verification are not provided by this tarball. Importing SDK types
does not grant a capability or establish a native/OS sandbox.

## Lazy client

`src/client.ts` gives an independent frontend one lazy connection to an App-issued
private extension endpoint.

```ts
import { cluaiz, bindExtensionTheme } from '@cluaiz/extension-sdk/guest';

const connection = await cluaiz.connect();
const unbind = bindExtensionTheme(connection.sdk.theme, document.documentElement);
await cluaiz.app.storage.set('view', { tab: 'overview' });
// Requires cep.call and Engine access approved in the App permissions screen.
const tools = await cluaiz.call('tools.list', { kind: 'skill' });
// On frontend disposal:
unbind();
cluaiz.close();
```

Importing performs no connection. `cluaiz.connect()` rejects outside an App-issued
endpoint; lower-level `bootstrapExtension()` returns null. Concurrent calls share one
connection. `cluaiz.app.theme.current()` and `subscribe(listener)` are asynchronous;
the latter resolves to an unsubscribe function. `cluaiz.call` preserves Engine method
names, results and CEP error code/data. HTTP busy responses throw `ExtensionBusyError`
with `status: 429` and optional `retryAfterSeconds`; no automatic guest retry is performed.
The manifest declares `cep.call` plus Engine groups, scopes and rate limits. A user
explicitly creates the extension key in App permissions; guest code receives no token.
Test: `node --test test/extension_public_sdk.test.cjs`.

Until 2026-12-13 this client lived in a separate SDK package together with
UI components. That package was removed: the UI components moved into `@cluaiz/ui`
subpaths and this client moved here, so each import names the package that owns it.

## Host UI, clipboard, and dialog helpers

Guest connections expose five scoped helper methods gated by explicit lowercase
manifest capabilities (all enforced on the host in `src/extensions/guest/host.ts`):

| Guest call | Capability | Limits & safety |
|---|---|---|
| `sdk.ui.notify({ message, tone? })` | `ui.notify` | Non-empty trimmed `message` (max 280 chars); `tone` is `info`, `success`, `warning`, or `error`. |
| `sdk.ui.openExternal(url)` | `ui.open-external` | Max 2048 chars; only `http:` and `https:` URLs allowed (other schemes return `DENIED`). |
| `sdk.clipboard.write(text)` | `clipboard.write` | Max 64 KiB string (`64 * 1024` chars). |
| `sdk.dialog.pickFile({ accept?, multiple? })` | `dialog.pick-file` | Browser file picker; returns selected file metadata/content with no OS path leak (`accept` trimmed to 200 chars). |
| `sdk.dialog.saveFile({ name, content, mimeType? })` | `dialog.save-file` | Rejects path separators (`/`, `\`, `:`, `\0`), `.`, and `..`; `name` max 180 chars, `content` max 512 KiB. |

## Typed CEP companion (`@cluaiz/cep`)

For typed access to Engine CEP methods over an extension connection (requires
the `cep.call` capability and user-approved Engine groups/scopes):

```ts
import { bootstrapExtension } from '@cluaiz/extension-sdk/guest';
import { createCepClient } from '@cluaiz/cep';

const connection = await bootstrapExtension();
if (!connection) throw new Error('Run inside Cluaiz App');
const cep = createCepClient(connection.sdk);
const models = await cep.models.list();
```

See `packages/cep/README.md` for standalone HTTP usage and regeneration from
the Engine's `docs/api/cep/openrpc.json` (`test/cep_client_drift.test.mjs`).

## Author command

Install the local extension-sdk tarball in an author-tools folder, then run its command:

```powershell
npm install --save-dev C:/packages/cluaiz-extension-sdk-0.1.0-alpha.1.tgz
npm exec -- cluaiz-extension create C:/work/my-notes --id author.notes --sdk C:/packages/cluaiz-extension-sdk-0.1.0-alpha.1.tgz --ui C:/packages/cluaiz-ui-0.1.0-alpha.1.tgz
```

The target must be new. In the generated project, run `npm install`, `npm run dev`,
`npm run check`, `npm run build` and `npm run pack`. Missing companion packs, existing
targets and invalid metadata fail before source files are written. The end-to-end
consumer run is `npm run test:sdk-consumer`.
