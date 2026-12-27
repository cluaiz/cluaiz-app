# Developer

What a person needs to build with Cluaiz, behind one button of the rail: **APIs**, the Engine's API explorer
(`src/features/api`), and **SDK**, the components, App APIs, create steps and package import (`AppStudio.tsx` in
`src/features/extensions`). The two pages are used as they are; this folder only puts them in one place.

| File | What it does |
|---|---|
| `developerPlace.ts` | the two sides, their addresses, and where each was left (`cluaiz-developer-place` in the browser's storage) |
| `openDeveloper.ts` | opens a side, or the one that was open last |
| `DeveloperSidebar.tsx` | the tabs APIs, SDK under the title "Developer" and the list of the open side, docked and as a flyout |

## Decisions

| Decision | Why | Not taken |
|---|---|---|
| Each side keeps its address (`/apis`, `/app-studio`) | links in the docs and saved links go on working, Back and Forward need nothing new | one `/developer` address with a redirect for every old one |
| The router notes the place before it writes another address | every way out of the page goes through it | each page saving its own place |
| The SDK list keeps its search and open groups in a store | its component is gone while the APIs are open | both lists mounted, one hidden |
| `app` is removed from an address only outside the SDK and the Store | it names an App API here and an app there | a new name, which would break saved links |

## Tests

`node --test test/developer.test.cjs` runs the real router and `openDeveloper` on an address bar of its own: seven old
addresses, the switch with a place on each side, and the order and the lit button of the rail.

## Pending

| What | Why |
|---|---|
| A wide list for the SDK categories | the row of chips scrolls sideways at the usual sidebar width, as before |
