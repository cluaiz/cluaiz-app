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
- **`historyMessages(id)`** (`historyWithOlderSaved` in `sessionStorageSync.ts`): every message of a chat for a request. A chat opens with its newest page of 50 (`MESSAGE_PAGE_SIZE`), but the Engine logs a chat's messages by position and each request sends the whole chat, so sending only the loaded page moved every message and the Engine logged them as `message.edited` and `message.retracted` (a reopened 60-message chat started its request at message 10). When older pages are not loaded, it puts the saved messages before the first loaded message in front (`chatStorageManager.olderMessages`, which reads only those and keeps them until a delete); the chat view keeps its page. Extension chats (`src/extensions/chat.ts`) use it too. The join point is the first loaded message the store saves that has no failed save (an empty assistant turn or a message whose save failed is not in the saved chat). If it is no longer saved, or it is gone from the chat by the time the older messages arrive, the call fails with an error instead of returning a shifted or stale chat; messages that are in both lists are taken once. A new chat (`createNewSession` sets `hasOlderMessages: false`) is sent from memory. A chat whose saved page never loaded (`hasOlderMessages` unset, for example the first page read failed and the user typed anyway), and a chat with no such join point (every loaded message deleted, or every one unsaved), is read whole; loaded versions replace their saved copies and messages only in memory follow. If that read fails, the call fails and the send shows the error, instead of sending the few messages in memory as the whole chat. Messages whose delete is running or failed (`withoutDeleted` in `pendingWrites.ts`) are left out. Putting the older messages into the store was not taken, because it would add them to the chat view on every send. Covered by `test/chat_send.test.ts` ("a reopened chat with more than one page sends its whole history") and `test/chat_save_retry.test.ts` (H, H2, I, J).
- **`retrySaveMessages(id)` and `pendingWrites.ts`:** each chat remembers the writes the Engine did not confirm: messages whose save failed (with the content of that attempt) and deleted ids whose delete is running or failed. The save banner stays while a failed write waits, also after an unrelated write succeeds; Dismiss hides it. Retry waits for the writes already queued, then redoes only those writes in the storage manager's queue: it saves each unsaved message (its loaded content, else the content of the failed attempt; the same id updates the saved message, never a second copy) in chat order, then deletes the failed ids. Only writes that went through are forgotten. It never builds a whole chat from memory: the earlier retry replaced the saved chat with a list from memory (`sessions.put_messages` with `replace: true` deletes every message it does not list) and lost saved messages when the chat had not loaded, was reloaded, or changed while the retry ran. Deleted ids (running or failed) are left out of loaded pages (`loadMessages`, `loadOlderMessages`) and of requests, looked up after each read. The remembered writes are dropped when the chat is deleted and on an Engine connection change, because they belong to the Engine they were sent to. Covered by `test/chat_save_retry.test.ts` (one test per case, A to G) and `test/chat_send.test.ts`.
- **`deletion.ts`:** shared deletion coordinator for ordinary/extension-owned saved sessions. `deleteSession(id)` returns `Promise<boolean>`: true after Engine history acknowledgment and App primary/fallback cleanup; false on refusal/error, leaving the entry and reporting an existing toast. Duplicate clicks share one operation. It refuses an actively streaming chat and rechecks connection generation/session identity between stages. Bulk callers stop on a configured-connection change. It does not grant extensions new deletion capabilities.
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
