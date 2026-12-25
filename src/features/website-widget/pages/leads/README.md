<!-- name: src/features/website-widget/pages/leads
description: The Leads page of the website widget: a table and a board whose columns come from the form, and everything about one lead. -->

# Leads

The team finds a lead here, sees what the person wanted and decides the next step. The data comes from `../../data`; nothing on this page calls
the server itself. `../LeadsPage.tsx` only passes this page on to the workspace.

| File | Job |
|---|---|
| `LeadsPage.tsx` | the page: the choice, what is open, what is selected, table or board, panel or drawer |
| `LeadsTools.tsx`, `LeadsSelection.tsx` | the row of tools, and what stands in its place while leads are selected |
| `PagedTable.tsx` | `DataTable` of the SDK on a `PagedList`, with the words for each state |
| `LeadsBoard.tsx` | `DataBoard` of the SDK, one paged list for each stage |
| `LeadDetail.tsx`, `FollowUpPicker.tsx`, `LeadNotes.tsx` | one lead: next step, answers, what happened, notes; also a form that was not sent |
| `leadCells.tsx` | the columns and cells, from the form |
| `leadsQuery.ts` | the choice as a question to the server, and what can be filtered |
| `LeadsWaiting.tsx` | the tools and rows in grey while the forms are read |
| `leadsText.ts` | stages, days and steps in words |
| `useLeads.ts`, `useLeadChanges.ts`, `exportLeads.ts` | lists, forms, numbers, kept columns; changes and undo; the CSV file |

## Decisions

| Decision | Why, and what was not taken |
|---|---|
| Columns, filters and stages come from the form | A clinic asks for a day, a shop for an order number. A list of columns here would fit one of them |
| Stage stands right after the name | It is what a person looks for in a row. Behind the answers it was out of sight for a long form |
| "All leads" has no board and no stage filter | Each form has its own stages |
| An unfinished form has its own columns and no stage | It is not a lead: nothing was sent, and what was typed is not kept |
| The bar for selected leads replaces the tools at the same height | A bar that pushes the table down puts another row under the pointer |
| "Select all that match" sends the question, not the ids | Ids of 100,000 leads would have to be read first |
| A stage change can be undone from the message | A card is dropped in the wrong column easily |
| A single change sends the version of the lead | Two people changing one lead get a message and not a lost change |
| The export reads page by page and can be stopped | A list that is on the screen is only a part of the leads |
| When the server does not say which forms there are: the form is called "Form", and Board and "Unfinished form" are not there | "Removed form" would be a guess, and both need the forms |
| Hidden columns and widths are kept on this computer for each form | They are a habit of one person; the server has no place for them |
| Panel from 1,000 px, two-line rows under 640 px (`../../shared/room.ts`), by the width of the page | The App's sidebar takes a part of the window |

## Tested

`node --test test/widget_leads.test.ts`: filters, board questions, days, steps, export. In Chrome with 100,000 sample leads on 2026-12-25: at most 45 rows in
the page while scrolling 300 frames of 100 px, none of them empty; 56 cards in a board of 11,096 leads; stage, undo, follow-up, note, several leads, export of 11,096 rows in
about a second, moving a card with the keys and by dragging. The list, the details, unsent forms and the export were used with the real server, a website and two browsers: Run 174 (2026-12-26, `cluaiz/test/cloud/runs/2026-12-26-run174-widget-together`); stages, notes and changes of many leads were not.

## When something fails

- The server refuses a change: the row is as it was, and a message says why.
- A server without `widgets.leads` in its paged form: the page says that Leads are not connected. A server that only lacks a filter or the search: the list says so and offers
  to show all without it. No steps, notes or numbers on the server: only that part says so or is left out.
- The forms or the notes of a lead cannot be read: a line says why and has Try again. Before 2026-12-25 it looked as if there were none.
- The words come from `../../shared/problemText.ts`; an address or a function name never reaches the page.
- A later page cannot be read: the rows stay, and a line under the table offers to try again.

## Pending

| What | Where |
|---|---|
| Names of team members: the server sends ids, so another member is "Somebody else", and the owner can only be you or nobody | the server's records |
| A filter by the words of an answer, and by days other than the four given | `leadsQuery.ts` |
