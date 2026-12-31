# Cluaiz SDK — Package Imports (12-Package Layout)

Final focused package list: only reusable packages that extensions and apps genuinely need.

## Packages built in this workspace (`packages/`)

| Package | Exports / Role | Implementation |
|---|---|---|
| `@cluaiz/ui` | Base: `theme`, `utils`, `hooks`, `motion`, `effects`, `button`, `input`, `choice`, `select`, `form`, `display`, `table`, `feedback`, `overlay`, `menu`, `layout`, `navigation` (`@cluaiz/ui/styles.css`, `@cluaiz/ui/theme/tokens.css`) | `packages/ui` |
| `@cluaiz/icon` | `@cluaiz/icon`, `@cluaiz/icon/lucide` (`ToolIcon`, `LogoMark`, `Lucide`, named animated icons) | `packages/icon` (wraps `@cluaiz/ui/icon`) |
| `@cluaiz/emoji` | `EmojiPicker`, `AnimatedEmoji`, `LottieEmoji`, `EmojiMeta` | `packages/emoji` (wraps `@cluaiz/ui/emoji`) |
| `@cluaiz/picker` | `@cluaiz/picker`, `@cluaiz/picker/icon`, `@cluaiz/picker/color` | `packages/picker` (wraps `@cluaiz/ui/picker`) |
| `@cluaiz/editor` | `@cluaiz/editor`, `@cluaiz/editor/code` (`CodeEditor`, `useEditorTheme`, `normalizeLanguage`) | `packages/editor` (wraps `@cluaiz/ui/code`) |
| `@cluaiz/content` | `@cluaiz/content`, `./markdown`, `./code-block`, `./mermaid`, `./hover-card`, `./context-chip` | `packages/content` (wraps `@cluaiz/ui/markdown`, `display`, `overlay`) |
| `@cluaiz/preview` | `FilePreview`, `FilePreviewDispatcher`, `ImagePreview`, `AudioPreview`, `VideoPreview`, `PdfPreview`, `MarkdownPreview`, `BinaryFileCard`, `EditorLoadingSkeleton`, file-kind matchers (`isImageFile`, `isPdfFile`, etc.) | `packages/preview` |
| `@cluaiz/page-builder` | `PageBuilder`, `PageBody`, `PageNav`, `PageAssetsProvider`, `buildStarterPages`, functions on the tree of blocks | `packages/page-builder` |
| `@cluaiz/file` | `flattenVisibleTree`, `visibleWindow`, `TREE_ROW_HEIGHT`, `TREE_OVERSCAN` | `packages/file` (wraps `@cluaiz/ui/file`) |
| `@cluaiz/chat` | `ChatWindow`, `ChatWindowHeader`, `ChatWindowComposer`, `ChatAudioDeck`, `useChatSession`, `useAppChat`, `useSavedChat`, `useDictation` | `packages/chat` (wraps `@cluaiz/ui/chat`) |
| `@cluaiz/connect` | `bootstrapExtension`, `connectExtension`, `messagePortTransport`, `bindExtensionTheme`, `cluaiz`, `ExtensionError`, `ExtensionCepError`, `ExtensionBusyError` | `packages/connect` (wraps `@cluaiz/extension-sdk/guest`) |
| `@cluaiz/cep` | `createCepClient`, `isExtensionAllowed`, `CepRpcError` (206 Engine v0.4.0 CEP methods, 32 groups, including 16 `automations.*` methods to list, inspect, and run App automations) | `packages/cep` |

Host tooling stays in `@cluaiz/extension-sdk` and `@cluaiz/extension-devkit`.

## Intentionally parked (no separate package)

- **Automation canvas (`@cluaiz/flow` / `@cluaiz/automation`):** extensions run inside Cluaiz App where the Automation studio already lives. Extensions list and run existing automations via `@cluaiz/cep` (`cep.automations.list()`, `cep.automations.get()`, `cep.automations.run()`, `cep.automations.runs()`, `cep.automations.run_get()`).
- **`@cluaiz/media`:** standalone package unnecessary; audio/video/image players ship in `@cluaiz/preview`.
- **`@cluaiz/data`:** no separate package. Tables and boards are in `@cluaiz/ui/table` (`DataTable`, `DataBoard`, `TableSelectionBar`, `useVirtualRows`).

## Quick examples

```tsx
// UI base + styles
import '@cluaiz/ui/styles.css';
import { Button } from '@cluaiz/ui/button';
import { Dropdown } from '@cluaiz/ui/select';
import { DataTable } from '@cluaiz/ui/table';

// Icons, emoji, pickers, editor, content, preview, file, chat
import { Star, Lucide } from '@cluaiz/icon';
import { LottieEmoji, EmojiPicker } from '@cluaiz/emoji';
import { ColorField, IconPicker, EmojiPickerButton } from '@cluaiz/picker';
import { CodeEditor } from '@cluaiz/editor/code';
import { CodeBlock } from '@cluaiz/content/code-block';
import { FilePreview } from '@cluaiz/preview';
import { ChatWindow, useAppChat } from '@cluaiz/chat';

// App connection + Engine CEP (including existing automations)
import { bootstrapExtension, bindExtensionTheme } from '@cluaiz/connect';
import { createCepClient } from '@cluaiz/cep';

const conn = await bootstrapExtension();
if (conn) {
  const cep = createCepClient(conn.sdk);
  const automations = await cep.automations.list();
  await cep.automations.run({ name: automations[0].name });
}
```
