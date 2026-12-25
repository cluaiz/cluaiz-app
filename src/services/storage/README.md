# Session storage

Desktop and web use the selected Engine for stored conversations. The App does
not open files in the Engine's storage directory. The Engine routes project and
session writes to the stores configured in Settings → Storage.

- `ChatStorageManager.ts` serializes writes and deletion. Queued writes for a
  previous connection are rejected, and writes to a deleted session are refused.
  All writes run one after another. A read of messages waits only for the writes of its
  own chat (`chatWrites`): a write of another chat changes nothing in it, and a first save
  that reads for 12 s kept every other chat closed for that long. Not taken: one queue
  of writes for each chat, because the chat list and the headers are saved in the same
  order as the messages.
- A read of a whole chat, for a request or a first save, may take 30 s (`WHOLE_READ_MS`)
  instead of 10 s. Before, the question of a chat that needs 12 s was saved, and its
  answer was "Request failed". A page of 50 messages keeps the 10 s.
- `EngineChatStorageDriver.ts` translates session headers into the sidebar
  catalog. It saves changed header fields and preserves unrelated App metadata.
  An empty local title is omitted from header writes so the Engine can set it.
  There is no second browser or filesystem copy to reconcile.
- The chat opens with up to 50 messages. Earlier pages come from
  `sessions.messages`. Editing updates a message by ID. Deleting a message
  reads the complete session first and writes it back without the deleted ids
  (`replace: true`); the read and the write are one step of the write queue, so
  no write from this window lands between them, and a failed read stops the
  delete. Two things use a replacing write: this delete, and the first save of a
  chat when a copy is in it (next point). `saveAllMessages` of the manager has no caller.
- The first save of a chat that the App has not written in yet: a new one, or one
  that only a call wrote in (`begins`, called when the chat is made and by
  `addMessage`). The Engine writes each question into its own log when the request
  arrives, and shows the rows of that log (`engine-message:0`) until the App saves
  its first one; that save takes them over. The question then stood in the chat
  twice, with two ids, in 10 of 10 new chats. So until one save is confirmed, each
  save reads the chat first (up to 30 s; the other saves wait behind it):
  - The read fails and no request went out: the message is saved without it. Nothing can be
    a copy yet, and when a request goes out during that save, the chat is read after it. When a
    request went out before the read failed, the save fails and Retry reads again: without the
    read nobody knows whether the copy is there.
  - No copy in it: the App's rows are added and nothing is replaced. If a request
    went out meanwhile, the chat is read once more.
  - A copy in it: the whole chat is written with `replace: true`, without the copies.
    `asks(id, history, at, content)`, called as the request goes out, says where the
    question stands in the request. The Engine writes a request at the first
    positions of its log and takes back what is behind it, so when the question
    stands at its place, the rows up to the answer behind it are the request's own. This
    holds also when a known row with the same words was at that place (words of a call
    without an answer, then typed).
  - The list for a replacing write is never the rows in memory alone: a window can
    hold the newest 50 rows, or none. It is the history that the request was built
    from, what an earlier read showed, the messages whose save failed, and what is in
    memory. A saved row is left out only when it is a copy by its position; every other one is kept.
  - Until that save, `historyMessages` takes the chat from this list too, because the
    log has moved, and a delete goes the same way: with instructions of the user every
    logged row moves by one, so its id then names another row. A chat that is opened or
    scrolled up shows this list as well (`savedPage`, `loadOlderPage`): the copies, once
    shown, would count as rows of their own and be saved next to the real ones.

  Not taken: hold the request until the question is saved (it delayed every first
  answer, and a failed save still doubled it); replace with the rows in memory (it
  deleted all 4 rows of a call whose page was not loaded, and 10 of 60 of a longer
  one after a failed save); a plain append for a chat that is not complete in memory
  (nothing is lost, but a failed first save doubles the question and the answer).
- `appendLeaving(id, message)` saves a half-written answer when the page closes.
  It does not wait for the queue, which ends with the page, and the request goes
  out with `keepalive` while the message is under 60,000 bytes (a browser
  refuses larger ones than 64 KB); a longer one is sent without it.
- `settled(id?)` resolves when the writes queued so far, or those of one chat, have
  finished; the save retry waits for its chat before it looks at what failed.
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

`test/chat_first_question.test.ts` checks the first save: a slow one, a failed
one, a Retry, another window and a page that closes; after a call also a window that
holds no page or 50 of 60 rows, a second question before Retry, a delete before the
first save, moved and replaced rows, and words of another device that were read before the
request; a chat that is read again, opened or scrolled up after a failed first save; the same
words spoken and then typed; an empty chat after a reload; a saved chat that cannot be read, or
needs 12 s to be read; and another chat that is opened during that.
Run `node --test test/cep_history.test.cjs test/chat_deletion.test.cjs` to check
the wire contract, message paging, attachment references and deletion queue.

| Pending | Dependency |
| --- | --- |
| The first question has one id in the App and in the Engine's log, so no copy has to be looked for | `native_messages` in the Engine's `app_messages.rs` uses the message `id` of the chat request (`msg_id` in the log) as the row's id, for the question and for the answer behind it, and the App sends both. A chat that was doubled before keeps both rows: they cannot be told from a question that was asked twice |
| A row that is logged between the read and the replacing write of a first save, or while the page closes before that save, is removed. It can be a row of another device, and also one of this window: words of its own call, or the report of its agent | The item above, or an Engine operation that deletes the named rows only |
| Rows that something else logs behind an answer before the first save of the chat has gone through (words of a call, the report of an agent) stand above the question and its answer after that save | The first item. The App adds its rows at the end, and the Engine has no operation that puts a row at a place |
| A window that has not read the newest rows sends the words that another device has said and saved at the same place of the chat: the first save takes that question and the answer behind it for its own copies and removes them | The first item: by place and text alone, the saved question cannot be told from this one |
| Words of another device that this window has not read are lost when its request reaches the Engine before the first save has read the chat | The Engine: a request takes back the logged messages behind its last one, so they are gone from the log before the App can read them. It would have to keep, or refuse to take back, messages that the request does not know |
| Keep a message deletion atomic across multiple App clients (today a message another window saves between the delete's read and its replacing write is removed) | Engine operation to delete one message by ID |
| Clear the kept older messages when another App window changes the chat | A change notice from the Engine for a session's app messages |
