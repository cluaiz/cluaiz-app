# Shared Markdown and diagrams

This folder provides shared App UI primitives. The rendering owners described
here are reused by ordinary Markdown, API documentation and graph process cards.
Markdown context references use encoded fragments to preserve paths in the
renderer. Paragraphs choose their own text direction. Reference chips isolate
file names from the surrounding text.
Tooltips convert the trigger bounds and viewport to App CSS coordinates
before positioning the portal and arrow.
`Calendar` (`@cluaiz/ui/select`, shown as `Dropdown` content) supports chat
date ranges and a single-date selection for Profile activity. Single-date
consumers supply the latest selectable day.
The microphone logic is `useVoiceInput` in `src/features/chat/hooks` (dictation, voice turns, the shortcut); the
SDK composer draws `ChatVoiceButton`. The read-aloud engine is `useEngineSpeech` in the same folder.

`Dialog.tsx` re-exports `packages/ui/src/overlay/Dialog.tsx`, which registers each open dialog's
dismissal callback. The App's Close Overlay shortcut calls the top dialog's callback through `closeTopDialog`.

`Checkbox.tsx` keeps native input semantics with an App-themed indicator.
Wrap it in a label or provide an accessible name for keyboard and screen
reader use. The visible indicator follows the theme and Reduce motion setting.

```mermaid
flowchart LR
    M[MarkdownRenderer] --> C[Ordinary code fence]
    C --> B[MarkdownCodeBlock]
    M --> F[Mermaid fence]
    F --> D[MermaidDiagram]
    A[API docs / process graph] --> M
    D --> T[Resolved theme colors]
    D --> S[Installed Mermaid with strict security]
```

- `MarkdownRenderer.tsx` owns Markdown/GFM routing, links, tables and document
  presentation. Mermaid fences use MermaidDiagram; other fenced code uses the
  existing CodeBlock. Fenced blocks own their own container rather than nesting
  another pre around their full rendering. Inline code wraps within the text
  column, including long strings without spaces.
- `MarkdownCodeBlock.tsx` is the existing ordinary code/project block extracted
  from MarkdownRenderer without changing its body or language mapping. It owns
  syntax highlighting, copy/expand and explicit workspace-open behavior.
- `MermaidDiagram.tsx` is the single Mermaid initialization/render owner. It uses
  the already installed package, strict security, unique render IDs and stale
  result guards. The browser resolves CSS variables/color-mix; a one-pixel canvas
  composites alpha against the App background and supplies hex to Mermaid's color
  parser. Probes are removed. A text that is no diagram is shown as its code block,
  and the last drawing stays while a changed text is drawn. Flowchart labels
  use wrapped SVG text (`htmlLabels: false`), so fractional browser zoom cannot
  leave a long HTML foreignObject label in a clipped single line. Node geometry
  includes all wrapped lines rather than hiding overflow or truncating text.

API adapters reuse these components; do not create another Mermaid runtime,
fence parser or theme-color conversion in a feature. Diagram source remains data,
never a command to execute. Browser acceptance checks actual SVG under light/dark
themes and the reported rpc.discover color-mix case. Rendering is distinct from
executing the API described in that diagram.

## Code editor (Monaco)

`CodeEditor` lives in `packages/ui/src/code/` and every App screen imports it from `@cluaiz/ui/code` (one
component for the App, the SDK and the showcase; `diff` with `original` shows the diff view; theme and accent
are read from the page's theme class and `--accent-color`, so no App wrapper is needed). It wraps
`@monaco-editor/react`. `packages/ui/src/code/monacoLoader.ts` passes the bundled `monaco-editor`
package to `loader.config({ monaco })` and sets `MonacoEnvironment.getWorker` to Vite `?worker` bundles
(editor, JSON, CSS, HTML, TypeScript). Without it, `@monaco-editor/react` downloads Monaco from
`cdn.jsdelivr.net`, and every editor (Model Prompts included) stayed on "Loading..." offline. The alternative,
copying Monaco's `min/vs` folder into `public/` and pointing `loader.config({ paths })` at it, was not taken: it
duplicates the package on disk and must be re-copied on each upgrade. Checked on 2026-11-30 in the dev App:
Model Prompts showed 4 editors with their texts and the page made 0 requests to jsdelivr, unpkg or cdnjs.
`vite build` with the workers was not run.
