<!-- name: src/features/website-widget/pages/inbox
description: The Inbox of the website widget: list of chats, the App's chat window for the open one, and who the visitor is. -->

# Inbox

The team reads and answers the chats of the website here. The data comes from `../../data`; nothing on this page calls the server itself.

| File | Job |
|---|---|
| `InboxPage.tsx` | the page: which chat is open, changes, keys, selection, the three panes and how many fit |
| `ChatListPane.tsx` | search, views, filters and the rows that are on the screen |
| `ChatPane.tsx` | one open chat in `ChatWindow` of `@cluaiz/ui/chat` |
| `PersonPane.tsx` | what is stored about the visitor |
| `useOpenChat.ts` | which chat is open, news, changes, taking over |
| `InboxParts.tsx`, `usePicked.ts` | the bar for selected chats, the divider, the states without a chat or a server, the dialogs; which chats are selected |
| `SavedReplies.tsx` | the replies that come up with `/` |
| `useInbox.ts` | source, list, news, numbers, clock, width, keys |
| `inboxKeys.ts`, `drafts.ts` | which key does what and when none may; what was typed for each chat, reply and note apart |
| `../../shared/problemText.ts`, `../../shared/NotConnected.tsx` | why something failed, in words; the page without a server. Leads uses the same |
| `inboxText.ts`, `inboxQuery.ts`, `chatActions.ts` | records as text and rows, the choice as a question, what can be done with a chat |

## Decisions

| Decision | Why, and what was not taken |
|---|---|
| No bubble, message box or row is drawn here | They are `ChatWindow`, `ChatWindowComposer`, `ChatListRow` and `ChatPersonLabel` of the SDK, so a change such as voice reaches every chat |
| `toWindowMessage` is the only place that turns a server message into one of the window | One place to change when a field is added |
| The search in a chat appears when all its messages are loaded | The window searches the messages it has. For a long chat the menu has "Load all, to search"; a search over a part would look like a full one |
| New chats raise a button and do not move the list | Otherwise a click opens the wrong chat |
| The panes follow the width of the page, not of the window | The App's sidebar takes a part of the window. Under 640 px (`../../shared/room.ts`) one pane, from 1,040 px three |
| A click on Reply or Private note puts the focus in the box, and one-letter keys rest while the focus is in the box or on these tabs, or while unsent text stands there | The focus stayed on the tab, so an "r" in a note changed it to a reply that the visitor got, and an "e" archived the chat |
| "Open lead" opens the lead of this visitor | The list of all leads made the person search again |
| An empty Inbox has a button to Installation | Without the widget on a website no chat can come |
| A change shows before the server answered | `PagedList.change` takes it back when the server refuses |
| Opening a chat by hand marks it as read; the one that is open at the start is not marked | Nobody has looked at it yet |
| All, Waiting, Unread, Mine and AI are tabs; Favourites, Archived and Blocked are in the filter menu | Eight tabs did not fit beside the App's sidebar, so Mine and AI were behind "More". A chosen one of the three shows as a tab |
| Archive says so and has Undo | The key E takes the open chat away; without a word it looked lost |
| Back on a phone gives the focus and the place to the row that was open | The list is drawn again, and the keys would start at the top |
| A viewer gets no menu buttons on rows | Every entry changes something |
| "Choose a chat" stands only beside a list with chats | An empty list has its own words |
| The sidebar's Inbox opens the first chat | The chat of a lead is only opened from that lead |
| Without a server method the page says so | Sample chats are only in a development build with `?widget-sample=1` or the button "Show sample data", and the bar says "Sample data" |

## Tested

`node --test test/widget_inbox.test.ts` for texts, dates, sides and filters; problems in words and which views show are there too; the list and the messages are in `test/widget_data_*.test.ts`, rows and ribbons in `test/chat_people.test.tsx`, what counts as unread in `test/chat_scroll.test.cjs`. The page was
used in Chromium with 100,000 sample chats on 2026-12-25: at most 28 rows were in the page while scrolling to row 7,993. Used with the real server, a website and two browsers: Run 174 (2026-12-26, `cluaiz/test/cloud/runs/2026-12-26-run174-widget-together`).

## When something fails

A message that was not sent stays with "Not sent" and Try again; the second try has the same id. When
the chat is left before that, the text becomes the draft of its own chat again (`keepUnsent`), and a message says so if it fails later. What was typed stays per chat, for reply and note apart, while the
Inbox is open. The first question for news does not wait, later ones do. When the server sends no news, the bar has a button to look for new messages.

## Pending

| What | Needs |
|---|---|
| Files, quoting a message, reactions, typing sign | `widgets.reply` with `reply_to` and `attachments`, `widgets.react`, `widgets.typing` |
| Edit a visitor's details; join and split histories | `widgets.person_update`, `person_merge`, `person_split` |
| `../InboxPage.tsx` and `../inboxLogic.ts` are the former page; only `test/website_widget_board.test.ts` reads them | a decision to remove them with their tests |
