# How the Cluaiz App is built

For everyone who changes the App: what each layer does, where a new thing goes, what is shared, and what is not done.
Each folder has a README with its own files, decisions and tests. Read it before you change that folder.

## The parts

```mermaid
flowchart TD
    Shell["App shell<br/>src/components/layout"] --> Feature["Features<br/>src/features"]
    Feature --> UI["Shared UI<br/>packages/ui, src/components/ui"]
    Feature --> Store["State<br/>src/store"]
    Feature --> Api["Typed Engine calls<br/>src/api"]
    Store --> Api
    Api --> Engine["Cluaiz Engine<br/>HTTP, /v1/cep, native pipe"]
    Api --> Native["Native core<br/>app/src-tauri"]
    Core["Runtime bridge<br/>src/core"] --> Native
    Native -->|starts and finds| Engine
```

The App runs no model and keeps no copy of what the Engine owns. Chats, projects, artifacts, automations, tools,
permissions and settings of the Engine are read from it and changed through it. The same screens work in the desktop
window and in a browser, and with an Engine on another computer.

| Layer | Path | What belongs here | What does not |
|---|---|---|---|
| Native core (Rust, Tauri v2) | `app/src-tauri/` | The window, tray, starting and finding the Engine, the native pipe, file and capture access | Rules of the Engine, layout of the App |
| Runtime bridge | `src/core/` | Calls into the native core, routes, theme, screen class, Engine connection | Screens, feature decisions |
| Engine calls | `src/api/` | One typed adapter for each group of Engine methods, errors, streaming | React, stores |
| State | `src/store/` | Zustand stores: chats, layout, theme, connection, library, work | Components, a second copy of Engine data |
| Shared UI | `packages/ui/` (`@cluaiz/ui`) | Buttons, menus, dialogs, inputs, chat parts, editor, tables. Driven by props only | Stores, Engine calls |
| UI of the App | `src/components/` | The shell, and shared parts that need the App's stores | Screens of one feature |
| Features | `src/features/` | One folder for each area, with its screens and hooks | Private files of another feature |
| Extensions | `src/extensions/`, `packages/extension-sdk/` | The contract with apps that open inside Cluaiz | Direct access to stores |

## The areas

| Area | Folder | README |
|---|---|---|
| Chat, with tools, attachments and agents | `src/features/chat/` | [chat](src/features/chat/README.md) |
| Voice call | `src/features/chat/call/` | [call](src/features/chat/call/README.md) |
| Projects and the agent files | `src/features/notebook/` | [notebook](src/features/notebook/README.md) |
| Websites and APIs of a project | `src/features/sources/` | [sources](src/features/sources/README.md) |
| Tasks | `src/features/tasks/` | [tasks](src/features/tasks/README.md) |
| Code: files, editor, terminal | `src/features/workspace/` | [workspace](src/features/workspace/README.md) |
| Agents and automations | `src/features/automation/` | [automation](src/features/automation/README.md) |
| Library and artifacts | `src/features/library/` | [library](src/features/library/README.md) |
| Store | `src/features/store/` | [store](src/features/store/README.md) |
| API explorer | `src/features/api/` | [api](src/features/api/README.md) |
| Settings | `src/features/settings/` | [settings](src/features/settings/README.md) |
| Apps that open inside Cluaiz | `src/features/extensions/` | [extensions](src/features/extensions/README.md) |

## Decisions

| Decision | Why | Alternative not taken |
|---|---|---|
| The Engine owns the data and its rules; the App shows the answer | Two owners of one rule disagree sooner or later, for example on when a repeating task falls | The same rule written again in TypeScript |
| One adapter for the Engine (`src/api/`) for the desktop pipe, HTTP and CEP | A screen does not know how the Engine is reached | `fetch` in the screens |
| One shared UI package, used by the App and by apps of other developers | A menu or a dialog is corrected once | A copy in each feature |
| Colours, sizes and spaces are CSS variables of the theme | Eight themes, night light and own colours work everywhere | Fixed colours in a component |
| A feature reaches another one through a store or its `index.ts` | The inside of a feature can change alone | Imports of private files |

## Add something new

1. **Look first.** Search `packages/ui/src/` and `src/components/ui/` for the part you need, and the README of the area.
2. **The Engine call.** Add it to the adapter of its group in `src/api/engine/`, with its types. The method list is made from
   the Engine's own description: `scripts/generate-cep-client.mjs`.
3. **State.** Only what the App itself must remember goes into a store. An answer of the Engine is read again when an event
   says that it changed.
4. **The screen.** One folder in `src/features/`, with a README.
5. **The way to it.** A route in `src/core/router.ts` and a place in `src/components/layout/`.
6. **Tests.** A unit test in `test/`, and a browser test when the change is something a person sees or clicks.

## What not to do

- Do not build a second dropdown, dialog, tooltip or editor. Extend the one in `@cluaiz/ui`.
- Do not put a small choice into a full dialog. Use `Dropdown` or a popover that is anchored to its button.
- Do not show an action as done before the Engine has answered.
- Do not write a path, a port or a colour into a component.
- Do not hide an error. Say what failed and what the person can do next.
- Do not add a button for something that does not work with the connected Engine.

## Tested

`test/README.md` lists each test and its command. `npm run build:web` checks all types and builds the App.

## Sources

[Tauri v2](https://v2.tauri.app/), [React](https://react.dev/), [Zustand](https://zustand.docs.pmnd.rs/) and the
[API of the Engine](https://github.com/cluaiz/cluaiz/tree/main/docs/api).
