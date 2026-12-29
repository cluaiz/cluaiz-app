# Projects

The sidebar calls this section Projects; the code and this page also say Work.

Work reads project records and groups from the connected Engine. New creates
a dedicated folder. Workspace links a selected folder, and Open in IDE uses
the same project ID. Chats lists the Engine sessions for the open project.
Starting a chat from Work opens a draft under that project until the first send.
The Engine owner can open Storage from the project header and select its
primary chat store. Choosing the default clears the project override.
The project header's Chats button opens the shared Chats sidebar with a project
filter. The same chat cards, search, filters and actions work in that scope.
Selecting a chat updates the Work URL and opens its conversation beside the
list. Back restores the project and Work navigation.
Chats in a folder-backed project show Project files beside the conversation
when there is room. Use the divider to resize or swap sides.
The `artifacts` folder looks there as on the project page; it opens in its place, and its menu leads to the Artifacts page. The files button
opens the pane on a narrow screen. Open a file to read or edit it, or drag a
file or folder into chat to add its path. The file menu also offers Add to chat.
Chat tool results refresh the mounted file list and clean file previews.
The text editor keeps unsaved edits when the file still exists after a refresh.
A Work file opens under one header: Back, the type icon from the icon manager
and the name. Text files of any type open in the IDE code editor and save by
themselves 800 ms after the last change (Ctrl+S saves at once); there is no Save
button. Markdown has Preview (eye) and Code icon toggles at the header's right, the
header's own icon buttons with no track behind them; the last icon is as far from
the right edge as the back arrow from the left (11.6 and 11.8 px, measured by
`.agent/folder-bar-browser.cjs`). The folder path starts with a back arrow: inside
a folder it goes up one folder, at a project's root it goes to the project list
(or to the folder the project sits in); the arrow is as far from the page edge as
from the first name (11.8 and 11.7 px). A folder list keeps its scroll place for
the App session (`folderScroll` in `disk/DiskFolder.tsx`, by full path): back from a
file or up from a sub folder shows the same rows (600 then 600, 820 then 820 px in
the same check). It is put back only once that folder's own list has loaded, because
right after a move the old folder's rows are still on screen. Images, video, audio
and PDF use the IDE previews in `src/components/preview/` and fill the pane edge
to edge. The video player draws its own thin seek and volume bars because the
SDK ElasticSlider is a settings control with tick dots.
The SDK Markdown renderer decides code blocks in `pre`: react-markdown 10 no
longer passes `inline`, so a one-line fence without a language used to show as
inline code. Such blocks now render as full blocks with automatic highlighting.
Browser storage holds presentation preferences such as layout and sort order.
In the folder preview, a closed folder's arrow nudges right on hover. Opening
the folder turns the arrow down to show that its contents are expanded.

`ProjectsOpening.tsx` is the frame of the list until the code of the page is loaded for the first time. After
the projects were read once, the list is drawn at once and read again behind it (`workProjectsKnown`).

Work URLs use `/work` and restore the selected view, Engine project, open
folder or file, and Agent, Chats, or Study when present. Old `/notebook`
links open the same destination under `/work`. Folder and file names are relative to the
project or Agent root. Opening a link requires access to that project on the
connected Engine. Browser Back and Forward replay Work navigation.

In card Edit and Create, the badge is a dropdown with No collection, every collection, and
New collection, which makes one and chooses it for this project. The card's Save or Create
button writes the choice to the Engine project metadata. Outside editing the badge shows the collection.
Projects have no modes. `app.modes` of a project saved earlier is neither read nor changed: saving
sends back every `app` field it does not edit (`updateWorkProject`). An address of a list by mode
(`workView=mode:<id>`) shows All projects, and one with a project in it opens that project (`readWorkRoute`).
`python test/work_sidebar_browser.py <folder>` checks this in the running App page, at 1440 and 390 pixels, with made-up projects.
The card menu offers Open chat and Open with IDE for every project with a folder. Work sidebar icons and emoji animate once when the
pointer enters their row, subject to the App's Reduce motion setting.
The project page has a Study button when its folder holds a note (`.md`, `.txt`) or a PDF; sub folders are not searched for them.
Study shows folders, notes, PDFs, and images. New note writes a Markdown file to
the current folder. Notes open in Markdown preview and can be edited and saved
through the existing file API. All files returns to the full folder browser.
Project chats can open an existing chat or start a new
one alongside the IDE for the same project. Opening a regular chat hides the
IDE.

With an Engine that keeps artifacts, Artifacts is a page of its own under Views (`workView=artifacts`, one item
`workView=artifact:<id>`), and pinned items stand below it. The page is
`features/library/components/ArtifactsPage.tsx`. With an older Engine the sidebar has no Artifacts line.

The line Tasks (`workView=tasks`, `tasks:list`, `tasks:calendar`; in a project `workArea=tasks`) opens `features/tasks`. Its number is what
waits for the person or is overdue.

An empty project card shows Add a description beneath the name. Clicking it
opens the card editor and focuses the description. Read or edit saved
descriptions on the card or in the Details pane
with the item selection cleared. The project description accepts up to 180
characters. Existing longer descriptions stay intact until the user saves
an edit.

The **Agent** button at the top right of the project cover opens a separate view. It uses
the connected Engine's file API to find an existing `.agents` directory within
the project's disk folder, with `.agent` as a compatibility fallback. It reuses
the Work file browser and editor. Folderless projects, missing agent folders,
and filesystem errors are shown in the view.

Folder tiles use the solid flap shape adapted from React Bits Folder. Hover
or keyboard focus reveals up to three recently modified files in the immediate
folder. Opening the folder shows its own files and nested folders in the same
grid. File cards show the image or first PDF page when available. Text,
Markdown, and code use file-type icons. The PDF thumbnail clips the inline
viewer's scrollbars, while an opened document uses the full viewer.

The View menu switches between Extra large, Medium, and List. With details
enabled, click selects an item. Clicking outside the items and Details clears
the selection and restores the folder overview. Clicking the selected item again, double-click,
or Enter opens it. On desktop, the panel stays at the top of the scrolling
file area. Its top edge meets the bottom of the full-width project cover.
The badge follows the project name and uses the same Engine group name and
icon as the project card. Projects without a group show the Project badge.
Details has its own
scroll area with a hidden scrollbar, and its file tree uses the IDE type icons.
With Details open, the project frame clips overflow and the file scrollbar
uses the height left under the cover and heading.
The cover, title, and search controls stay above the scrolling
items. Scrolling outside an open dropdown dismisses it.
The selected layout, Details toggle, sort order, and kind and size filters
are saved locally per Work folder browser and restored after a reload.
Linked projects use the same preferences throughout their disk folder tree.
The panel and its toggle are hidden on tablets, phones, and
narrow desktop panes. The panel
shows metadata, file previews, and expandable folder contents. With details
disabled, click opens the item directly. A disk creation date is shown when
the Engine supplies one. The animated folder sheets use the file preview
renderer for the latest files.

Without a selection, Details shows the current folder, its description and
contents. Totals include descendants when a recursive listing is available.
Work labels truncated or skipped results as partial. Extra large uses the
previous Medium grid dimensions, and Medium uses smaller thumbnails.

Disk listings request the folder as their listing root. Work then resolves
direct child names against that folder for previews and file actions. A
folder preview shows up to three recent files with a preview or type icon.
The count of listed files and folders appears under the artwork as text.
Without files, one sheet shows the count. Sheets omit filenames and frames.
Grid items show a preview and a name with a small type icon. Hover highlights
the entire tile. List rows show name, modification date,
type, and available file size. Item actions open from the context menu.
Work uses the IDE's Material file and folder icons while a preview loads
or when it cannot render. Disk thumbnails request file contents only once
their preview area is in view. PDF thumbnails require an inline PDF viewer
in the browser. The View button uses the icon for the selected layout.

- `components/BookWorkspace.tsx` renders the cover and opens Agent.
- `homeTiles.ts`: a project with a folder on disk and Personal both start with fixed tiles side by side: `artifacts`
  (what the AI made here, `workArea=artifacts`, only with an Engine that keeps it), `.agents` (opens the Agent page) and
  `sources` (opens `features/sources`, address `workArea=sources`). `artifacts` is the folder the Engine writes, so the
  list on disk does not show it a second time. `artifacts` and `sources` are never shown inside `.agents`. A tile says what it holds when it is pointed at (`inside`), read anew each time.
- Back is the SDK's `BackButton` (`@cluaiz/ui/button`), the one Back of the whole App: the arrow only, no box
  behind it, no tooltip, brighter on hover with the arrow fading in place (it never moves). Its hit area overhangs
  4px on every side, so a bar's padding sets the space around the arrow. The file bars (`FilePreview`,
  `disk/DiskFileView`) are 40px high with 12px padding: the arrow has 12px on every side, to the file's icon too
  (8px gap + `mr-1`). The file header shows the file's own type icon.
- Tiles sit in fixed-width cells (10rem large, 7.5rem medium), so a hover is only as wide as the tile.
- `disk/DiskFolder.tsx` takes what a page needs to show folders of its own kind: `look` (an entry's icon, colour, label
  and menu), `pathOf` (a folder that shows another folder's files), `openFile` (another view of a file), `revision` (read
  again) and creators with `items` (the + asks which one). A fixed entry with `path` lives outside the root; an entry of
  the root with the same name stays visible beside it.
- `agents/AgentsPage.tsx` is the Agent page of a project and of Personal (`PersonalPage`: its fixed tiles first; the projects and
  chat data in the same workspace folder are not listed). Its header
  has the guide (ⓘ) and the settings (⚙: the project record and the `agent_files.json` choices as fields; Personal
  also has the global `CLUAIZ.md`). A linked project's agent files are read from the folder it links.
- `agents/AgentsFolder.tsx` shows that home's `.agents/` in the same folder grid. `AGENTS.md`, `rules`, `skills`,
  `memory` and `automations` are fixed: always shown first, each folder in its own colour with a white icon in its
  centre (`FolderArtwork` takes `icon`, `iconColor` and `color` for any folder), with no rename or delete, and the root
  has no search, view, filter or +. Inside a part the + offers only what fits it (New rule, New skill, New fact), and
  each new file starts from a template. `automations` opens the Automation section on that home. `project.json` is
  not listed; it is shown in the settings. The header shows the real `.agents` path: a project's own folder in the Cluaiz workspace (for a linked project not
  the linked folder), which is where the Engine keeps `project.json`. The tiles follow the project page's view and
  size choice. Personal keeps its folder and file in the address (`workView=personal`, `workArea=agent`, `sources` or `artifacts`).
- `description.ts` defines the character limits for project and page descriptions.

| Pending | Dependency |
| --- | --- |
| Rich Markdown editing and DOCX preview for disk files | Work editor and preview integration |
| Tasks work surface | Task records |
| Editing and publishing artifacts | Not designed |
