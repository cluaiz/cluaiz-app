<!-- name: src/features/website-widget/data
description: Where Inbox, Leads and Reports read from and write to: one paged list, one source, the names of the records. -->

# Data of Inbox, Leads and Reports

The pages here must stay fast with 100,000 chats or leads, and must never show something as true that the server did not say. No page calls
the server itself: it takes a `WidgetSource` and, for a list, a `PagedList`.

```ts
const source = await openWidgetSource(previewAsked(location.search, import.meta.env.DEV));
const list = new PagedList({ read: (request, signal) => source.chats(request, signal), idOf: row => row.session_id, query });
list.start();
const state = useSyncExternalStore(list.subscribe, list.state);   // phase, count, total, fresh, pageError ...
list.want(first, last);                                            // on every scroll: reads near pages, drops far ones
list.row(index);                                                   // undefined: draw a skeleton
```

## Files

| File | Job |
|---|---|
| `page.ts` | one question to a list (`view, filters, search, sort, cursor, limit`) and its answer; `Target` for a change of many rows |
| `chatRecords.ts`, `leadRecords.ts`, `analyticsRecords.ts` | the records, with the server's names |
| `source.ts` | the interface `WidgetSource`; `NotSupported` |
| `cepSource.ts` | the real server through `widgets.*` |
| `sampleSource.ts` and `sampleRows`, `sampleTable`, `sampleViews`, `sampleReport`, `sampleAnalytics` | made-up records with real filter, search and sort |
| `widgetSource.ts` | chooses the source |
| `listState.ts`, `pageChain.ts`, `rowChanges.ts`, `pagedReader.ts`, `pagedList.ts` | the list: its state, its pages, which copy of a row is shown, reading, news and changes |
| `chatChanges.ts` | what a change makes of a chat row before the server has answered |
| `messageLog.ts` | the messages of one chat: older pages, news, replies on their way and failed ones |
| `visitorName.ts`, `leadColumns.ts`, `leadStages.ts`, `csv.ts`, `samePerson.ts` | one rule each, used by every page |

## Decisions

| Decision | Why, and what was not taken |
|---|---|
| Pages by cursor, only pages near the screen are held | Row numbers as offsets repeat or skip rows when a chat moves up. Holding every row read costs memory for all of them |
| The list keeps the length of dropped pages | The scroll bar and the rows on the screen do not move when a page is dropped or read again |
| Every row has a `version`; a lower one never wins | Answers and events arrive in any order. Without it an old answer brings an unread number back |
| A change on its way is drawn over the row, not written into it | After an error only the drawing goes. Keeping a copy to put back would also undo what arrived in between |
| A deleted row (`drop`) stays away from answers whose reading began before; a later reading that has it shows it again | An old page would bring a deleted chat back, and hiding it for good would hide a chat that is there |
| `updateChats` and `updateLeads` wait up to 10 minutes, `deleteChats` up to 30; `canDeleteChats` asks the server which methods it has | Many chats take the server a while: 23,000 were deleted in 169 to 320 s (`cluaiz/test/cloud/runs/2026-12-26-run179-widget-chat-delete`), so 100,000 take up to 23 minutes. The server goes on when nobody waits |
| `exportVisitor` gives `null` and `deleteVisitor` `false` when the server has no chat of the visitor | The server finds a person by the chat. "Deleted" would be untrue for a lead that is left |
| `events` waits 10 s longer than the server was told to hold the question | The usual limit is 10 s and the question is held for 25: on a quiet server each one ended as "no connection", and news came up to 10 s late |
| When every row that was read has left the list and there are more, `change` and `drop` read it from the start | The pages are read by scrolling, and nothing scrolls in an empty list |
| New rows only raise a number (`fresh`) | A list that moves under the pointer opens the wrong chat |
| `NotSupported` is a state of its own | An older server that refuses a parameter must not look like "no chats". An answer without `next_cursor` or `version` counts as an older server |
| Only chosen parameters are sent | The server refuses unknown fields, so a server without search can still show the plain list |
| Sample records need a development build and `?widget-sample=1` or the button "Show sample data", which holds until the App is loaded again | An error of the server never leads to them, and `source.sample` lets the page say so |
| A stage or a kind that is not known is shown, never turned into another | Changing it would show a lead in a stage it is not in |
| Two histories of one person are joined by `PersonLink` | Moving messages cannot be undone. The visitor sees the other chat only when the address was verified on both sides, because typing an address proves nothing |

## Tested

`node --test test/widget_data_*.test.ts`: 53 tests, among them deleting with a filter and a refused one, late answers, a message during a change, a refused change, dropped pages, an older
server and 100,000 rows read page by page.

`node --expose-gc test/measure_widget_data.ts`, Node 24.18, 2026-12-25, 100,000 leads scrolled from top to end:

| What | Result |
|---|---|
| `want` for one scroll step | 0.019 ms in the middle, 0.685 ms at worst |
| Rows held at most | 400 |
| Memory of the process | 8.5 MB after the first page, 9.1 MB at the end |
| The sample's own search and sort over 100,000 | 631 ms and 1,028 ms, in parts so the page can draw |

These are numbers of the App side with the sample source. The App was used with the real server, a website and two browsers: Run 174 (2026-12-26, `cluaiz/test/cloud/runs/2026-12-26-run174-widget-together`): reading, news, taking over, replies, notes, leads, unsent forms, export and the numbers. With many records it was not measured.

## When something fails

- First page: `phase` is `error` or `unsupported`; `retry()` asks again. Later page: the rows stay, `pageError` is set, `retry()` reads it again.
  Scrolling does not repeat a failed page by itself.
- A change: `change()` puts the refused rows back and gives the error on to the page, which has to show it.
- Events were missed (`reset`): read the list again with `start()`.

## Pending

| What | Where |
|---|---|
| The server's report has no form steps, forms sent and opened, or unanswered questions | `cluaiz-widget/docs/server-methods.md` |
| A search that finds a person in the text of old messages | the server's search |
