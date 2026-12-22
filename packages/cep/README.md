# `@cluaiz/cep`

Typed zero-dependency JavaScript/TypeScript client for the Cluaiz Engine CEP JSON-RPC API, generated directly from the Engine's `docs/api/cep/openrpc.json`.

## Usage inside a Cluaiz Extension

```ts
import { bootstrapExtension } from '@cluaiz/extension-sdk/guest';
import { createCepClient } from '@cluaiz/cep';

const conn = await bootstrapExtension();
if (!conn) throw new Error('Run inside Cluaiz App');

const cep = createCepClient(conn.sdk);
const models = await cep.models.list();
```

## Usage over HTTP (Node / Browser / Scripts)

```ts
import { createCepClient } from '@cluaiz/cep';

const cep = createCepClient({
  baseUrl: 'http://127.0.0.1:8000',
  token: process.env.CLUAIZ_TOKEN,
});
const sessions = await cep.sessions.list();
```

## Regenerating from `openrpc.json`

```bash
node scripts/generate-cep-client.mjs
npm run build:extensions
node --test test/cep_client_drift.test.mjs
```
