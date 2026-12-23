# Sources: websites and APIs (`src/features/sources/`)

What a project (or Personal) keeps from outside: websites and external APIs, each with a note, used by its chats.

## Files

| File | What it does |
|---|---|
| `record.ts` | the record of a source (`source.json`, format `cluaiz.source/1`), its check when read, names and folder names |
| `pageText.ts` | the front matter of a page copy, and its text to show |
| `disk.ts` | lists, reads, writes and removes sources with `fs.*` |
| `kinds.ts` | what is wrong with a new source of each kind, the record it makes, and how its key is taken back |
| `NewWebsite.tsx`, `PagePicker.tsx`, `useFindPages.ts` | the page that adds a website: its address, then the pages found to pick from, with search and options in place |
| `NewApi.tsx`, `SignIn.tsx`, `apiKey.ts` | the page that connects an API, its sign-in, and its key saved in the Engine as a connection of the project |
| `WebsitePage.tsx`, `FindMore.tsx`, `PageView.tsx`, `CopyText.tsx` | one website and its pages; more pages of it; one copied page to read, and its text |
| `ApiPage.tsx`, `EndpointTest.tsx` | one API, its endpoints, and a test of one endpoint under its row |
| `EditSource.tsx` | changing a name or a note where it stands |
| `AddParts.tsx` | the first look of an add page: what happens in three steps, and the sources that are here already |
| `engine.ts` | every call to the web or to an API, and what a failed one means in words |
| `SourceParts.tsx` | what all these pages share: the column, the header, the list, the menu, the progress line |
| `useDraft.ts` | keeps what was typed on an add page until the App closes |
| `crawl.ts` | finds a website's pages (`web.crawl`) and reads one page again (`web.read` with `refresh`) |
| `refresh.ts` | reads all pages one after another, writes their copies, and keeps the progress while the page is closed |
| `openSite.ts` | opens an address in the App's browser |
| `add.ts` | adds a source or changes its name and note |
| `addSourceMenu.ts` | "Add source" for a + |
| `place.ts` | which page an address in `sources` shows, its path, and where a delete leads |
| `look.ts` | each kind's folder icon and colour, and the `sources` tile |
| `SourcesPage.tsx` | `sources` in the Work file browser: `websites`, `apis`, and which page of a source is open |

## On disk

```text
<the home's own folder>/sources/
  websites/<name>/source.json      the record: address, what to look for, pages with notes
  websites/<name>/pages/<page>.md  a copy; `url`, `title` and `copied` in its front matter
  apis/<name>/source.json          the record: address, sign-in, methods, endpoints
```

A linked project uses its folder in the Engine's workspace (`projects.list` `folder`), so nothing is written into the
user's own folder.

## Decisions

| Decision | Why | Alternative not taken |
|---|---|---|
| Adding is a page with an address of its own (`+new`, `+find` in the trail; a folder name never starts with +) | Back, the path and a reload work as on every page, and the list of pages gets the whole height | a dialog: closed by one wrong click while a website is read |
| `websites` or `apis` with nothing in it opens its add page, and Back from there is `sources` | there is only one thing to do in an empty folder; the empty folder as a step would lead straight back | an empty screen with a hint |
| What is typed on an add page stays until it is added or the App closes; a key does not | leaving to look something up loses nothing, and a secret stays nowhere but in the Engine | asking "leave this page?" |
| A call the Engine does not know says "This needs a newer Engine" | adding a source is built in (`web.*`), so nothing is ever to be installed for it | the `web-search` and `http-request` tools: a user without them, or with older ones, could not add anything |
| Which pages and how many stand under the address; a change looks again when a list is shown | they decide the list, so they are seen before it | inside the options, with a button |
| Pages found are ticked, except one with a password field or one the website keeps out of search engines | the Engine reads both from the page itself (`sign_in`, `noindex`), in any language | a list of words such as "login" |
| A + with one possible action does it at once; `sources` itself has no + and no filter | it holds two fixed folders, and a menu with one row is one click more | the same menu everywhere |
| Lists show a title without the website's own name; the record keeps the full title | "Returns" is read faster than "Returns, My Shop" repeated on each row | changing the saved title |
| `sources/` stands beside `.agents` | `.agents` holds what an agent follows (rules, skills, memory, automations); a source is knowledge, like a document | a skill folder: the Engine heads a matching skill with "Follow them:", and text of a website must not stand there |
| Nothing of `sources` shows in a project whose own folder is named `.agents` or lies inside one at any depth, nor inside any `.agents` folder (`notebook/agentsFolder.ts`) | that folder holds agent files only; the names in its path decide, not the project's title | the tiles in every project |
| A record with a wrong address or a copy's name that leads out of `pages/` is listed as broken (`parseSource`) | the file can be edited by hand; checked once where it is read, no page can fail on it and no copy is written or deleted elsewhere | a check in each place that uses it |
| The tile says "Websites, APIs" under its name when the project has a folder named `sources` of its own | both tiles have the same name then, and the user's folder is not to be renamed | the line on every tile: one more thing to read where nothing is unclear |
| "Find more pages" starts one step further in links and in pages than the last search | the same search finds the same pages | the last choices again |
| One folder per kind, one folder per source | each opens and shows as what it is, and no list file can disagree with the disk | one flat folder: a website and an API look the same |
| The App writes records and copies only | the Engine reads them and says what they are to a chat, in one place | a text for chats made here on every change |
| A change reads the record again and changes run one by one | a refresh takes minutes; a note saved meanwhile must stay | writing the copy the screen holds |
| A delete waits for the change that runs now and ends the refresh of that website; a page copy is written inside a change | a copy written after the delete would bring the folder back | stopping the refresh first: the page being read can take minutes |
| A key goes only to the Engine (`web.connect`), and the record holds its reference | the Engine adds the key itself; no chat, file or screen gets it back | a key in `source.json` |
| Personal keeps APIs without a key only | the Engine keeps connections per project | a key saved for some project the user did not pick |
| Every `web.*` call names the project's own folder (`path`) | the Engine checks that project and uses its keys, whichever project is open | opening the project in the Engine for each call: a chat running meanwhile would work in the wrong folder |
| A test uses `web.request` and the Engine's one-use question | an unsaved automation run is refused after the yes (`automation/host/src/approval.rs` checks a saved automation) | `automations.run` |
| A test asks for the most the Engine gives (64 KB) and says why an answer is not shown; leaving it answers an open question with no | the Engine leaves out a cut body, and a question nobody sees would wait there | "No content", which reads as an empty answer |
| Removing an API takes its key back first | a key without its API would stay in the Engine unseen | removing the folder only |
| A key is named after its API's folder (`source-<name>`), and an API whose record cannot be read is deleted with it | the record that names the key is what is broken; no key of an automation has that name by chance | leaving the key, or taking one that may be of something else |
| A page the website moved is read whole on each refresh, and one the Engine refuses ends only itself | what the Engine gives to ask "has it changed?" belongs to the address it ended on, and it is refused with the one asked | asking with the new address: the page's own address could lead elsewhere later, unseen |
| Pages added while a refresh is stopping are copied right after the page being read, as they are after a stop | they were asked for after it; of the pages it left out, only those without a copy are read. A page removed and added again meanwhile is read whole, once more if it was read before: its copy went with it | waiting for the next Refresh: a page just added would stay "Not copied" |
| A failed page keeps its old copy with the reason; HTTP 429 and 503 stop the refresh | chats keep something to read, and the website asked to wait | emptying the page |
| A copy is shown without HTML, a picture as its description, diagrams as text, and links lead to the website (`CopyText.tsx`) | it is a website's text; opening it must not call the website, and `/admin` in it is not a page of the App | taking `!` out of the text: Markdown has more ways to write a picture |
| A name is used once in a home, across websites and APIs | a chat asks for a source by its name | a name per kind: a chat could get the wrong one |

## Tests

`test/project_sources.test.ts`, `test/project_websites.test.ts`, `test/project_source_pages.test.tsx`, `test/source_page_copy.test.tsx` and `test/project_connections.test.ts` (command in `test/README.md`) against an Engine in memory (`test/helpers/fakeSourcesEngine.ts`).

## Pending

| Item | Why open |
|---|---|
| Scheduled refresh | an automation can do it with a step that reads a page; no template yet |
