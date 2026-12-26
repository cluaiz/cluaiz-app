<!-- name: src/features/website-widget/pages/inbox
description: The Inbox of the website widget: list of chats, the App's chat window for the open one, and who the visitor is with labels and notes. -->

# Inbox

The team reads and answers the chats of the website here. The data comes from `../../data`; nothing on this page calls the server itself.

| File | Job |
|---|---|
| `InboxPage.tsx` | the page: which chat is open, changes, keys, selection, the three panes and how many fit |
| `ChatListPane.tsx` | search, views, filters and the rows that are on the screen |
| `ChatPane.tsx` | one open chat in `ChatWindow` of `@cluaiz/ui/chat`. It gives `ReplyBox` the message box's place |
| `ReplyBox.tsx`, `dictationProblem.ts` | the message box of the App for a reply, with dictation; the line that says who the text goes to; why speaking does not work, in words |
| `DraftCard.tsx` | a draft in an answer of the AI: "Draft for <name>", the text as the visitor reads it, copy, and "Use as reply" or where it is now |
| `AiPanel.tsx`, `useAiHelp.ts`, `aiHelp.ts` | the App's own chat with the AI beside the visitor's chat, where its drafts go, and what the AI is told |
| `PersonPane.tsx` | the details: what is stored about the visitor, labels, notes |
| `labels.ts`, `LabelParts.tsx` | which tags are one label, the label dialog of the App for one or many chats, the dot and the tag of a label |
| `notes.ts`, `useNotes.ts`, `NotesPart.tsx` | the notes of a chat: read out of the messages, added with `widgets.note` |
| `useOpenChat.ts` | which chat is open, news, changes, taking over |
| `deleteChats.ts`, `useDeleteChats.ts` | deleting: what is meant, how many, the words before and after; asking, doing it, and what goes with it here |
| `changeMany.ts`, `useChangeMany.ts` | Archive, Read and Label for the selected chats: the work, the words about the result, which chats Undo takes back |
| `useQuestion.ts` | the question before many chats are archived or deleted, with the number of this moment |
| `emptyList.ts` | what an empty list says |
| `InboxParts.tsx`, `usePicked.ts` | the bar for selected chats, the divider, the states without a chat or a server, the dialogs; which chats are selected |
| `SavedReplies.tsx` | the replies that come up with `/` |
| `useInbox.ts` | source, list, news, numbers, clock, width, keys |
| `inboxKeys.ts`, `drafts.ts` | which key does what and when none may; what was typed for each chat, reply and note apart |
| `../../shared/problemText.ts`, `../../shared/NotConnected.tsx` | why something failed, in words; the page without a server. Leads uses the same |
| `inboxText.ts`, `inboxQuery.ts`, `chatActions.ts` | records as text and rows, the choice as a question, what can be done with a chat |

## Decisions

| Decision | Why, and what was not taken |
|---|---|
| The list is the App's chat list: `ChatSwipeRow` of the SDK draws both, with the same 55px row, ribbon, hover and slide | The first version had an own row with a picture and 72px. The team knows the App's list, and one row is changed once. The Inbox adds a dot for online, ticks, who wrote last, unread and waiting time |
| Slide right pins; slide left has Archive and a red Delete that must be held, as in the App's own list. Block is in the menu | Archive has Undo. Delete has none, so a tap or a slip does nothing |
| Delete in the menu and in the bar asks first, with the exact number, the filter that is on and how many were taken off, and its button is held too | A number read before would be old, so it is read when the question opens |
| "Select all that match" deletes only chats whose last message is older than the question | A chat that came in while somebody read the question would be deleted unseen |
| A deleted chat leaves the list when the server said so, not before. Draft, unsent text and the link to its AI chat in this browser go with it. The AI chat stays in the App's own chats | Every other change shows at once and can be taken back; this one cannot |
| When no answer comes to a deletion, the page counts what is left until all are gone or the number stands still, and says that. Only a refusal of the server is called "not deleted" | The server goes on when the client gives up, so "failed" was not true. The number of the list is what the server really has |
| A deletion that is under way is kept outside the page | Somebody can leave the Inbox and come back, and the line "Deleting…" is still there. After a new start of the App it is not, but the server goes on |
| News are asked for every 2 s while many chats are being deleted, at any other time at once | Every deleted chat is an event, so each answer came at once: 28 questions a second from one page, and the numbers of the tabs waited until the end |
| `reset: true` in the news reads the list from the start | Events were missed, so any row may be old. The first page alone left deleted chats further down |
| Delete is off, with the reason beside it, for somebody who is no owner or admin, and when the server has no `widgets.conversations_delete` | A hidden button leaves people looking for it |
| Archive for ticked chats has a message and Undo, as for one chat. "All that match" has a question with the number and the filter, and no Undo | For all that match the server answers with a number and not with ids. An Undo by filter would also bring back chats that were archived long ago |
| Undo takes back only the chats that this action archived: not the refused ones, and not one that was archived before | It is told from the answer and from the rows as they were. When the two do not fit, there is no Undo |
| A change for all that match is drawn when the server has answered; then the list is read from the start | It cannot be told here which chats match. Drawn at once, the list lost all its rows and waited for ever for the next ones |
| "All" without a chat asks how many are archived and blocked, and offers them. Only when there is none it speaks of the installation | After archiving everything the page told to put the widget on the website |
| Escape ends the selection before anything else, through the close stack of the SDK | On a phone it left the page and kept the selection |
| "Select" is the first entry of the right click menu of a row and starts with this chat | The button in the bar of the page was not found. The menu of the open chat has no Select, because no list may be on the screen |
| Waiting begins with the longest wait; "Newest message first" is beside it | The person who waits longest was at the very end |
| The list is one Tab stop; arrow keys, Page Up and Down, Home and End go through it. End goes to the last row that is loaded, and the next rows are read then | Tab stopped at each of 100,000 rows. The server gives pages only by a cursor, one after the other, so the very last of 100,000 chats would cost 1,000 questions. |
| One heading over the list (Pinned, Today, Yesterday, Previous 7 days, Older) follows the top row | Headings between the rows have another height, and then 100,000 rows cannot be placed without reading them |
| A label is a tag of the server written `name:colour`, as in the App's chat list | So the colour is the same for the whole team without a new method. Two spellings of one name are one label here. A new label is kept on this device until it is on a chat |
| A chat can have several labels; the ribbon shows the first and "+1" | The App's list replaces the label. Here tags also come from the team and the AI, and a click must not remove those |
| The details open only by a click on the person (or N for a note), and another chat begins without them | On a wide page they were open at the start and took the room of the chat |
| Notes are in the details, with their own method. The message box can only write to the visitor | A switch "Reply / Private note" on the same box made it unclear what was sent, and a slip could send a note to the visitor |
| The AI is the App's `ChatWorkspace` in a side panel, with its model picker, dictation and calls | An own small AI box would miss each later change of the App's chat |
| Two boxes, each with its reader over it: "Reply to <name>" and "Only you and the AI" | One box with a switch had the same danger as the private note: a text for the AI could go to the visitor |
| The AI writes the exact reply in a block named `reply`. Only this goes into the reply box, and only Send (or Enter) in that box sends | The words around the draft are for the team. When a model writes no block, "Use as reply" takes its answer |
| A `reply` block is drawn as normal wrapped text, through `OwnBlocks` of the App's Markdown renderer. Every other block stays code | As code it had a line number, a fixed-width type and a sideways scroll, which means nothing to a shop owner. Another mark than a code block would be unknown to small models |
| The speed numbers of an answer are off in this panel | They are for somebody who compares models |
| A draft does not replace words the person typed: "Replace my text" or "Keep mine" | A draft that nobody changed is replaced by the next one |
| Each visitor chat has its own AI chat, kept on this device (`website-widget-ai-chats`, the last 300). Another visitor ends a call | A draft for one visitor cannot come into the box of another |
| The AI gets the last messages of the chat, without the notes | A note could come out in a reply |
| Every tool of this AI chat asks first, and the choice is not shown | The visitor's words are from a stranger and could ask the AI to do something |
| Problems with speaking are a line over the box and keep the text | A toast covered the microphone |
| Notes are looked for in the last 500 messages, then a button looks further back | The server has no method that gives only the notes |
| The filters that are on stand under the tabs as tags that can be removed one by one | A number on the filter button did not say what was filtered |
| No bubble, message box or row is drawn here | They are `ChatWindow`, `ChatWindowComposer`, `ChatListRow` and `ChatPersonLabel` of the SDK, so a change such as voice reaches every chat |
| `toWindowMessage` is the only place that turns a server message into one of the window | One place to change when a field is added |
| The search in a chat appears when all its messages are loaded | The window searches the messages it has. For a long chat the menu has "Load all, to search"; a search over a part would look like a full one |
| New chats raise a button and do not move the list. The rows are in a layer below it (`isolate`) | Otherwise a click opens the wrong chat. The first row covered the button, so nobody saw that there were new chats |
| The panes follow the width of the page, not of the window | The App's sidebar takes a part of the window. Under 640 px (`../../shared/room.ts`) one pane, from 1,040 px three |
| One-letter keys rest while the focus is in a box, or while unsent text of this chat stands in one | An "e" of a word archived the chat |
| Another page opens the Inbox with a view, a label and days (`startWith`). Days without a name in the filter stand as a tag of their own | "Waiting" on the Overview opened every chat |
| "Open lead" opens the lead of this visitor | The list of all leads made the person search again |
| An empty Inbox has a button to Installation | Without the widget on a website no chat can come |
| A change shows before the server answered | `PagedList.change` takes it back when the server refuses |
| Opening a chat by hand marks it as read; the one that is open at the start is not marked | Nobody has looked at it yet |
| All, Waiting, Unread, Mine and AI are tabs; Favourites, Archived and Blocked are in the filter menu | Eight tabs did not fit beside the App's sidebar, so Mine and AI were behind "More". The list begins at 392px, where all five fit; a narrower one puts the last behind "More". A chosen one of the three shows as a tab |
| Archive says so and has Undo | The key E takes the open chat away; without a word it looked lost |
| Back on a phone gives the focus and the place to the row that was open | The list is drawn again, and the keys would start at the top |
| A viewer gets no menu buttons on rows, and rows do not slide | Every entry changes something |
| "Choose a chat" stands only beside a list with chats | An empty list has its own words |
| The sidebar's Inbox opens the first chat | The chat of a lead is only opened from that lead |
| Without a server method the page says so | Sample chats are only in a development build with `?widget-sample=1` or the button "Show sample data", and the bar says "Sample data" |

## Tested

`node --test test/widget_inbox.test.ts` for texts, dates, sides and filters; problems in words and which views show are there too; the list and the messages are in `test/widget_data_*.test.ts`, rows and ribbons in `test/chat_people.test.tsx`, what counts as unread in `test/chat_scroll.test.cjs`. The page was
used in Chromium with 100,000 sample chats on 2026-12-25: at most 28 rows were in the page while scrolling to row 7,993. On 2026-12-26 the shared row was used with the mouse and a finger, with labels, filters, details and notes, at 1440, 1024 and 400 px; at most 30 rows were in the page while scrolling to row 7,000. Deleting was used on 2026-12-26 with sample chats: by slide, menu, open chat and bar, 241 of 243 matching ones with two taken off, a connection that fails, a server that refuses some, a member, a server without the method, and a chat somebody else deleted. Archive, Read and Label for some and for all were used the same way, also with an answer that refuses one chat and one that never comes, until the Inbox had only archived, only blocked and no chats. Deleting, archiving with Undo and labels were used with the real server on 2026-12-26: 40 chats with an owner and a member, and 23,000 chats with a call that was cut after 15 s, with another page open meanwhile, and with news that were missed (Run 180, `cluaiz/test/cloud/runs/2026-12-26-run180-inbox-real-server`). The rest was used with the real server, a website and two browsers: Run 174 (2026-12-26, `cluaiz/test/cloud/runs/2026-12-26-run174-widget-together`).

Writing and speaking with the AI was used in Chrome on 2026-12-26 with sample chats: a question, the draft, own words kept, sending, another visitor, no model, no speech model, a blocked microphone, an Engine that stops, dictation from a recording, and a call against `test/helpers/fakeVoiceEngine.ts`. The answers and the recognised words were made up, so how well a model writes the block is not measured.

## When something fails

A message that was not sent stays with "Not sent" and Try again; the second try has the same id. When
the chat is left before that, the text becomes the draft of its own chat again (`keepUnsent`), and a message says so if it fails later. What was typed stays per chat, for reply and note apart, while the
Inbox is open. When deleting fails, the selection stays and the list is read again, because the server may have deleted a part; chats the server refused are counted with its reason. The first question for news does not wait, later ones do. When the server sends no news, the bar has a button to look for new messages.

## Pending

| What | Needs |
|---|---|
| Changing the name or colour of a label for all chats in one step | `widgets.update` can add and remove tags; a method that renames one does not exist |
| Only the notes of a chat, and changing or deleting one | a method for notes on the server |
| The AI chat of a visitor on every device of the team | a place for its id on the server |
| Drafts and calls with real models | a run with a chat model and speech models |
| Files, quoting a message, reactions, typing sign | `widgets.reply` with `reply_to` and `attachments`, `widgets.react`, `widgets.typing` |
| Edit a visitor's details; join and split histories | `widgets.person_update`, `person_merge`, `person_split` |
| `../InboxPage.tsx` and `../inboxLogic.ts` are the former page; only `test/website_widget_board.test.ts` reads them | a decision to remove them with their tests |
