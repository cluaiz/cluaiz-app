<!-- name: src/features/website-widget/pages/reports
description: Reports that the user builds from blocks: the shape of a report, what can be counted, reading, saving, export and print. -->

# Reports

A report is a list of blocks. A block is one number that the server counts, split in one way and drawn in one form. Five reports are there at the
start (Sales, Team, AI quality, Website, Forms); they are ordinary reports, so the user changes or deletes them and makes new ones. The blocks are also
the cards of the Overview (`../overview/README.md`).

| File | Job |
|---|---|
| `reportShape.ts` | the JSON shape of a report, the starting reports, the days of a span, and `readReport`, which checks a report written elsewhere |
| `measures.ts` | everything that can be counted: name, unit, splits, which filters it follows, how it is read |
| `reader.ts` | asks the server once for blocks that need the same answer, and keeps it until the reader is replaced |
| `ReportsPage.tsx`, `ReportFilters.tsx` | tabs, bar, filters, the grid of blocks |
| `BlockCard.tsx`, `blockText.ts` | one block on the page, and its words |
| `BlockEditor.tsx`, `reportIcons.ts` | adding and changing a block, with a live picture of it |
| `reportStore.ts`, `useBook.ts` | the reports of a widget on this computer |
| `reportFile.ts`, `PrintReport.tsx` | the rows for Excel, CSV and JSON; the white page for the print window |
| `reportText.ts` | periods and changes in words |

## The shape of a report

```json
{
  "name": "Monday meeting",
  "span": { "kind": "days", "days": 30 },
  "filters": { "page": "/pricing" },
  "blocks": [
    { "measure": "leads", "split": "none", "form": "number", "compare": true, "size": "small" },
    { "measure": "leads", "split": "source", "form": "bars", "size": "half", "title": "Where leads come from" }
  ]
}
```

- `span`: `{"kind":"days","days":1 to 366}`, `{"kind":"month","month":"YYYY-MM"}` or `{"kind":"dates","from":"YYYY-MM-DD","to":"YYYY-MM-DD"}`.
- `filters` (`page`, `form`) of the report hold for every block; what a block has in its own `filters` stands in place of it.
- `size`: `small`, `half`, `full`. `form`: `number` for the split `none`; `line`, `bars`, `table` for `time` and `hour`; `bars`, `table` for the others.
- Only `measure` is needed in a block. At most 40 blocks.
- `readReport(value)` gives `{ report, problems }`. Each problem names its place and what is allowed there, for example
  `blocks[2].split: won can be split by none, form, person.`, so an AI that wrote the report can correct it.

| `measure` | `split` | Read from |
|---|---|---|
| `leads` | `none`, `time`, `stage`, `form`, `source`, `page`, `person` | `widgets.report`, `widgets.lead_counts`, `widgets.analytics` |
| `won`, `win_rate` | `won`: `none`, `form`, `person`; `win_rate`: `none` | the same |
| `new_today`, `follow_ups` | `none`; `follow_ups` also `person` | `widgets.lead_counts`, this moment |
| `chats` | `none`, `time`, `hour`, `page`, `source`, `tag` | `widgets.report`, `widgets.conversation_counts`, `widgets.analytics` |
| `waiting_now`, `unread`, `open_now` | `none`; `open_now`: `holder` | `widgets.conversation_counts`, this moment |
| `answered_by`, `ai_rate`, `solved_by_ai`, `handed_over`, `first_answer` | `answered_by`: `who`; the others: `none` | `widgets.report` |
| `unanswered` | `question` | `widgets.report` (`unanswered`, and `unanswered_total` for the total) |
| `visits`, `page_views`, `chat_opened` | `none`, `time`; `visits` also `source`, `device`, `place`; the others also `page` | `widgets.analytics` |
| `visitors` | `none` | `widgets.report` |
| `time_in_sight`, `scroll`, `left_here` | `page`; `time_in_sight` also `none` | `widgets.analytics` |
| `way`, `visit_length` | `step`; `length`, `pages` | `widgets.report` or `widgets.analytics`; `widgets.analytics` |
| `form_sent`, `form_opened`, `form_left` | `form`; `form_left`: `field` | `widgets.report` |

## Decisions

| Decision | Why, and what was not taken |
|---|---|
| Blocks from a fixed list of measures, no formulas | Every number is one that the server really counts, and has one sentence that says what it is. A formula would allow numbers that mean nothing |
| A block that the server does not count stays, and says why | A block that is missing without a word looks like a fault, a 0 would be wrong |
| One question for all blocks that need the same answer | Leads, Won and Won of all leads all stand in one answer of `widgets.report`; it is asked once |
| Bars of parts of one whole are drawn against 100% | Against the largest part, 51% would fill the row and look like everything. Tags and questions are no parts of one whole, so there the largest is the full bar |
| Charts over time begin at 0 | A cut axis makes a small change look big |
| Unanswered questions: the five most frequent, with the words "not all" | A list of thousands cannot be worked through in a report |
| The reports are kept in this browser storage, for each organisation and widget, and the page says so | The server has no place for them yet |
| Print goes through the print window of the system, which also writes a PDF | A PDF writer of our own would be one more library. The page is drawn again in the light theme with all rows open |
| Everything that is dragged also has keys: the arrows, Home and End on the grip | Dragging alone leaves out keyboard and touch users |

## Tested

`node --test test/widget_dashboard.test.ts` (shape, problems, days, measures, files, kept reports), `node --test test/widget_reports.test.ts` (periods and changes).
In Chromium on 2026-12-26 with sample data: a report built from zero, three blocks, moved by pointer and by keys, there after a reload, exported as CSV,
printed to a PDF of two sheets; 1440, 1024 and 400 px in a dark, a light and a coloured theme. Against a stand-in server with the shapes of an older and
a newer server. Not yet against a real server that counts visits.

## When something fails

A block that cannot be read says so and has its own Try again; the others stay. While another period is read, the old numbers stay. A kept report that
cannot be read is left out; when nothing can be read, the starting reports come back.

## Pending

| What | Where |
|---|---|
| A report written by the AI in the side chat: the shape and `readReport` are ready, there is no way in yet | `ReportsPage.tsx`, the side chat |
| Reports for the whole team | a place on the server |
| Leads by each member: today it is you, others, nobody | `splits` of `widgets.report` |
| Numbers open the list of chats or leads by its view, not with the same days and stage | `measures.ts` (`target`), Inbox and Leads |
| `ReportParts.tsx`, `useReport.ts`, `../ReportsPage.tsx`, `../OverviewPage.tsx` are not opened by the App any more; tests read some of them | a decision to remove them |
