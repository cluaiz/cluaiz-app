# Cluaiz SDK — Complete Target Imports (`@cluaiz/app`, `@cluaiz/ui`, `@cluaiz/cep`)

> **Rule:** The entire platform is the **Cluaiz SDK**. There is **no** separate catch-all SDK import package. Every import belongs cleanly to **`@cluaiz/app`**, **`@cluaiz/ui`**, or **`@cluaiz/cep`**.

---

## 1. `@cluaiz/app` — App Host, Sidebar, File Picker, Theme & Storage

```ts
import {
  app,
  bindTheme,
  AppError,
  PermissionDeniedError,
} from '@cluaiz/app';
```

### App Host APIs (Target Contract)
- **Connection & Host:** `app.connect()`, `app.close()`, `app.host` (`kind`, `appVersion`, `grantedCapabilities`)
- **Theme:** `app.theme.current()`, `app.theme.subscribe(listener)`, `bindTheme(el)`
- **Storage:** `app.storage.get(key)`, `app.storage.set(key, value)`, `app.storage.remove(key)`
- **File Picker (safe user-driven, no silent disk write):** `app.filePicker.open({ multiple, accept, readAs })`, `app.filePicker.saveAs({ suggestedName, content, mimeType })`
- **Sidebar & Workspace Slots:** register sidebar items/panels, open/switch extension view, `showChat(handle)`
- **Notifications & Shortcuts:** `app.notifications.show(...)`, `app.shortcuts.register(...)`
- **Preview (dev only):** `import { ExtensionPreview } from '@cluaiz/app/preview'`

---

## 2. `@cluaiz/ui` — Complete UI Components & App Elements

```tsx
import '@cluaiz/ui/styles.css';
import { ... } from '@cluaiz/ui';
```

- **Layout & Sidebar:** `AppShell`, `ResizableSidebar`, `SidebarContent`, `ResizableDivider`, `TitleBar`, `Tabs`, `Card` (`CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`)
- **Inputs & Controls:** `Input`, `InlinePromptInput`, `VoiceInputControl`, `ToggleSwitch`, `ElasticSlider`, `Checkbox`, `Button`
- **Dropdowns & Pickers:** `Dropdown` (selects, filters, action menus, multi-level menus and any panel content), `DropdownItem`, `Calendar`, `EmojiPicker`
- **Modals & Overlays:** `Dialog` (one component for every modal; a confirm is `tone="danger"`), `PortConfirmModal`, `LabelModal`
- **Rich Content & Media:** `CodeEditor` (also `@cluaiz/ui/code`; `diff` prop for the diff view), `MarkdownRenderer`, `PersistentAudioPlayer`, `BinaryFileCard`
- **Feedback & Status:** `toast` and `ToastContainer` (one toast system: every type, swipe, positions), `Badge`, `Tag`, `ContextChip`, `DateDivider`, `Tooltip`, `TypingDots`
- **Context Menus & FX:** `MessageContextMenu`, `GlobalChatContextMenu`, `BorderGlow`, `ClickSpark`, `RichHoverCard`, `Backlight`
- **Icons & Tokens:** `Icons` (Animated Icons), `themeTokens`

---

## 3. `@cluaiz/cep` — Engine Protocol (TS/JS, Python, Rust, Go)

```ts
import { cep, CepError, CepBusyError } from '@cluaiz/cep';
```

- **Core Call:** `cep.call(method, params)` (JSON-RPC 2.0 over `POST /v1/cep`)
- **System (`/health`):** `system.info`, `system.live`, `system.ps`, `system.plan`, `system.exec`, `system.audit`, `system.update_check`
- **Config:** `config.get`, `config.set` (`gguf`, `onnx`, `optimization`, `context`, `storage`, `kv`)
- **Permissions:** `tokens.list`, `tokens.create`, `tokens.revoke`, `approvals.list`, `approvals.approve`, `approvals.reject`
- **Chat & Context (`/v1/chat/completions`):** `chat.cancel`, `chat.skip_reasoning`, `chat.telemetry`, `chat.tools`, `chat.set_tools`, `context.*`, `sessions.*`
- **KV Cache:** `kv.status`, `kv.delete`, `kv.clear`
- **Models (`/v1/models`, `/api/tags`):** `models.list`, `models.load`, `models.remove`, `models.inspect`, `models.download`, `models.embedding_room`
- **Storage:** `storage.status`, `storage.clean`
- **FS & Workspace:** `fs.read`, `fs.*`, `workspace.get`, `workspace.set`, `workspace.index`, `workspace.item`, `workspace.memory`, `workspace.remember`, `workspace.forget`
- **Audio (`/v1/audio/speech`, `/v1/audio/transcriptions`):** `audio.voices`, `audio.languages`
- **Memory:** `/v1/embeddings`, `/v1/ingest`
- **Notes:** `notes.list`, `notes.create`, `notes.confirm`, `notes.pin`, `notes.invalidate`, `notes.move`
- **Tools & MCP:** `tools.list`, `tools.install`, `tools.uninstall`, `tools.get_settings`, `tools.set_settings`, `tools.cache`, `tools.clear_cache`, `tools.files`, `tools.read_file`, `tools.write_file`, `tools.open_file`, `tools.call`, `tools.discover`
- **Automation:** `flows.list`, `flows.get`, `flows.validate`, `flows.save`, `flows.remove`, `flows.enable`, `flows.disable`, `flows.run`, `flows.rerun_from`, `flows.runs`, `flows.run_get`, `flows.schema`
- **Prompts:** `prompts.list`, `prompts.get`, `prompts.set`, `prompts.reset`, `prompts.history`
- **Tasks:** `tasks.list`
