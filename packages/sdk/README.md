# Cluaiz SDK

Connects an independent frontend to an App-issued private extension endpoint.

```ts
import { cluaiz, bindExtensionTheme } from '@cluaiz/sdk';

const connection = await cluaiz.connect();
const unbind = bindExtensionTheme(connection.sdk.theme, document.documentElement);
await cluaiz.app.storage.set('view', { tab: 'overview' });
// Requires cep.call and Engine access approved in the App permissions screen.
const tools = await cluaiz.call('tools.list', { kind: 'skill' });
// On frontend disposal:
unbind();
cluaiz.close();
```

Build with `npm run build:extensions` at the App root. This entry uses the existing
author guest implementation and declaration graph. The App owns permissions and
transport. Importing the package performs no connection. `cluaiz.connect()` rejects
outside an App-issued endpoint; lower-level `bootstrapExtension()` returns null.
Storage, chat, models and audio keep their existing guest contracts.
`cluaiz.app.theme.current()` and `subscribe(listener)` are asynchronous. The latter
resolves to an unsubscribe function. The theme binding helper applies current and
subsequent host theme changes and returns its own cleanup function.

`cluaiz.call` preserves Engine method names, results and CEP error code/data.
HTTP busy responses throw `ExtensionBusyError` with `status: 429` and optional
`retryAfterSeconds`; no automatic guest retry is performed. Other server failures
retain the guest's redacted service-error contract.
The manifest declares `cep.call` plus Engine groups, scopes and rate limits. A user
explicitly creates the extension key in App permissions. The desktop App stores it
in the OS credential store; guest code receives no token. Engine checks authority.
Changing Engine connection or permissions requires revoking prior access first.
Disable, permission removal, update and uninstall revoke access before proceeding.
Installed model, AI, audio and saved-chat helpers use this same scoped credential.
Their required Engine groups/scopes must be declared along with `cep.call`.
Browser hosts without a credential adapter support local storage operations;
they do not silently execute these helpers using the App owner's connection.

## Theme

The theme lives in `src/theme/`: `tokens.css` (radius, text-size and design foundation CSS variables:
spacing, control sizes, borders, shadows, icons, layers, motion, focus; see [DESIGN.md](DESIGN.md)) and
`themes.ts` (the `AppTheme` names, colour tables, Settings choices and accents), exported by
`src/theme/index.ts`. These files import nothing from the App's `src/`. For now the old App paths
`src/styles/tokens.css` and `src/config/themes.ts` only re-import/re-export these files, so App code
is unchanged; those old paths are removed in a later step.

## Peer dependencies

`package.json` lists in `peerDependencies` every runtime library that `src/` imports: React, react-dom,
framer-motion, zustand, yaml, lottie-react, lucide-react, react-useanimations, @animateicons/react and the
two @hugeicons packages. The host that renders SDK components supplies them, so the App and an extension
share one copy of React and one zustand store per module. The ranges are copied from the App's root
`package.json`; change them there first. When an SDK file starts importing a new library, add it here too.

## Boundary check

Run `npm run check:sdk` at the App root. It reports SDK imports from the App's `src/`, raw controls,
hex colours, inline styles and arbitrary Tailwind values in features, and App imports in `components/ui`,
each with `file:line` and a summary table. It exits 0; `-- --strict` makes it exit 1 on any finding.

## Author command

The same SDK tarball includes `cluaiz-extension` and `@cluaiz/sdk/preview`.
The command bundles the existing devkit implementation and contract validators;
it does not import files from an App checkout. TypeScript and Vite are declared
Node dependencies for authoring. Installed extension archives contain built web
assets, not those tools or their `node_modules`.

Install the local SDK tarball in an author-tools folder, then run its command:

```powershell
npm install --save-dev C:/packages/cluaiz-sdk-0.1.0-alpha.1.tgz
npm exec -- cluaiz-extension create C:/work/my-notes --id author.notes --sdk C:/packages/cluaiz-sdk-0.1.0-alpha.1.tgz --ui C:/packages/cluaiz-ui-0.1.0-alpha.1.tgz
```

The target must be new. In the generated project, run `npm install`, `npm run dev`,
`npm run check`, `npm run build` and `npm run pack`. Development uses a loopback
preview with the shared theme controls. Install the resulting `artifacts/*.tgz`
through Apps > App Store, review permissions and open it from the Apps sidebar.
Standalone preview does not create an App or Engine connection. Missing companion
packs, existing targets and invalid metadata fail before source files are written.

## Pending

Local packs include the App's Apache-2.0 license. A fresh offline consumer installed
the short SDK/UI tarballs, passed strict TypeScript, built shared controls/CSS and
packed a self-contained extension on Windows. A separate temporary project outside
the checkout installed the SDK command and passed create/check/build/pack without
private Cluaiz package dependencies. npm registry publication remains a separate gate.
Windows native acceptance separately exercised installation, scoped Engine calls,
generation, streaming, saved history, speech, transcription, revoke and uninstall.
macOS/Linux credential checks, Engine-version compatibility and owner release
approval remain required. No package has been published by these checks.
