# Component: Chat state

## Technical specification

- **Purpose:** own the App's existing chat catalog, messages, selection and message mutations. Extension chats use this same owner.
- **Platform support:** shared TypeScript state. ChatStorageManager uses the Engine session API on desktop and browser.
- **Reuse:** UI and trusted bundled extension adapters call the same actions. This directory creates no second database or Engine protocol.

A draft opened from Profile carries an organization ID until the first send.
The Engine creates the corresponding session. Opening an existing chat from
Profile reads its saved metadata and uses the standard message loader.

## Architectural flow

```mermaid
flowchart TD
  UI["Existing chat UI"] --> S["useChatStore"]
  M["App-owned extension session adapter"] --> S
  S --> P["Existing ChatStorageManager"]
  S --> R["One deletion owner / in-flight deduplication"]
  R --> E["chatHistoryApi / acknowledged sessions.delete"]
  E --> DQ["Await both storage deletions and catalog pruning"]
  DQ --> V["Remove entry / selected route only after acknowledgment"]
  P --> D["Existing primary / fallback drivers"]
  D --> C["Same catalog, metadata and messages"]
  C --> H["Catalog hydration / lazy message loading"]
  H --> S
```

## Interface and files

- **`types.ts`:** existing ChatMessage, ChatSession and ChatStore declarations, moved out of the oversized store without changing their import compatibility. `CreateChatSessionOptions` adds optional `activate` and package ownership.
- **Approvals of one answer:** `permissionRequest` holds the latest call of an answer that asked for a yes or no. When a second call asks in the same answer (web search asks to search, then to read a page), the first one moves to `earlierPermissionRequests` with its outcome, so the chat shows both; before, the second overwrote the first and an approved search showed only "Approval expired". `resolvePermissionRequest` finds the call in either field. Covered by `test/chat_approvals.test.cjs` ("a second call in one answer keeps the first call and its outcome").
- **`useChatStore.ts`:** actions, selection and existing save hooks. It re-exports ChatMessage/ChatSession so existing imports keep working. `createNewSession(title, options?)` retains default activation; `activate:false` keeps current selection and URL. Optional `extensionId` is copied into existing index/metadata and restored during hydration. `automation` (the Engine's `app.automation`, set on a chat an automation's ask or agent step keeps) is read the same way and never written back; the automation editor's Chat tab filters by it.
- **`loadMessages(id)`:** loads through the existing manager without selecting a chat. It refuses missing saved history when the index records messages. A delayed load cannot restore a deleted session or replace a newer in-memory message array. `switchSession` reuses this loader and still owns its loading indicator/route.
- **`historyMessages(id)`** (`historyWithOlderSaved` in `sessionStorageSync.ts`): every message of a chat for a request. A chat opens with its newest page of 50 (`MESSAGE_PAGE_SIZE`), but the Engine logs a chat's messages by position and each request sends the whole chat, so sending only the loaded page moved every message and the Engine logged them as `message.edited` and `message.retracted` (a reopened 60-message chat started its request at message 10). When older pages are not loaded, it puts the saved messages before the first loaded message in front (`chatStorageManager.olderMessages`, which reads only those and keeps them until a delete); the chat view keeps its page. Extension chats (`src/extensions/chat.ts`) use it too. The join point is the first loaded message the store saves that has no failed save (an empty assistant turn or a message whose save failed is not in the saved chat). If that message's own save failed meanwhile (a prompt sent right after every loaded message was deleted), the saved chat is read whole and the send goes on. If it is otherwise not in the saved chat, or it is gone from the chat by the time the older messages arrive, the call fails with an error instead of returning a shifted or stale chat; messages that are in both lists are taken once. A new chat (`createNewSession` sets `hasOlderMessages: false`) is sent from memory. A chat whose saved page never loaded (`hasOlderMessages` unset, for example the first page read failed and the user typed anyway), and a chat with no such join point (every loaded message deleted, or every one unsaved), is read whole; loaded versions replace their saved copies and messages only in memory follow. If that read fails, the call fails and the send shows the error, instead of sending the few messages in memory as the whole chat. Messages whose delete is running or failed (`withoutDeleted` in `pendingWrites.ts`) are left out. Putting the older messages into the store was not taken, because it would add them to the chat view on every send. Covered by `test/chat_send.test.ts` ("a reopened chat with more than one page sends its whole history") and `test/chat_save_retry.test.ts` (H, H2, I, J, L4).
- **`loadOlderMessages(id)`** (`loadOlderPage` in `sessionStorageSync.ts`): the next older page for the chat view. `sessions.messages` counts its offset from the newest saved message, so the offset counts only the loaded messages that are saved: an answer still empty while it streams and a message whose save failed are not counted. Counting every loaded message skipped that many saved messages for good (with 3 unsaved messages, d67 to d69 of a 120-message chat never showed). The page starts 3 messages earlier and messages already loaded are taken once, so a save that fails while the page is read cannot skip one either. When the count is too low (saved messages the count leaves out, such as system cards, or deletes still running or failed), the page brings fewer new messages than a page; the next older pages are then added until it brings a page or reaches the first message, so every scroll makes progress (before, with about 50 such messages no older page ever arrived while `hasOlderMessages` stayed true). Each added page starts 3 messages inside the one before it and the pages are joined by id, also inside the list read, so a message saved by another window between two reads shows once (before, it showed twice and was sent twice). A message saved or deleted while the pages are read moves the positions by the change of the answer's `total`; when the move would leave a gap the page is read again from the moved place (at most 3 times). Messages whose delete was running or failed when the scroll began stay out even if a Retry finishes the delete meanwhile (before, they came back and later pages skipped saved messages). The first page must reach the oldest loaded saved message (it starts 3 inside it); when it does not, positions moved since the chat was loaded (another window deleted loaded messages), so the saved chat is read whole and everything older than the loaded messages is taken (before, 7 saved messages after 10 such deletes were never shown or sent). Only messages older than the loaded ones go on top: with few loaded messages left the page starts at the newest saved message, and one saved meanwhile by another window is not put above the older ones (before, it was). The chat is complete when the page reaches the first saved message. Covered by `test/chat_save_retry.test.ts` (M3, with 1 and 3 unsaved messages; P3, with 50 system cards and 49 failed deletes) and `test/chat_older_pages.test.ts` (another window saves between two reads; a Retry finishes 20 failed deletes during a read).
- **`retrySaveMessages(id)` and `pendingWrites.ts`:** each chat remembers the writes the Engine did not confirm: messages whose save failed (with the content of that attempt) and deleted ids whose delete is running or failed. The save banner stays while one of them waits, also after an unrelated write succeeds; Dismiss hides it until the next failure. Retry first waits for the writes still on their way and their outcome (`track`), so a save that is about to fail is counted. A second Retry while one runs joins it. It then redoes only those writes in the storage manager's queue: all unsaved messages are saved in one queued step (`appendLatest`), so a message sent during the retry is saved after them, never between them; each is taken with its content when its turn in that step comes (the loaded message, else the content of the failed attempt), so an answer finished during the retry is never overwritten by an older copy; the same id updates the saved message, never a second copy. Then the failed ids are deleted. Every write is tried, one that keeps failing does not stop the others, and the first error is shown. Only writes that went through are forgotten, and Retry reports success only when nothing is left unsaved. The messages are sent in the order: those no longer loaded, then the loaded ones in chat order; the Engine adds an id it does not know at the end of the chat, so a retried older message is saved after messages saved since (see Pending). It never builds a whole chat from memory: the earlier retry replaced the saved chat with a list from memory (`sessions.put_messages` with `replace: true` deletes every message it does not list) and lost saved messages when the chat had not loaded, was reloaded, or changed while the retry ran. Deleted ids (running or failed) are left out of loaded pages (`loadMessages`, `loadOlderMessages`) and of requests, looked up after each read. The remembered writes and the banner are dropped when the chat is deleted. They are kept across an Engine connection change, because the same Engine often comes back on another address (another port, `0.0.0.0` to `127.0.0.1`); dropping them left the banner with nothing to retry. A retry on an Engine that does not have the chat fails with its error (`session_not_found`) and keeps them. Another Engine that holds a chat with the same id would receive these messages; the App cannot tell the two apart, and chat ids are the Engine's random session ids. A connection change during a retry stops it with an error; the next Retry goes on. Covered by `test/chat_save_retry.test.ts` (A to G, M1, M2, L1, L2, L3, L6, R2) and `test/chat_send.test.ts`.
- **`deletion.ts`:** shared deletion coordinator for ordinary/extension-owned saved sessions. `deleteSession(id)` returns `Promise<boolean>`: true after Engine history acknowledgment and App primary/fallback cleanup; false on refusal/error, leaving the entry and reporting an existing toast. Duplicate clicks share one operation. It refuses an actively streaming chat and rechecks connection generation/session identity between stages. Bulk callers stop on a configured-connection change. It does not grant extensions new deletion capabilities.
- **`useUnsentMessages.ts`:** messages that were not sent and whose message box is gone, because another chat replaced the whole chat view. The next message box takes them once; one written under another sign-in is dropped. In memory only, like the text of a message box; saving drafts per chat was not taken, because the text would then have to be deleted with its chat. Covered by `test/chat_waiting_send.test.ts`.
- **Existing preference/voice/highlight stores:** keep their existing responsibilities; this session slice does not redesign them or add a new audio player.

## Ownership and lifecycle

Opening a project draft keeps the project ID in memory until the first send.
The draft has no session record or chat URL. The first send calls
`sessions.create` with that project ID and uses the returned ID for history,
the URL and inference. Private chats use an in-memory key.
An untitled session displays the Engine title when its header supplies one.

The global `activeSessionId` is the user's current selection. Creating a extension
chat does not change it. The existing single `streamingSessionId` continues to
represent the App's one active chat answer; independent saved sessions do not imply
parallel inference. The extension adapter checks grants/handles/package ownership
before actions and binds tokens to its own chat.

Main App UI access remains the user's access. `extensionId` is App metadata, not an
Engine authentication token or a sandbox. Existing chats without this field remain
ordinary chats. Metadata fields are optional and require no new storage format.

## Persistence and failure behavior

The same catalog and JSONL message formats and runtime driver selection remain.
Normal user/assistant save actions are reused. Incognito chats are excluded from
persistence. Existing asynchronous/best-effort writes do not become a transaction
or new durability guarantee. Deletion flushes a pending message timer, awaits its
storage stages, and prevents stale queued saves from resurrecting a completed
deletion. Engine or storage errors may occur after earlier stages changed data:
the retained entry/error is a retry handle, not a promise of rollback or readable
history after partial failure. Incognito cleanup never writes App history to disk.
Seven isolated real-browser IndexedDB checks cover transactions/catalog/assets;
real Engine memory deletion, native filesystem and power-loss acceptance remain
separate. The Engine's `sessions.delete` acknowledgment does not expose counts for
every internal store and is not a forensic erasure guarantee.

SDK cancellation can finish before underlying cleanup. Partial/error turns stay
visible; existing history selection omits failed turns. Closing the extension ends
its request lifetime, not its saved chat. Extension ownership/grants remain with
the existing SDK/session adapters; this repair does not expose a new guest API.

## Pending

| Item | Effect today |
|---|---|
| Order of a retried message | The Engine adds an unknown id at the end of the chat (Engine `agents/src/memory/app_messages.rs`), so a message whose save failed and is retried after later messages were saved is stored after them; the next reopen shows it there, and requests send it there. The App does not reorder it. |
| A chat whose first page failed to load | Each send reads the whole saved chat (3 sends, 3 full reads), and the chat view keeps only the messages typed since; the saved ones show after the chat is opened again. |
| Unsaved messages after the sidebar loads the chat list again | The chat comes back with its saved page only; a message whose save failed is kept for Retry but is not in the view or in requests until Retry saved it and the chat is opened again. |
| A Retry clicked while an earlier one still runs | It joins the running one and reports its result, even when the Engine recovered in between; the next Retry runs again. |
| Another App window writing the same chat during a delete | The delete reads the whole chat and writes it back without the deleted ids (`replace: true`); a message the other window saves between that read and that write is removed. Needs an Engine operation that deletes messages by id. |
