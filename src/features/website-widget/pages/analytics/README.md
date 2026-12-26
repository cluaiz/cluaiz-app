<!-- name: src/features/website-widget/pages/analytics
description: Visits, pages, sources and attention on the website, and the level that says how much is counted. -->

# Analytics

| File | Job |
|---|---|
| `AnalyticsPage.tsx` | who is there now, the numbers, the pages, the way of a visitor, sources, devices, places; one page with its sections |
| `LevelDialog.tsx` | how much is counted, and what it costs the server |
| `useAnalytics.ts` | reads `widgets.analytics`, and `widgets.analytics_live` every 10 seconds while the page is open |
| `analyticsText.ts` | the words of the levels, the sorted pages, the attention of a page |

## Levels

| Level | What is counted | Work for the server |
|---|---|---|
| `off` | nothing | none |
| `basic` | visits, pages, reading, sources, devices, places, as numbers of a day | counts in memory, writes now and then; no single visit is stored |
| `detailed` | also the parts of a page and the length of a visit | a small message when a visitor leaves a page; each visit is stored for a time |
| `live` | also who is there now | a question every 10 seconds while the page is open |

The level is `analytics` in the configuration of the widget (`level`, `keep_days`, `keep_visit_days`, `sample_percent`, `flush_seconds`, `ask_consent`). `saveAnalytics` in
`../../server/widgetServer.ts` changes only this part on the newest version, so edits in the Studio that are not saved yet do not reach the website with it.

## Decisions

| Decision | Why, and what was not taken |
|---|---|
| The server decides what it counts, the page draws the parts it gets | `not_kept` names what the level leaves out; the page offers the level that has it |
| The parts of a page stand in the order of attention, the longest seen first, and the text says so | The server sends no place of a part on the page, so "from top to bottom" would be a guess |
| The days begin at midnight of the server's setting `time_zone`. When none is set there or in the office hours, saving a level sends the zone of the browser; a zone that is set stays | Without one the server counts from midnight UTC, and a day in India began at 05:30 |
| Pages in the list of who is there now have their titles | An address alone means little |
| Sampled and lost numbers are said in one line at the top | A number from 10% of the visits is not the same as a count |
| Places are the time zone of the browser, and the page says "only roughly" | An address to place service would send visitors' addresses elsewhere |
| A page is drawn as a strip of its parts, no picture with heat | A picture needs a copy of the page for every screen width. The parts are names that the website already has |
| An answer is shown only when it was asked for the page in sight | Otherwise the numbers of the whole website stand for a moment under the name of one page |

## Tested

`node --test test/widget_dashboard.test.ts`. In Chromium on 2026-12-26 with sample data, and with a stand-in server that has the shapes of
`cluaiz-widget/server`: an older server ("does not count visits yet"), level changed to Live and saved, only `analytics` changed. Not yet with the real server and a real website.

## When something fails

The page says it in plain words with Try again. While another period is read, the old numbers stay. The number of people there now goes away when it cannot be read.

## Pending

| What | Where |
|---|---|
| A run with the real server and website script, and the load of each level measured | `cluaiz-widget` |
