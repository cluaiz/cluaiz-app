<!-- name: src/features/projects
description: The icon of a project, and the picker that changes it. -->

# Project icon (`src/features/projects/`)

| File | What it does |
|---|---|
| `ProjectIcons.tsx` | `ProjectIcon` draws a saved icon: the name of an icon, or `emoji:<character>`. The picker for icons and emojis comes from the shared UI |

Used by the sidebar, the menu of a chat row and the project pages. The project pages themselves are in
[`../notebook/`](../notebook/README.md), and the records of projects belong to the Engine
([`src/api/engine/projects/`](../../api/engine/projects/README.md)).
