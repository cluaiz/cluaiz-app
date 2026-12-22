# `@cluaiz/preview`

Standalone file preview components for Cluaiz: image (wheel zoom & pan), audio, video, PDF, markdown, binary card, loading skeleton, and `FilePreview` / `FilePreviewDispatcher` (with optional read-only code fallback).

```tsx
import { FilePreview } from '@cluaiz/preview';

<FilePreview
  filePath="/path/to/photo.png"
  fileName="photo.png"
  content={dataUrlOrText}
  allowCodeFallback
/>
```

Host-specific file resolution (`resolveSync`, `resolve`), Markdown rendering, external link handling, and Ask-AI selection actions are injected via props so the package stays free of Tauri or App store dependencies.
