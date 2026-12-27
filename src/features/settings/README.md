# App Settings

`ShortcutsSettings.tsx` records a shortcut on the focused binding button and
saves it through `useShortcutStore`. Browser-reserved combinations display
**Desktop App only** next to the action. Escape cancels recording. Reset
restores the action's default binding.

`SettingsOverlay.tsx` renders the settings panel. AppShell routes the user's
Close Overlay shortcut to the App's Settings close handler.
Dictate defaults to Ctrl+D. Alt+Shift+W, Alt+Shift+L, and Alt+Shift+M
open Work, Library, and the Cluaiz Store. The shortcut store keeps saved
bindings and resolves collisions when it adds these actions.
In the chat composer, Ctrl+D goes to Dictate even if an older saved
global binding also uses Ctrl+D.

## Engine contract settings

`EngineContractSettings.tsx` reads serving, operations and embedding settings
from `config.get` and sends a patch containing edited fields to `config.set`.
Serving and Operations are in Engine & Models. Embedding sources are in
Vector Generation.

`ApiSecuritySettings.tsx` manages the Engine owner's key policy and uses
`SecurityAccessLog.tsx` for request filters and client address summaries.
Changing plain storage to hash needs confirmation. The returned Engine
note shows the backup path. Key creation, reveal, rotation and revocation
share the Profile key manager.

## Storage

`ChatStorageSettings.tsx` shows the default chat store, media cache count and
size, and sync state from the Engine. With an empty configuration, the default
is This computer. The Engine owner can change the main store, assign backup
copies, assign an object store for files, sync, copy chats, and clear temporary
media. Main-store changes wait for the Engine's copy and verification task.
Bulk copies to a remote store are blocked when a local-only rule is present.

`AddStorageDatabase.tsx` collects connection fields for SQL, MongoDB,
S3-compatible storage or a plugin. The Engine tests new connection details
inside `storage.set_store` before saving. `storage.test_store` tests a saved
store by name. Saved rows show names and roles. Connection errors in the form
avoid echoing diagnostics that may contain credentials.
The same dialog contains the database choices and the selected connection form.
Back returns to the choices, and the form footer keeps Cancel and Test and save
visible while long forms scroll.

Project and chat controls reuse the storage rule editor. The project dropdown
sets the primary store with `storage.set_rule`. The chat checkbox changes the
session's `never_remote` setting. Earlier copies remain in their stores.

The Chrome smoke check used an isolated Engine on port 8011. It checked the
four database choices, a SQLite connection, one backup copy, Sync now, one
project override, and one chat's local-only preference. It also copied chats,
switched the main store to SQLite and back, and confirmed removal. To repeat the check,
use a fresh Engine data directory, add a SQLite store from Settings, then
inspect the project and session entries returned by `storage.session_config`.

| Pending | Dependency |
| --- | --- |
| Separate test button for unsaved connection details | An Engine method that accepts an unsaved store specification |
