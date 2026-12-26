<!-- name: src/features/website-widget/pages/overview
description: The first page of the website widget: cards that the user chooses, orders and sizes. -->

# Overview

| File | Job |
|---|---|
| `OverviewPage.tsx` | the heading, the period, the cards, and Customize |
| `overviewCards.ts` | the usual cards, and reading and writing what the user made of them |
| `ListCards.tsx` | the short lists: who waits, follow-ups, latest chats, latest leads |
| `SetupTodo.tsx`, `overviewText.ts` | what is still missing before the widget works; words |
| `useRounds.ts` | when the numbers are read again |

A card is a short list or a block of the reports (`../reports/README.md`), so both pages count in the same way.

## Decisions

| Decision | Why, and what was not taken |
|---|---|
| The work of today stands first, then numbers, then charts | The page is opened many times a day to see what to do now |
| Setup is shown only while something is missing | Afterwards it would take the best place for nothing |
| Cards that this server does not count are hidden with one line and "Show them" | Six cards that say "not counted" hide those that help. The reports keep them, because there the user chose them |
| Work is read again at most every 3 seconds, numbers at most every 60, and only after news | A busy website sends news all the time, and the numbers of 30 days are more work for the server |
| The cards are kept on this computer, for each organisation and widget | The server has no place for them yet |
| "Open all" and a click on a number open the list that was counted, with the same days (`openTarget` in `../../WebsiteWidgetWorkspace.tsx`) | The list of everything makes the user filter again, and its number is another one |

## Tested

`node --test test/widget_dashboard.test.ts` and `node --test test/widget_reports.test.ts`. In Chromium on 2026-12-26 with sample data and a stand-in server:
a card added, resized, moved, there after a reload; a number opened its list; 1440, 1024 and 400 px.

## When something fails

The card that could not be read says so, the others stay. A kept layout that cannot be read is replaced by the usual cards; a page that the user emptied stays empty.

## Pending

| What | Where |
|---|---|
| The same cards on every computer of a user | a place on the server |
