# `@cluaiz/preview`

Unified file preview components for images, video, audio, PDF, markdown, syntax-highlighted code, and binary files.

**Live interactive docs:** https://cluaiz.com/docs/cluaiz-app/sdk/file-preview

## What it is

`@cluaiz/preview` automatically picks the right viewer from a filename and wraps it in one shared 40px header shell (`PreviewShell` + `PreviewHeader`) with fullscreen expansion, optional popup modal, optional download, and custom header action slots.

## Why use it

- **One component for every file type:** pass `fileName` and `content` to `<FilePreview />` instead of wiring 7 separate viewer libraries.
- **Clean, distraction-free image viewer:** centered layout; the wheel (with or without Ctrl, and a trackpad pinch) zooms from 10% to 2000% at the pointer while the pointer is over the picture, without scrolling the page; a drag moves the picture; a double-click resets it; compact bottom-right zoom controls.
- **Consistent 40px toolbar:** every viewer shares static 28px controls, safe fullscreen anchored below `--overlay-top`, and Escape-to-exit.
- **Language-aware code fallback:** automatically detects languages from file extensions using Monaco highlighting.

## How it works

```text
<FilePreview fileName content />
  -> fileKinds.ts (extension detection)
  -> ImagePreview | VideoPreview | AudioPreview | PdfPreview
     MarkdownPreview | BinaryFileCard | CodeEditor fallback
```

## What it can and cannot do

| Can do | Cannot do |
| --- | --- |
| Preview images, video, audio, PDF, markdown, code, and binary cards | Edit binary archives or execute `.exe` files |
| Accept a custom `resolver` for local disk or signed URLs | Read arbitrary local disk paths without a host-provided `resolver` |

## Install

```bash
npm i @cluaiz/preview@alpha @cluaiz/ui@alpha react react-dom
# or install everything together:
npm i @cluaiz/sdk@alpha react react-dom
```

## Quick start

```tsx
import '@cluaiz/ui/styles.css';
import { FilePreview } from '@cluaiz/preview';

export function Viewer({ name, content }: { name: string; content: string }) {
  return (
    <div style={{ height: 420 }}>
      <FilePreview
        filePath={name}
        fileName={name}
        content={content}
        showHeader
        showFullscreen
        allowCodeFallback
      />
    </div>
  );
}
```
