<!-- name: src/features/website-widget/pages/reports
description: Reports and Overview of the website widget, and the setup part of Installation. -->

# Reports, Overview and setup

| File | Job |
|---|---|
| `ReportsPage.tsx` | the numbers of the last 7, 30 or 90 days, from `source.report` |
| `ReportParts.tsx`, `useReport.ts` | the row of numbers, a titled part, the grey shape; reading a report. The Overview uses them too |
| `reportText.ts` | periods, changes, steps and shares in words |
| `../overview/OverviewPage.tsx`, `../overview/overviewText.ts` | what needs a person now: who waits, whose follow-up is due, today's numbers |
| `../setup/WidgetSetup.tsx` | under the snippet on Installation: on or paused, look, knowledge, project, team |

## Decisions

| Decision | Why, and what was not taken |
|---|---|
| Every part is drawn only when the server sends it | The server of `cluaiz-widget` counts numbers, days, hours, team and pages, not form steps, places or open questions. An empty part would read as "none" |
| A change is shown only when the time before had something | "Up 100%" from nothing says nothing |
| Where leads come from: places when they are known, else pages | It is the same question; the title says which one it is |
| The Overview asks three questions on its own (chats that wait, follow-ups, report of today) | One of them can fail and the others still help. All three failing is one empty page |
| The Overview has no setup | Setup is done once, the Overview is opened daily. It stands on Installation, because Settings is not designed yet |
| "Your follow-ups" are those of the signed-in member; without one, everybody's | A list of somebody else's work is not a list of tasks |
| Rows (5) and periods (7, 30, 90) are props with defaults | The host can change them |
| Bars are `BarList` and `BarChart` of `@cluaiz/ui/display` | Drawn here they would be a second look |

## Tested

`node --test test/widget_reports.test.ts` (periods, changes, steps, the queries of the Overview, the sample report). In Chromium on 2026-12-25 at 1440, 1024 and
390 px, dark and light: sample data, a source with only the parts the real server sends, and no connection. Reports and Overview were used with the real server, a website and two browsers: Run 174 (2026-12-26, `cluaiz/test/cloud/runs/2026-12-26-run174-widget-together`).

## When something fails

The page says in plain words that the reports could not be read, with Try again and Open Installation. While another period is read, the old numbers stay.

## Pending

| What | Where |
|---|---|
| A filter by page and by form: the server has `page_url` and `form_id`, the approved pictures have no place for it | `ReportsPage.tsx` |
| Form steps, places and unanswered questions | the server; the parts are ready |
| `../ReportsPage.tsx` and `../OverviewPage.tsx` are the former pages. `test/website_widget_board.test.ts` reads the first; nothing uses the second | a decision to remove them |
