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
  reads the complete session first so the replacement preserves older pages.
- Attachments are read and written using the Engine's blob references.
- Engine failures are returned to the caller. Reload the sidebar to retry a
  failed catalog read.

Run `node --test test/cep_history.test.cjs test/chat_deletion.test.cjs` to check
the wire contract, message paging, attachment references and deletion queue.

| Pending | Dependency |
| --- | --- |
| Keep a message deletion atomic across multiple App clients | Engine operation to delete one message by ID |
