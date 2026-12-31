# Cluaiz Store

One page for everything a person can add to Cluaiz: models on this computer and from a provider, plugins, skills, connectors
and apps. It replaced the page Models & Tools and the old App Store page. The rail's shop button opens it; the address is `/app-store`.

## Parts

| File | What it does |
| --- | --- |
| `storePlace.ts` | The address: reading, writing, old addresses, what the rail button opens |
| `storeTypes.ts` | `StoreItem`: the one shape every card, row, section and search result is drawn from |
| `sources/` | Where items come from: apps, models, packages, providers, samples. `sources/index.ts` joins them |
| `storeSections.ts` | Tabs, filters, orders, texts, front page rows, the cards of the grid and purposes, all as data |
| `storeSearch.ts` | Search, order, filters with counts, related items |
| `storeActions.ts` | The one main button of an item and what it runs |
| `useStoreData.ts` | Everything the page reads, once: public lists, installed models and tools, the running download and install |
| `appPictures.ts`, `storeContext.ts` | Pictures of the bundled apps with their texts; what the pages share |
| `StorePreview.tsx` | A package's pictures and video: the row on its page, the large view, the picture on a card |
| `StorePage.tsx` | Header, tabs, notices, and which page is shown |
| `StoreHome.tsx`, `StoreCategory.tsx`, `StoreInstalled.tsx`, `StoreDetail.tsx`, `StoreAppPage.tsx` | The pages |
| `StoreSlides.tsx`, `StoreItemCard.tsx`, `StoreFilters.tsx`, `StoreIcon.tsx`, `store.css` | Cards in three sizes, filters, icon tile, layout |

```mermaid
flowchart LR
  D["useStoreData: public lists, Engine, downloads"] --> S["sources: StoreItem[]"]
  S --> P["pages, from storeSections"]
  P --> C["cards"]
  C --> A["storeActions"]
  A --> W["existing work: useModelTasks, useToolTasks, chatWithModel"]
```

## Address

`/app-store?store=Models&place=cloud&view=installed&q=…&purpose=…` and one open item: `family`, `model`, `package`, `provider`
or `app`. No `store` is Discover. `/models-and-tools`, `/toolkit` and `?store=Cloud` land on their new place (`storeUrlFromOld`).
Code opens the Store only with `openStore({ … })`.

## Add something

- **A new kind or place items come from:** a file in `sources/` with `read(data)`, added to `STORE_SOURCES`, and a category in
  `storeSections.ts`. The page does not change.
- **A row on the front page, a card of the grid, a purpose, a filter:** one entry in `storeSections.ts`.
- **An app that comes with Cluaiz:** its entry in `src/extensions/bundled.ts`, its text in `sources/apps.ts`, pictures as
  `pictures/<app id>-<n>.webp`. A workspace that is a part of Cluaiz (Project, Library) has `builtIn: true` there and is not listed.

## Decisions

- **Cloud is a place inside Models, not a tab.** A person looks for a model first and then for where it runs. A Cloud tab of its
  own was built and taken away.
- **Every category has the same bar** (Discover or Installed, search, order, filters) from one component. Separate pages per
  kind were the state before; each had other filters and other words.
- **Up to eight items** are shown as large cards with an example question and what they reach, with filters as chips. More items
  get small cards and a filter panel at the side. Below 32rem of page width both are a sheet. A filter with one value is not shown.
- **The main button is on the card** and calls the same functions as the item's page. No download, install or size choice is
  written again here. A family's button downloads its best fitting model that can chat, and the card names it.
- **The front page starts with a grid of cards** (`FEATURED`): models, skills, connectors, side by side in one row. An entry with the look `large`, for an app with pictures, takes most of the first row. Each card slides through up to four items of
  its kind (`picksOf`). An app shows each of its pictures. One wide slider in place of the grid, and one sliding card among still ones, were
  built and taken away: less was seen at a time.
- **What a card shows is recommended to this person.** A model by its `hardwareRecommendation` score (it fits, can chat, is not installed); a tool by
  the installed tools that share a purpose with it, then `PICKS`, then one with a picture of its own, then the most used, and the card says why. Only what is on this computer
  decides; no use is recorded for it. What a person has comes only when there is nothing new, except an app, which opens.
- **A card moves every 8 seconds** and waits under the pointer, with the keyboard on it, and in a hidden window. Cards start one after the other,
  so two never move at once. One Pause stops all; the system's setting for less motion does too. The row has snap points, so a finger moves it.
- **Each card is filled on its own** (`keptPicks`), because the lists arrive one after the other. An empty one holds its place while its list loads;
  a filled one keeps its order until there is more to show or an item is gone.
- **A package can bring pictures and one YouTube video** (`preview` in its `package.json`; the rules for authors are in cluaiz-tools,
  `docs/package-spec.md`). The App reads them from the public registry itself (`readPreview` in `api/catalogue/tools.ts`), not through the Engine, and
  checks them again: a package can live in a repository nobody checks. What breaks a rule is left out, the rest is shown.
- **Preview pictures come from the package author's host.** That host sees the internet address of whoever opens the page or the front page, as with
  any picture on the web. It is not told which page asked (`no-referrer`), an address with a `?` part is refused, and a picture under 64 pixels counts
  as none. Copies on a server of Cluaiz were not made: there is no service for it.
- **YouTube is asked for nothing before a person presses play,** so the video's tile is drawn here and has no picture from YouTube. The player is
  `youtube-nocookie.com` with the id only, in a sandbox without pop-ups, and is taken away when another picture is shown. It is told the App's
  address, because it plays nothing without one. The Tauri window has no content security policy (`csp: null`), so no rule was needed; with one, it
  would be `img-src https:` and `frame-src https://www.youtube-nocookie.com`.
- **The video stands first,** then the pictures in the author's order, each shown whole. On a card a picture is cut to fit and never sets the height.
- **Skills, plugins and connectors have the same band** below: a picture with what the kind is for, and four cards.
- **An Engine that does not answer is said once, at the top.** Installed then says that it is not known, never that nothing is installed.
  Its Retry reads the models, the tools and the providers again (`retryEngine` in `useStoreData.ts`); with the models alone the
  other lists stayed unknown.
- **A failed download or install is said once, by `StorePage`,** on every page of the Store, until Dismiss or the next start. It stays at the top
  edge while the page scrolls (`.store-failed`), because the pressed button can be far down. Before, each page had to draw it, and most did not.
- **A family's button never offers a model that is installed.** When the others are installed, too large or cannot be named, it is Manage.
- **A package whose details did not load is under no Internet filter.** "No internet asked for" is said only when its manifest was read.
- **A number of installed items** appears when all of them are read. Before that the tab has none: a first number that changes is a wrong number.
- **Colours** of a kind are mixed from the theme's own surfaces (`--tone` in `store.css`), so every theme keeps its look. The page
  answers to its own width with container queries, because it also stands beside a chat.
- **Samples** (`sources/samples.ts`) exist in development builds only, are named "Sample", and have no button, maker or numbers.

## Tests

```
node --test test/store.test.mjs test/store_tasks.test.mjs test/model_family_keyboard.test.cjs
python test/store_browser.py <folder for pictures>
python test/store_preview_browser.py <folder for pictures>
```

The first (19, 9 and 2 tests) bundle the real modules: the Store as a development build and as a release, and the page with its download and install
hooks against a made-up Engine that refuses, fails or answers late. The second opens the running dev App
(`PAGE`, default port 1420) with made-up models and a made-up Engine: 17 groups of checks, about three minutes on a laptop. It starts no
Engine and downloads nothing. Last run on 2026-12-30: all passed. The third checks previews with pictures it draws and a made-up YouTube: the row, the
large view by keyboard and finger, the video, dead and refused addresses, offline, phone, the front page, less motion. Last run on 2026-12-30: all
passed. What `readPreview` accepts is in `test/tool_packages.test.cjs`.

## When something fails

| What | What the person sees | Way back |
| --- | --- | --- |
| A public list cannot be read | A line that names the list; the last saved list is used when there is one | Try again |
| The Engine does not answer | A line at the top; looking around works, installing does not | Retry Engine connection |
| A preview picture cannot be loaded | It is left out; a card shows the picture of its kind | Tried again when the computer is online again |
| A download or an install fails | The reason at the top. A package that is installed while a tool it needs is not is shown as installed | Dismiss, or start again |
| The Engine refuses a pause or a cancel | The reason at the top; the download or install runs on, and nothing is deleted | Press it again |
| A download stops | "Resume 42%" on the card, and the download at the top of Discover and Installed | Resume, or hold to delete |
| An address names an unknown item | "This item is not in the Store" | Go to the front page |

## Pending

| What | Why |
| --- | --- |
| Card, filter panel, filter chips, icon tile and the head of an item page as SDK parts | They use SDK parts and theme tokens, but stand here because the App reads the built SDK |
| A real download and a real install through a card | Checked with a made-up Engine only |
| The real YouTube player in the installed App | Checked with a made-up player in the browser only |
| A check of the page with a screen reader | Names and roles are tested, a reader was not run |
