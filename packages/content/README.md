# `@cluaiz/content`

Read-only content renderers for Markdown, syntax-highlighted code blocks, Mermaid diagrams, hover cards, and context chips.

**Live interactive docs:** https://cluaiz.com/docs/cluaiz-app/sdk/code-block

## What it is

`@cluaiz/content` packages the rich display building blocks used inside Cluaiz chats, docs, and file views so AI responses render cleanly with consistent styling.

## Why use it

- **Complete AI output rendering:** Markdown tables, headings, links, Mermaid flowcharts, and copyable code blocks in one package.
- **Shared theme tokens:** code blocks and diagrams adapt to the active Cluaiz theme automatically.

## Install

```bash
npm i @cluaiz/content@alpha @cluaiz/ui@alpha
# or install everything together:
npm i @cluaiz/sdk@alpha
```

## Quick start

```tsx
import '@cluaiz/ui/styles.css';
import { MarkdownRenderer } from '@cluaiz/content/markdown';
import { CodeBlock } from '@cluaiz/content/code-block';
import { MermaidDiagram } from '@cluaiz/content/mermaid';
import { ContextChip } from '@cluaiz/content/context-chip';
import { RichHoverCard } from '@cluaiz/content/hover-card';
```
