# `@cluaiz/extension-sdk`

Extension manifest validation, host contract types, and CLI tooling for Cluaiz extensions.

**Live interactive docs:** https://cluaiz.com/docs/cluaiz-app/sdk

For building extension UIs and connecting to Cluaiz, install the full suite with one command:

```bash
npm i @cluaiz/sdk@alpha
```

## Quick start

```ts
import { bootstrapExtension, bindExtensionTheme } from '@cluaiz/connect';
import { createCepClient } from '@cluaiz/cep';
import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import '@cluaiz/ui/styles.css';

const connection = await bootstrapExtension();
if (!connection) throw new Error('Run inside Cluaiz App');

const stopTheme = bindExtensionTheme(connection.sdk.theme, document.documentElement);
const cep = createCepClient(connection.sdk);
const models = await cep.models.list();

// On cleanup:
stopTheme();
connection.close();
```

## Manifest validation

```ts
import { validateExtensionContract } from '@cluaiz/extension-sdk';
import type { ExtensionContract, ExtensionSDK } from '@cluaiz/extension-sdk';
```

## Package layout

- Install everything: `npm i @cluaiz/sdk@alpha`
- Connect to the host App: `@cluaiz/connect`
- Engine CEP API client: `@cluaiz/cep`
- Base UI and theme tokens: `@cluaiz/ui`
- Split UI packages: `@cluaiz/icon`, `@cluaiz/emoji`, `@cluaiz/picker`, `@cluaiz/editor`, `@cluaiz/content`, `@cluaiz/preview`, `@cluaiz/file`, `@cluaiz/chat`
