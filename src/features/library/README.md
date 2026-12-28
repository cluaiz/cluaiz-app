# Library and Artifacts

One page with three uses: the Library lists what the AI made and every file the user sent; Artifacts (in Projects) is the same page
without the sent files; `artifacts` of a project or of Personal is that page with only what belongs to it.

| File | What it does |
|---|---|
| `components/LibraryHub.tsx` | The Library. With an Engine that has no `artifacts.*` it shows `ChatFilesLibrary`, which reads the files from the chats |
| `components/ArtifactsPage.tsx` | The Artifacts page; `openId` is the item in the address (`workView=artifact:<id>`). `HomeArtifacts` is the page inside a project or Personal (`workArea=artifacts`, the open item in `workFolder`) |
| `homeArtifacts.ts` | The `artifacts` tile of a project and of Personal, its count, and which items belong to it |
| `components/LibraryPage.tsx` | The list: tabs, filter, search, order, grid or table |
| `components/LibraryLayout.tsx` | The frame around a list: title, search, view, order, and the code workspace beside it |
| `components/ItemView.tsx` | One item over the whole page, with its versions |
| `components/useItemActions.tsx` | The "..." menu of an item and its dialogs |
| `components/LibraryAssetParts.tsx` | Cards, table and tabs; the project files use them too |
| `libraryList.ts` | Items and sent files as entries, groups, filters, counts |
| `hooks/useSentFiles.ts` | Reads `sessions.files` |
| `sentFile.ts` | Content of a sent file, and taking it out of its messages |

## Decisions

| Decision | Reason | Not taken |
|---|---|---|
| Opening the page reads no chat message | With many chats the old way read every one of them | Reading the chats in the background |
| The list of sent files is asked again while `building` is true, with pauses from 0.4 to 5 seconds | The Engine makes the list in short steps and goes on only when it is asked | One long request |
| Content is shown only in the closed frame of the chat (`ChatArtifactView`, `PageFrame`) | A saved page is as foreign as one in an answer | Drawing it into the App |
| No picture of a made page on its card | It would run every page of the list | |
| The tile of a home asks the Engine for the count (`artifacts.list` with `project_id` or `personal`, `limit` 1); its page filters the list the App has already | The count needs no list. The list follows the events of the Engine, so the page is right without a second read | One more list for each home |
| A sent picture is read when its card comes near the screen | The list may have thousands | |
| 60 entries are drawn at first, more when the end comes near | The same | A page number |
| The same file sent twice is one entry with each chat in its menu | It is one file; the `ref` of its bytes says so | |
| Deleting takes out the attachment with the same `ref`, address, or name with size and type, and its picture among the parts | Two screenshots in one message are both called image.png | The name alone, which removed both |
| Sound and video are found by the content of their part, and deleting takes the part too | They have no lasting address of their own (`blob:` or none), so nothing matched: "is removed" was said and the file stayed, also for the model | |
| A file that is still in its message and cannot be told apart is an error, not "removed" | Nothing may be called gone that is still there | |
| The list follows `useListedChats`, and a picture is kept while its entry is the same | An answer that is written meanwhile changed `sessions` with each word, and every picture was read again | |
| `MenuRows` puts the first row of a menu in focus | The Dropdown does that only for `options`, so the arrow keys did nothing | |
| Move to Trash asks nothing and offers Undo; Delete forever and deleting a sent file ask first | Only the last two cannot be undone | |

Deleting a sent file reads only the chats it was sent in and writes only those messages (`sessions.put_messages` without `replace`).

## Tests

- `test/library_list.test.ts`: groups, filters, search, paging, `building`, deleting.
- `test/work_home_tiles.test.tsx`: the tile, its count and its address.
- `test/library_page_browser.py [folder for pictures]`: the real page with made-up items and an Engine that the script answers for: the tile, its page,
  a reload. Nothing outside the page is reached.
- `test/artifacts_browser.py`: the real page with a real Engine, 34 checks, and 8 with an Engine that has no artifacts (2026-12-25).

## Pending

| Item | State |
|---|---|
| Content of a file the App sent | The App keeps it as a data URL inside the message, so `sessions.files` has no `ref` for it: no picture on the card, no Open and Download, and a click opens its chat |
| Pictures, tables and slides made by the AI | The page shows them when the Engine has some; the chat saves pages, drawings and documents |
