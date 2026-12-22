# `@cluaiz/sdk`

Install all 11 Cluaiz UI, preview, editor, chat, connect, and Engine CEP packages in one command.

**Live interactive docs:** https://cluaiz.com/docs/cluaiz-app/sdk

## What it is

`@cluaiz/sdk` is the meta package that installs the full Cluaiz App SDK together: the UI design system, icons, animated emoji, pickers, Monaco code editor, Markdown/Mermaid content renderers, unified file preview, virtual file tree helpers, chat UI, host bridge, and typed Engine CEP client.

## Why use it

- **One install, one version:** run `npm i @cluaiz/sdk@alpha` instead of tracking 11 separate package versions.
- **Same UI as the Cluaiz App:** extensions automatically follow the user's dark/light theme, accent color, font, spacing, and density settings through shared CSS tokens.
- **Typed access to Cluaiz Engine:** call all 177 Engine CEP methods with full TypeScript types via `@cluaiz/cep`.
- **Safe by default:** extensions talk to the host App through `@cluaiz/connect` and never see raw Engine owner tokens.

## How it works

```text
Your App or Extension
  |-- @cluaiz/ui + split UI packages  (theme-matched components)
  |-- @cluaiz/connect                 (host bridge and live theme sync)
  `-- @cluaiz/cep                     (177 typed Engine CEP methods)
        -> Cluaiz App Host            (permission gate)
        -> Cluaiz Engine              (models, voice, vision, tools)
```

## What it can and cannot do

| Can do | Cannot do |
| --- | --- |
| Build full UIs matching Cluaiz themes and controls | Run Python, Go, or Rust code directly (call Engine HTTP JSON-RPC from those languages) |
| Connect guest views to the App with live theme sync | Access raw Engine owner tokens, `tokens.*`, `config.*`, or `security.*` from extensions |
| Call scoped Engine methods (chat, models, sessions, automations, tools) | Replace the Cluaiz Engine server itself (models run in the Engine) |

## Install

```bash
npm i @cluaiz/sdk@alpha react react-dom
```

Prefer only what you need? Install individual packages directly:

```bash
npm i @cluaiz/ui@alpha @cluaiz/connect@alpha @cluaiz/cep@alpha react react-dom
```

## Quick start

```tsx
import '@cluaiz/ui/styles.css';
import { bootstrapExtension, bindExtensionTheme } from '@cluaiz/connect';
import { createCepClient } from '@cluaiz/cep';
import { Button } from '@cluaiz/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui/display';

export async function connect() {
  const connection = await bootstrapExtension();
  if (!connection) return null;

  const stopTheme = bindExtensionTheme(connection.sdk.theme, document.documentElement);
  const cep = createCepClient(connection.sdk);
  const models = await cep.models.list();

  return { models, close: () => { stopTheme(); connection.close(); } };
}

export function Panel() {
  return (
    <Card>
      <CardHeader><CardTitle>My Extension</CardTitle></CardHeader>
      <CardContent><Button>Run</Button></CardContent>
    </Card>
  );
}
```

## Included packages

| Package | Docs | Purpose |
| --- | --- | --- |
| `@cluaiz/ui` | [UI Docs](https://cluaiz.com/docs/cluaiz-app/sdk/foundations-colors) | Design tokens, themes, layout, buttons, inputs, overlays, navigation, skeletons |
| `@cluaiz/icon` | [Icon Docs](https://cluaiz.com/docs/cluaiz-app/sdk/icon) | Static Lucide icons and animated icons |
| `@cluaiz/emoji` | [Emoji Docs](https://cluaiz.com/docs/cluaiz-app/sdk/lottie-emoji) | Animated Lottie emoji and emoji picker |
| `@cluaiz/picker` | [Picker Docs](https://cluaiz.com/docs/cluaiz-app/sdk/color-picker) | Icon and color pickers |
| `@cluaiz/editor` | [Editor Docs](https://cluaiz.com/docs/cluaiz-app/sdk/code-editor) | Monaco-based code and diff editor |
| `@cluaiz/content` | [Content Docs](https://cluaiz.com/docs/cluaiz-app/sdk/code-block) | Markdown, syntax-highlighted code blocks, Mermaid diagrams, hover cards, context chips |
| `@cluaiz/preview` | [Preview Docs](https://cluaiz.com/docs/cluaiz-app/sdk/file-preview) | Unified preview for images, video, audio, PDF, markdown, code, and binary files |
| `@cluaiz/file` | [SDK Docs](https://cluaiz.com/docs/cluaiz-app/sdk) | Virtual file tree helpers |
| `@cluaiz/chat` | [Chat Docs](https://cluaiz.com/docs/cluaiz-app/sdk/chat-window) | Chat window, messages, composer, and voice UI |
| `@cluaiz/connect` | [SDK Docs](https://cluaiz.com/docs/cluaiz-app/sdk) | Host bridge, MessagePort transport, and live theme binding |
| `@cluaiz/cep` | [SDK Docs](https://cluaiz.com/docs/cluaiz-app/sdk) | Typed zero-dependency client for all 177 Engine CEP methods |
