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

## Tasks

The page is `TasksSettings.tsx` in `src/features/tasks/`: reminders (kept by the Engine), sound, quiet hours and the calendar.

## Engine contract settings

`EngineContractSettings.tsx` reads serving, operations and embedding settings
from `config.get` and sends a patch containing edited fields to `config.set`.
Serving and Operations are in Engine & Models. Embedding sources are in
Vector Generation.

## Security

`SecuritySettings.tsx` has the login switch, then `ProfileKeys` (the key manager, from `src/features/profile/`; the
Profile page only links here) and `ApiSecuritySettings.tsx`, the owner's rules for all keys, with `SecurityAccessLog.tsx`
for request filters and client address summaries. Each rule has one line that says what it does. Saving a rule
reads the key list again, so a new limit shows at once. Changing plain storage to hash needs a confirmation;
the Engine's note shows the path of its backup. How keys and the login work is in
`src/api/engine/permission/README.md`.

## Storage

`ChatStorageSettings.tsx` has three tabs. Everything is for the Engine owner only.

**Local storage.** `StorageUsage.tsx` shows what `storage.usage` counted: a hero total, disk summary tiles, a segmented
storage bar (each counted kind beside Other files and Free) with a matching legend, and each counted kind sorted by size.
Every kind carries an icon and a distinct theme-token colour plus CSS pattern so segments stay distinguishable across
all 8 themes, including black-and-white themes. Hovering a bar segment or legend item highlights its counterpart. A kind
opens to its largest things (`storage.usage` with `kind`). The page warns when less than 5 % of the disk is free. While
the Engine still counts, the page asks again every 2 s. An Engine without the call still names the sizes of its models
and temporary media, so those are shown as rows and the remaining uncounted kinds are collapsed into one short line
(`Not counted yet on this Engine: ...`); the App does not estimate, because only the Engine sees its files. Delete is
there for models and unfinished downloads, which have a call to delete them; the other kinds are deleted on their own
pages.

`DeleteChoice` sets how things are deleted: to the system's bin (the default) or permanently, shown as two radio cards
with clear icons and badges. The Engine keeps the choice (`config.set`, section `delete`), so every window and the CLI
follow the same one. There is no "ask every time", because every delete is asked: the window of `DeleteThing.tsx` says
in its title, text, colour, icon and button whether the thing goes to the bin or is deleted permanently. Without a
question for the bin, people would get used to a delete that just happens, and would not notice that the setting had
changed. "Permanently" is asked also for a thing that never goes to a bin (an unfinished download), when the choice
cannot be read, and when the Engine answers `no_bin`: then nothing was deleted yet, for example on a server. The message
after a delete says where the thing went as the Engine answers it. With an older Engine the two cards are there but
closed, with "Delete permanently" chosen, because that is what it does.

**External storage** holds the S3-compatible stores and where files are saved, with an `EmptyState` card and short
guidance tiles before any bucket is connected. **Database** holds the stores for chats (main store, backup copies, sync
and copying in a responsive two-column grid on wide screens). Main-store changes wait for the Engine's copy and
verification task. Bulk copies to a remote store are blocked when a local-only rule is present.

`python test/storage_browser.py [folder for pictures] [case]` checks all of this in the running dev App with a made-up
Engine (13 functional and viewport cases plus all 8 themes at 1440 px, including 390 px dark and 1024 px light).

`AddStorageDatabase.tsx` collects connection fields for SQL, MongoDB or a
plugin on the Database tab, and for S3-compatible storage on the External
storage tab, where its form opens at once. The Engine tests new connection details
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
| Try the used space and the delete choice on a real Engine | An Engine with `storage.usage` and the `delete` section |
| The same delete choice on the pages of chats, artifacts, files, automations, projects and tools | The `mode` field in their delete calls |
| Separate test button for unsaved connection details | An Engine method that accepts an unsaved store specification |
