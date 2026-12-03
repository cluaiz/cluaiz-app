# Work projects

Work reads project records and groups from the connected Engine. New creates
a dedicated folder. Workspace links a selected folder, and Open in IDE uses
the same project ID. Chats lists the Engine sessions for the open project.
Browser storage holds presentation preferences such as layout and sort order.

Open Details and clear the item selection to read or edit the project
description. The inline editor grows with the text and accepts up to 180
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
The badge follows the project name. Details has its own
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
- `components/ProjectAgentPage.tsx` loads the agent directory and renders its files.
- `description.ts` defines the character limits for project and page descriptions.

| Pending | Dependency |
| --- | --- |
| Rich Markdown editing and DOCX preview for disk files | Work editor and preview integration |
