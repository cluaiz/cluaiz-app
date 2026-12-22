# `@cluaiz/editor`

Monaco-based code and diff editor components configured for Cluaiz themes and automatic syntax highlighting.

**Live interactive docs:** https://cluaiz.com/docs/cluaiz-app/sdk/code-editor

## What it is

`@cluaiz/editor` provides the `CodeEditor` component, theme synchronization (`useEditorTheme`), and language normalization helpers (`normalizeLanguage`) used across the Cluaiz App.

## Why use it

- **Bundled Monaco workers:** loads editor workers locally with zero CDN requests.
- **Theme synced:** matches active Cluaiz dark and light themes automatically.
- **Language auto-detection:** maps file extensions (`.ts`, `.tsx`, `.mjs`, `.rs`, `.py`, `.json`, etc.) cleanly to Monaco languages.

## Install

```bash
npm i @cluaiz/editor@alpha @cluaiz/ui@alpha
# or install everything together:
npm i @cluaiz/sdk@alpha
```

## Quick start

```tsx
import '@cluaiz/ui/styles.css';
import { CodeEditor, normalizeLanguage } from '@cluaiz/editor/code';

export function Editor({ name, value, onChange }: { name: string; value: string; onChange: (next: string) => void }) {
  const ext = name.split('.').pop() ?? 'plaintext';
  return <CodeEditor value={value} language={normalizeLanguage(ext)} fileName={name} onChange={onChange} height="100%" />;
}
```
