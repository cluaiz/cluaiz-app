# Session storage

Desktop and web use the selected Engine for stored conversations. The App does
not open files in the Engine's storage directory. The Engine routes project and
session writes to the stores configured in Settings → Storage.

- `ChatStorageManager.ts` serializes writes and deletion. Queued writes for a
  previous connection are rejected, and writes to a deleted session are refused.
- `EngineChatStorageDriver.ts` translates session headers into the sidebar
  catalog. It saves changed header fields and preserves unrelated App metadata.
  An empty local title is omitted from header writes so the Engine can set it.
  There is no second browser or filesystem copy to reconcile.
- The chat opens with up to 50 messages. Earlier pages come from
  `sessions.messages`. Editing updates a message by ID. Deleting a message
  reads the complete session first and writes it back without the deleted ids
  (`replace: true`); the read and the write are one step of the write queue, so
  no write from this window lands between them, and a failed read stops the
  delete. This is the only replacing write; the save retry does not use one.
- `settled()` resolves when the writes queued so far have finished; the save
  retry waits for it before it looks at what failed.
- `appendLatest(id, picks)` saves several messages in one queued step, so no
  other write lands between them; each message is taken when its turn comes,
  so a newer copy queued before it is not overwritten by an older one. Every
  one is tried and the failures are returned; a connection change during the
  step stops it. `connection()` changes value on every connection change, so
  the save retry can stop when the Engine changed under it.
- `olderMessages(id, anchor, loaded)` gives a request the saved messages before
  a chat's loaded page. `sessions.messages` counts its offset from the newest
  message, so it skips the loaded messages (minus 3: the join point and the
  turn being sent, which may not be saved yet) and reads only the older ones;
  without the join point in that read it reads the whole chat once more. The
  result is kept per chat until a message delete, a replacing save, a chat
  delete or a connection change; a read that started before one of those does
  not store its result. Only the 8 most recent chats are kept. Reads check the
  connection generation like `loadSessionPage`. Another App window writing the
  same chat does not clear this window's copy (see Pending).
- Attachments are read and written using the Engine's blob references.
- Engine failures are returned to the caller. Reload the sidebar to retry a
  failed catalog read.

Run `node --test test/cep_history.test.cjs test/chat_deletion.test.cjs` to check
the wire contract, message paging, attachment references and deletion queue.

| Pending | Dependency |
| --- | --- |
| Keep a message deletion atomic across multiple App clients (today a message another window saves between the delete's read and its replacing write is removed) | Engine operation to delete one message by ID |
| Clear the kept older messages when another App window changes the chat | A change notice from the Engine for a session's app messages |
