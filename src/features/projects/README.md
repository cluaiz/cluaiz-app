<!-- name: src/features/projects
description: The App's chat Projects UI: the New project modal, the project page with instructions and files, the project pane next to a chat, and the sidebar Projects rows. -->

# Chat projects (UI)

> **Hidden (2026-11-28):** `PROJECTS_ENABLED = false` in `src/store/chat/useChatProjectsStore.ts` hides
> Projects everywhere (sidebar section and filter, project page and pane, chat header chip, Move to
> project) and stops project instructions and files from being sent. Saved project data is kept. Set it
> to `true` to bring the feature back.

A project groups chats that share instructions and files. This folder is the UI only. The data lives in
`src/store/chat/useChatProjectsStore.ts` (browser storage key `cluaiz_chat_projects_v1`), and
`buildProjectContextParts` in that store adds the instructions and files to every request of a project
chat (`src/features/chat/hooks/useChatSend.ts`). A later step moves storage to the Engine; the UI reads
and writes only through the store.

## What the user sees

- **Sidebar**: the chat list is unchanged: every chat, project chats included, in the usual date groups
  with the usual swipe and menu. The filter chips are All, Project, (Pinned), Old, Archive; Project shows
  only chats that belong to a project. Under All, Project and Archive a "Projects" heading lists one row
  per project, using the same row as a chat: icon, name, description (or chat count), pin mark. Click
  opens the project page; "+" on hover opens the page with the composer focused for a new chat; swipe
  right to pin, swipe left to archive or hold-delete; right-click (or long-press) opens the shared chat
  context menu with Pin, Rename, Change icon, Archive, Delete. Pinned projects come first. Archived
  projects show only under Archive.
- **New project**: a small modal with the icon/emoji picker and name in one row, an optional "What are
  you working on?" box, Cancel / Create project.
- **Project page**: header (icon, name, description and counts, all click to edit; a "..." menu with
  Rename, Change icon, Edit description, Delete; close). Below it: the composer for a new chat, a compact
  Instructions card (one line, Edit opens a textarea, Ctrl+Enter saves), then the Files panel. The
  project's chats are not repeated here; they are in the sidebar chat list. Files uses the Library page
  parts: All / Media / Files tabs with counts,
  search, sort, grid or list, preview in the shared preview modal, download, delete; plus "Add files" and
  drag and drop anywhere on the panel.
- **Project pane** (next to an open project chat): the header, the Instructions card and the Files panel.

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
| Project chats stay in the normal sidebar chat list; the page has no chat list | Owner: the sidebar chat list is the standard (round 3); a second list on the page, or chats nested under the row, was rejected | Chats tab on the page; tree under each project row |
| "Project" filter chip shows project chats plus the project rows | Restores the chip the App had before this work, now over the normal chat rows | Removing the chip (round 2, rejected) |
| `pinned`, `pinnedAt`, `archived` are optional on `ChatProject` | Projects saved before this change load unchanged | A store migration |
| Project files use the Library parts | Owner asked for the Library look; moving the parts out of `LibraryHub` lets both use one copy | A project-only files card |
| "+" on a project row opens the page and focuses the composer | The page composer already starts a chat in the active project (`useChatSend` reads `activeProjectId`) | A second way to create a chat |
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
| Redesign before turning Projects back on | The owner hid the feature after three rounds | Owner's design decision |
| Find why the filter chips were hidden in the owner's App | Cause not reproduced | A screenshot or window size from the owner |
