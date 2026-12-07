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

## Pending

Local packs are used for acceptance. npm publication is held for the owner's later
approval. Whole native installation-to-CEP acceptance and macOS/Linux credential
store checks remain required; unit checks alone do not establish those flows.
