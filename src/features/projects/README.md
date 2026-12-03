<!-- name: src/features/projects
description: The App's chat Projects UI: the New project modal, the project page with instructions and files, the project pane next to a chat, and the sidebar Projects rows. -->

# Chat projects (UI)

Open a project from the Chats sidebar to see its conversations. Chats and Files share Library search and sort controls. Files includes documents and images. The project menu opens instructions. New chat opens a scoped draft. The panel icon beside the chat menu toggles the project sidebar independently of the project home. The All filter previews the three most recently updated active projects. View all opens the Project filter. Project conversations reuse the sidebar row renderer, date groups, swipe drawers, context menu and selection actions. Ordinary chat history excludes conversations belonging to an existing project.

The project materials remain in this browser profile under `cluaiz_chat_projects_v1`. Each chat stores the IDs of files selected under Project files. A new project draft starts with no files selected. The send path includes project instructions as a system message and the selected references as user content. Removing a file stops it being included in subsequent requests.

## Files

| File | What it does |
|---|---|
| `CreateProjectDialog.tsx` | The New project modal; open state is the store's `isCreatingProject`; mounted by `ChatWorkspace` |
| `ProjectWorkspacePane.tsx` | Project page (`full`) and split pane (`split`) layouts |
| `ProjectParts.tsx` | Header with menu, Instructions card, delete confirm, `useProjectChats` (header count) |
| `ProjectFiles.tsx` | Files panel: maps project files to Library assets and renders the Library parts |
| `ProjectSidebarDirectory.tsx` | Sidebar Projects rows and `openProjectPage` |
| `ProjectIcons.tsx` | `ProjectIcon` (icon name or `emoji:<char>`) and the icon/emoji picker |

Shared code this folder changed so it could reuse it:

| File | Change |
|---|---|
| `src/components/layout/SwipeableChatCard.tsx` | Optional `leading` (project icon) and `trailing` (hover "+") slots |
| `src/components/ui/context-menu/ChatContextMenu.tsx` | Items without a handler are hidden; optional `noun`, `onChangeIcon`, `onDelete` |
| `src/features/library/components/LibraryAssetParts.tsx` | New: tabs, sort, view toggle, asset grid and table, filter/sort/count and download, moved out of `LibraryHub.tsx` unchanged in look; Library page and project Files both use them |

## Decisions

| Decision | Why | Alternative not taken |
|---|---|---|
| Project rows reuse the chat row and chat context menu | Owner asked that projects behave exactly like chats; one component keeps swipe, hold-delete and menu identical | A separate project row and menu |
| `pinned`, `pinnedAt`, `archived` are optional on `ChatProject` | Projects saved before this change load unchanged | A store migration |
| Project files use the Library parts | Owner asked for the Library look; moving the parts out of `LibraryHub` lets both use one copy | A project-only files card |
| "Change icon" from the sidebar opens the picker at the click point (`anchor`) | The row has no icon button to anchor to | Opening the project page first |
| Filter row, search and history notice are `shrink-0`, list is `min-h-0` | Keeps the filter chips visible in the sidebar's flex column however long the list is | Leaving sizes to flex defaults |
| Icon picker popover is portalled | `.ui-modal` hides overflow in unlayered CSS, so an in-place popover is clipped | A second modal |
| Deleting a project keeps its chats | They lose `projectId` and return to the chat list; the confirm says so | Deleting the chats too |

## Tested (2026-11-28)

- `npm run build` in `app/` (tsc + vite): passes.
- `npx tsc --noEmit -p .` at the repo root: only the 5 errors that existed before (`cork.ts`, 4 x
  `import.meta.env`).
- `node --test test/chat_deletion.test.cjs`: 19 pass.
- Headless Chrome on the Vite dev server with 11 seeded projects (one pinned, one archived, one with 3
  files) and every request outside the App's own port blocked (Engine offline, port 8000 never reached):
  filter chips visible above a long Projects list, hover "+", right-click menu, project page with
  composer, Instructions and Files, Files grid, Media tab, list view, swiping a project row, Project and
  Archive filters.

Not proven: project chats in the sidebar list with real chats, and the split pane (both need a running Engine), real
drag and drop of files, the Library page itself after the parts move (it builds and type-checks, but was
not opened), long-press on a touch screen, light themes. The owner's report that the filter chips were
hidden could not be reproduced here; the `shrink-0` fix is a guard, not a confirmed cause.

## Failure and recovery

- A file that cannot be read shows "Could not read a file: ..." above the files; nothing from that add is
  saved.
- Renaming to an empty name keeps the old name.
- A chat whose project no longer exists shows in the normal chat list.

## Pending

| Item | Why it matters | Needs |
|---|---|---|
| Move project storage to the Engine | Projects live only in this browser profile | The planned Engine step |
| Check chats, split pane and Library page in the real App | Not seen in the headless run | An isolated Engine (port 8011, own `CLUAIZ_HOME`) |
| Find why the filter chips were hidden in the owner's App | Cause not reproduced | A screenshot or window size from the owner |
| Find why the filter chips were hidden in the owner's App | Cause not reproduced | A screenshot or window size from the owner |
