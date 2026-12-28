# Library and Artifacts

One page with three uses: the Library lists what the AI made and every file the user sent; Artifacts (in Projects) is the same page
without the sent files; `artifacts` of a project or of Personal is that page with only what belongs to it.

| File | What it does |
|---|---|
| `components/LibraryHub.tsx` | The Library. With an Engine that has no `artifacts.*` it shows `ChatFilesLibrary`, which reads the files from the chats |
| `components/ArtifactsPage.tsx` | The Artifacts page; `openId` is the item in the address (`workView=artifact:<id>`). `HomeArtifacts` is the page inside a project or Personal (`workArea=artifacts`, the open item in `workFolder`) |
| `homeArtifacts.ts` | The `artifacts` tile of a project and of Personal, its count, and which items belong to it |
| `components/LibraryPage.tsx` | The list: tabs, filter, search, order, grid or table |
| `components/LibraryLayout.tsx` | The frame around a list: title, search, view, order and tabs |
| `components/LibraryOpening.tsx` | The same frame with quiet places for tabs and cards, until the first list is here |
| `components/ItemView.tsx` | One item over the whole page, with its versions |
| `components/useItemActions.tsx` | The "..." menu of an item and its dialogs |
| `components/LibraryAssetParts.tsx` | Cards, table (rows straight on the page, no frame around them) and tabs; the Library of an older Engine uses them too |
| `components/AssetPreview.tsx` | The upper part of a card: the picture, the page as it stands, the first lines of a text, or the kind of the file |
| `components/FileView.tsx` | A CSV, TSV, Excel or PDF file opened, for an item and for a sent file; `fileKind` says which endings it shows |
| `components/SheetView.tsx` | One table: search, sorting, number of rows, over the DataTable of the SDK |
| `components/PdfView.tsx`, `pdfFile.ts` | The pages of a PDF, and the reader (pdf.js) with its fonts |
| `tableText.ts` | Rows from text, numbers in text, the order of rows |
| `workbook.ts` | The sheets of an `.xlsx` file |
| `cardPreview.ts` | What a card reads for that, four contents at a time |
| `previewCache.ts` | What was read for a card, for the next time it is drawn: at most 200 of them and 60 MB |
| `stillPage.ts` | Turns a page into one that cannot run, load or open anything |
| `libraryList.ts` | Items and sent files as entries, groups, filters, counts |
| `hooks/useSentFiles.ts` | Reads `sessions.files` |
| `sentFile.ts` | Content of a sent file, and taking it out of its messages |

## Decisions

| Decision | Reason | Not taken |
|---|---|---|
| Opening the page reads no chat message | With many chats the old way read every one of them | Reading the chats in the background |
| The list of sent files is asked again while `building` is true, with pauses from 0.4 to 5 seconds | The Engine makes the list in short steps and goes on only when it is asked | One long request |
| A page, a drawing or a document is shown only in the closed frame of the chat (`ChatArtifactView`, `PageFrame`) | A saved page is as foreign as one in an answer | Drawing it into the App; a picture is an `<img>`, which runs and loads nothing |
| A page on a card is a still copy: only named elements and attributes stay, read again to be sure, in a frame with an empty `sandbox` and the rule `default-src 'none'` | Three locks, each enough for scripts. Taking the elements out is needed too: a rule in a document does not stop `<link rel=prerender>` or `preconnect` | The live page of the chat, which would run every page of the list; a picture kept by the Engine, which has no method for it |
| A page that needs its scripts to show something, or has over 300,000 characters, shows its headings and texts, or its kind | Its copy would be an empty white sheet | |
| A drawing is an `<img>` | There the browser runs no script of an SVG and loads nothing it names | Putting it into the page |
| At most 16 pages are drawn at once, only near the screen, and taken off when far away; the others show their words | Each is a frame of its own | |
| Content over 1 MB (10 MB for a picture) is not read for a card | The Engine gives only the whole content | |
| The tile of a home asks the Engine for the count (`artifacts.list` with `project_id` or `personal`, `limit` 1); its page filters the list the App has already | The count needs no list. The list follows the events of the Engine, so the page is right without a second read | One more list for each home |
| A tab with nothing in it is not there, and an empty page says how something gets there | A row of zeros was the first thing to see | |
| The Library is only the Library: the code workspace opens beside the chat | The width of that pane is kept, so once it had been open anywhere every opening of the Library showed it too | The pane beside the list, which nothing in the Library opened |
| A page that opens again shows its last list at once and reads both lists anew behind it (`refreshArtifacts`, `useSentFiles`) | A loading screen on every click said nothing. A folder put into `artifacts` by hand has no event, so without the new reading it was not there until the App started again | Reading the list only once |
| A card that is still reading, one that could not be read and one whose kind has no preview look different. A request that is refused or cut is asked again after 1.5, 6 and 20 seconds; an error the Engine answers is not | All three showed the icon of the kind, and one busy moment (the desktop App has at most 32 open requests) left it there | Only the icon |
| The card of a CSV or TSV shows its first rows; the card of a PDF or an Excel file shows its kind | Both would have to be read whole for one small picture | |
| A PDF is drawn by pdf.js (`pdfjs-dist` 6.5.438, Apache-2.0) onto pictures, loaded when the first PDF opens (154 KB, and 396 KB for its worker, gzip) | The browser's own PDF view needs a frame without `sandbox`, which a foreign file must not get, and the windows of macOS and Linux draw it differently or not at all. In a picture nothing of the file runs and no link opens | `unpdf`: it has no worker, so a big file would stop the page |
| The `legacy` build of pdf.js, and its own fonts (`useSystemFonts: false`) | The windows of older macOS and Linux lack what the newer build calls; a page looks the same on each system | |
| Only the pages near the screen are pictures, and at most 16 million dots each | A page takes about 15 MB of memory, and some browsers refuse a bigger picture | |
| `.xlsx` is read by `workbook.ts`: the browser unpacks the zip (`DecompressionStream`) | The SDK writes `.xlsx` without a library too. 130 lines read what a table needs: values, days, percent, money, hidden sheets | `read-excel-file`, `exceljs`, `xlsx`: a package more for the same rows |
| The first row names the columns, unless it has only numbers | Nearly every table is written so | A switch for it |
| A quote that is never closed is left out, and the rows after it stay | One broken row must not swallow the rest | Reading on to the end of the file |
| Sorting puts empty cells last both ways; the third click gives the order of the file | | |
| On the desktop a saved item has "Show in folder" and no Download (`fileOf`, `path` of `artifacts.get`) | The file is on this computer already; a download only makes a second copy | Download everywhere. A browser, or an Engine on another computer, still gets a copy, because the file is not here. A file the user sent has neither on the desktop: the user has it, and the Engine does not know where |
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

- `test/library_list.test.ts`: groups, filters, search, paging, `building`, deleting, the words on a card, the first lines of a text, four readings at a time.
- `test/library_files.test.ts`: quotes, broken rows, letters that are not UTF-8, numbers, sorting, 100,000 rows (read in 87 ms, sorted in 266 ms, 2026-12-28), a real `.xlsx`. First
  `python test/library_files_browser.py --make <folder>`, then run it with `WORKBOOKS=<folder>`.
- `test/library_files_browser.py [folder for pictures]`: a CSV of 20,000 rows, broken and wide ones, sheets, a PDF of 12 pages, files that are broken or locked, sent files, at 390 and
  1440 px in dark and light. Needs `openpyxl` and `reportlab`. Run with Edge on Windows; not run in the windows of macOS and Linux.
- `test/work_home_tiles.test.tsx`: the tile, its count and its address.
- `test/library_page_browser.py [folder for pictures]`: the real page with made-up items and an Engine that the script answers for: the tile, its page,
  a reload, what each kind of card shows, and a hostile page and drawing that must run and load nothing, the tabs, an empty page, 200 items, and 390, 1024 and 1440 px in dark and light. Nothing outside the page is reached.
- `test/library_open_browser.py [folder for pictures]`: each frame of the first 600 ms after a click on Library from seven places and on Projects from three, with an Engine
  that takes a second to answer: never another page or the code workspace, and from the second opening on the last list in the first frame (measured 2026-12-28).
- `test/library_desktop_browser.py [folder for pictures]`: the page as in the desktop window, over `engine_native_*`, with answers recorded from a real Engine
  (`test/fixtures/artifacts_engine_answers.json`: folders without `artifact.json`, so no chat and no message); refused requests, a card that cannot be read.
- `test/artifacts_browser.py`: the real page with a real Engine, 34 checks, and 8 with an Engine that has no artifacts (2026-12-25).

## Pending

| Item | State |
|---|---|
| Content of a file the App sent | The App keeps it as a data URL inside the message, so `sessions.files` has no `ref` for it: no picture on the card, no Open and Download, and a click opens its chat |
| Pictures, tables and slides made by the AI | The page shows them when the Engine has some; the chat saves pages, drawings and documents |
| Text in a PDF | It is drawn, so it cannot be selected or searched |
| `.xls`, `.ods` | They show their kind; `workbook.ts` reads only `.xlsx` and `.xlsm` |
