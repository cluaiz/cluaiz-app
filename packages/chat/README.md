# `@cluaiz/chat`

Ready-to-use AI chat window, message bubbles, composer, private mode banner, audio deck, and session hooks for Cluaiz apps and extensions.

**Live interactive docs:** https://cluaiz.com/docs/cluaiz-app/sdk/chat-window

## What it is

`@cluaiz/chat` packages the same chat UI primitives powering the Cluaiz desktop App: streaming message rendering, composer bar, attachment staging, model selector, private mode (`Personalized` / `Unpersonalized`), search, and approval cards.

## Why use it

- **Drop-in AI chat UI:** avoid rebuilding scrolling, streaming, composer resizing, and context menus from scratch.
- **Pluggable backend:** supply your own responder function via `useChatSession` or connect to the Cluaiz Engine using `@cluaiz/cep`.
- **Theme native:** inherits all active Cluaiz surface, text, border, and accent tokens automatically.

## What it can and cannot do

| Can do | Cannot do |
| --- | --- |
| Render complete streaming chat UIs with tools, reasoning, attachments, and private mode | Run an LLM directly in the browser (pair with `@cluaiz/cep` or your own API) |

## Install

```bash
npm i @cluaiz/chat@alpha @cluaiz/ui@alpha
# or install everything together:
npm i @cluaiz/sdk@alpha
```

## Quick start

```tsx
import '@cluaiz/ui/styles.css';
import { ChatWindow, useChatSession } from '@cluaiz/chat';

export function MyChat() {
  const session = useChatSession({
    respond: async ({ text }) => `You said: ${text}`,
  });

  return <ChatWindow {...session} />;
}
```
