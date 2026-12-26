<!-- name: src/features/website-widget/pages/leads
description: The Leads page of the website widget: a table and a board whose columns come from the form, and everything about one lead. -->

# Leads

The team finds a lead here, sees what the person wanted and decides the next step. The data comes from `../../data`; nothing on this page calls
the server itself. `../LeadsPage.tsx` only passes this page on to the workspace.

| File | Job |
|---|---|
| `LeadsPage.tsx` | the page: the choice, what is open, what is selected, table or board, panel or drawer |
| `LeadsViews.tsx`, `leadIcons.ts` | ready and saved views, the filters in use as tags, the filter sheet of a phone; the icon of each view and filter |
| `LeadsTools.tsx`, `LeadsSelection.tsx` | the row of tools, and what stands in its place while leads are selected |
| `PagedTable.tsx` | `DataTable` of the SDK on a `PagedList`, with the words for each state |
| `LeadsBoard.tsx` | `DataBoard` of the SDK, one paged list for each stage |
| `LeadDetail.tsx`, `FollowUpPicker.tsx`, `LeadNotes.tsx` | one lead: next step and answers, notes, what happened; also a form that was not sent |
| `LeadContact.tsx`, `LeadChat.tsx` | call, WhatsApp, email and copy; the chat of the lead, to read |
| `leadCells.tsx` | the columns and cells, from the form |
| `leadsQuery.ts` | the choice as a question to the server, and what can be filtered |
| `LeadsWaiting.tsx` | the tools and rows in grey while the forms are read |
| `leadsText.ts` | stages, days and steps in words |
| `useLeads.ts`, `useLeadChanges.ts`, `exportLeads.ts` | lists, forms, numbers, kept columns, saved views; changes and undo; the rows and columns of an export |

## Decisions

| Decision | Why, and what was not taken |
|---|---|
| Columns, filters and stages come from the form | A clinic asks for a day, a shop for an order number. A list of columns here would fit one of them |
| Stage stands right after the name | It is what a person looks for in a row. Behind the answers it was out of sight for a long form |
| "Came in" stands right after the name when leads are filtered by time | At the end of a long form it was out of sight, and the filter looked wrong |
| An export names a lead without a name as the list does; times are those of the user (`YYYY-MM-DD HH:MM` in CSV, a real date in Excel) | An empty name looked like a lost value, and UTC times were 5:30 hours off in India. JSON keeps UTC, because programs read it |
| "All leads" has no board and no stage filter | Each form has its own stages |
| An unfinished form has its own columns and no stage | It is not a lead: nothing was sent, and what was typed is not kept |
| The bar for selected leads replaces the tools at the same height | A bar that pushes the table down puts another row under the pointer |
| "Select all that match" sends the question, not the ids | Ids of 100,000 leads would have to be read first |
| A stage change can be undone from the message | A card is dropped in the wrong column easily |
| A single change sends the version of the lead | Two people changing one lead get a message and not a lost change |
| Old leads are found by time: a period, a month or own dates become a `created_at` range in the question | The server gives pages behind a cursor and has no "row 40,000", so a page number would have to read everything before it |
| "Last rows" turns the order round | The same reason; the newest question is answered at once at both ends |
| The line under the table says which rows are seen, of how many, and from which day | In a long list a scroll bar does not tell where one is |
| Under 640 px the filters open as a sheet | A menu that opens beside a menu has no room there |
| Saved views are kept on this computer | The server has no place for them; the page says so on the button |
| The export asks for format, rows and columns, then for the place. It reads page by page and can be stopped | A list that is on the screen is only a part of the leads |
| "Saved" is said only when the system wrote the file; a download is called "given to your downloads" | A page is not told how a download ended |
| Contact stays on top of a lead; details, chat, notes and history are tabs | In one long column the chat and the notes were far below the answers |
| The chat of a lead is only read here, and "Open in Inbox" leads to the answer | One place writes to the visitor |
| WhatsApp needs a number with its country code | A guessed code opens the chat of somebody else |
| When the server does not say which forms there are: the form is called "Form", and Board and "Unfinished form" are not there | "Removed form" would be a guess, and both need the forms |
| Hidden columns and widths are kept on this computer for each form | They are a habit of one person; the server has no place for them |
| Panel from 1,000 px, two-line rows under 640 px (`../../shared/room.ts`), by the width of the page | The App's sidebar takes a part of the window |

## Tested

`node --test test/widget_leads.test.ts`: filters, board questions, days, steps, months, turned order, export, WhatsApp numbers. `node --test test/table_file.test.ts`: the three file formats. In Chrome with 100,000 sample leads on 2026-12-25: at most 45 rows in
the page while scrolling 300 frames of 100 px, none of them empty; 56 cards in a board of 11,096 leads; stage, undo, follow-up, note, several leads, export of 11,096 rows in
about a second, moving a card with the keys and by dragging. The list, the details, unsent forms and the export were used with the real server, a website and two browsers: Run 174 (2026-12-26, `cluaiz/test/cloud/runs/2026-12-26-run174-widget-together`); stages, notes and changes of many leads were not.

In Chrome with 100,000 sample leads on 2026-12-26: from the newest leads to March 2026 (2,986 rows) in 1.7 s; 33,422 rows exported as CSV (1.8 s), JSON (1.8 s) and Excel (2.1 s), each file
opened again with the same number of rows and columns; Cancel, a closed dialog and a full disk leave no file. Widths 1440, 1024 and 400 in a dark, a light and a coloured theme.

## When something fails

- The server refuses a change: the row is as it was, and a message says why.
- A server without `widgets.leads` in its paged form: the page says that Leads are not connected. A server that only lacks a filter or the search: the list says so and offers
  to show all without it. No steps, notes or numbers on the server: only that part says so or is left out.
- The forms or the notes of a lead cannot be read: a line says why and has Try again. Before 2026-12-25 it looked as if there were none.
- The words come from `../../shared/problemText.ts`; an address or a function name never reaches the page.
- An export fails: the dialog says that no file was written and why, and offers to try again.
- A later page cannot be read: the rows stay, and a line under the table offers to try again.

## Pending

| What | Where |
|---|---|
| Names of team members: the server sends ids, so another member is "Somebody else", and the owner can only be you or nobody | the server's records |
| A filter by the words of an answer, and own days for a follow-up or a date answer | `leadsQuery.ts` |
| The save window inside the desktop App | `packages/ui/src/table/filePlace.ts` |
