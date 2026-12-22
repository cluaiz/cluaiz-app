# `@cluaiz/cep`

Zero-dependency typed JavaScript/TypeScript client for all 177 Cluaiz Engine CEP JSON-RPC methods.

**Live SDK docs:** https://cluaiz.com/docs/cluaiz-app/sdk

## What it is

`@cluaiz/cep` is a generated, strongly typed client covering the Cluaiz Engine CEP contract (`docs/api/cep/openrpc.json`). Use it in Node scripts, backends, web apps, or inside Cluaiz App extensions.

## Why use it

- **Zero dependencies:** tiny (~20 kB packed) and works in Node, browsers, and extension sandboxes.
- **One typed interface for every Engine feature:** models, chat, sessions, memory, automations, tools, audio, activity, and projects.
- **Two transports, same API:** pass `connection.sdk` inside an extension, or `{ baseUrl, token }` over HTTP from your backend.

## How it works

```text
createCepClient(...)
  |-- Inside Extension  -> @cluaiz/connect (permission gate) -> Cluaiz Engine
  `-- Node / Backend    -> POST /v1/cep (Bearer token)        -> Cluaiz Engine
```

## What it can and cannot do

| Can do | Cannot do |
| --- | --- |
| Call all 177 typed CEP methods with IntelliSense and error codes (`CepRpcError`) | Bypass Engine permissions or owner-only checks |
| Check whether a method is allowed for extensions via `isExtensionAllowed(method)` | Expose private Engine tokens safely inside public browser scripts (use a backend gateway for anonymous websites) |

## Install

```bash
npm i @cluaiz/cep@alpha
# or install everything together:
npm i @cluaiz/sdk@alpha
```

## Usage inside a Cluaiz extension

```ts
import { bootstrapExtension } from '@cluaiz/connect';
import { createCepClient } from '@cluaiz/cep';

const connection = await bootstrapExtension();
if (!connection) throw new Error('Run inside Cluaiz App');

const cep = createCepClient(connection.sdk);
const models = await cep.models.list();
```

## Usage over HTTP (Node or backend)

```ts
import { createCepClient } from '@cluaiz/cep';

const cep = createCepClient({
  baseUrl: 'http://127.0.0.1:8000',
  token: process.env.CLUAIZ_TOKEN,
});

const sessions = await cep.sessions.list({ kind: 'chat' });
```

## Exports

- `createCepClient(source)`
- `createHttpTransport(options)`
- `isExtensionAllowed(method)`
- `BLOCKED_EXTENSION_GROUPS` (`tokens`, `config`, `security`)
- `CEP_CONTRACT_VERSION`, `CEP_METHOD_COUNT`, `CEP_METHODS`, `CepRpcError`
