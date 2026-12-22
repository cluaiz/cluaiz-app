# `@cluaiz/connect`

Secure bridge connecting sandboxed Cluaiz extensions to the Cluaiz App host and active theme.

**Live SDK docs:** https://cluaiz.com/docs/cluaiz-app/sdk

## What it is

`@cluaiz/connect` is the guest-side connection package for Cluaiz extensions. It establishes a private MessagePort session with the App host, syncs theme variables in real time, and lets extensions call approved host capabilities safely.

## Why use it

- **Zero leaked credentials:** extensions never touch Engine owner tokens or internal App stores.
- **Permission-gated:** every call passes through the App host, which returns structured `ExtensionError` / `ExtensionBusyError` if a grant is missing or the Engine is busy.
- **Live theme sync:** `bindExtensionTheme` updates CSS variables immediately whenever the user changes themes in Settings.

## How it works

```text
Extension WebView
  -> bootstrapExtension()  (private MessagePort)
  -> Cluaiz App Host       (grants and scopes)
  -> Theme / Storage / Dialogs / Engine CEP
```

## What it can and cannot do

| Can do | Cannot do |
| --- | --- |
| Connect to a reviewed Cluaiz host and subscribe to theme changes | Auto-discover Engine URLs or tokens in a standalone browser |
| Provide scoped access to storage, notifications, dialogs, and CEP calls | Call `tokens.*`, `config.*`, or `security.*` methods |

## Install

```bash
npm i @cluaiz/connect@alpha
# or install everything together:
npm i @cluaiz/sdk@alpha
```

## Quick start

```ts
import { bootstrapExtension, bindExtensionTheme, ExtensionBusyError } from '@cluaiz/connect';
import { createCepClient } from '@cluaiz/cep';

const connection = await bootstrapExtension();
if (!connection) throw new Error('Open this view inside Cluaiz App');

const stopTheme = bindExtensionTheme(connection.sdk.theme, document.documentElement);
const cep = createCepClient(connection.sdk);

try {
  const models = await cep.models.list();
  console.log(models);
} catch (err) {
  if (err instanceof ExtensionBusyError) console.warn('Retry after', err.retryAfterSeconds, 's');
} finally {
  stopTheme();
  connection.close();
}
```
