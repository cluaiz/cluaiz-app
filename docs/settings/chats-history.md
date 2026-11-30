<!-- name: Chats and history settings in the Cluaiz App
description: How Settings > Chats & History in the Cluaiz App works: save chat history, keep at most, protect pinned chats, model memory (KV cache) on disk, archive rules, automatic cleanup and importing old App chats. -->

# Chats and history settings in the Cluaiz App

**Settings > Chats & History** decides how many chats are kept, when old chats are archived or deleted, and how
much "model memory" the Engine keeps on disk so long chats continue faster. This page explains each setting,
what to choose, and what cannot be undone.

![Scrolling through Settings > Chats & History: the Keep at most menu, the Protect pinned and favourite chats switch, the model memory disk limit and Refresh, then the archive and automatic cleanup menus](../assets/settings/settings-chats.gif "Settings > Chats & History in the Cluaiz App")

## Chat History

### Save chat history

On (default): every new chat is saved in the Engine (the `data/chats` folder of its workspace), so it is in the
chat list after a restart. The line under the switch
counts your saved and archived chats.

Off: new chats start in [Private Mode](../chat/chat.md) and are never saved. Chats you already have stay. Turn it
off on a shared computer, or when you only want throwaway chats.

### Keep at most

**Unlimited** (default), **100**, **250**, **500** or **1000 chats**. When you have more saved chats than this,
the oldest are deleted first.

If a new value would delete chats right away, the App first asks "This setting deletes N chats now. Continue?".
Deleted chats cannot be brought back.

### Protect pinned and favourite chats

On: pinned and favourite chats are never archived or deleted by the rules on this page. Turn this on before you
set any automatic delete, so the chats you care about are safe.

## Model Memory (Engine)

When you send a message, the model first reads the whole chat. The Engine can save what it already read (its
"KV cache") to disk, so when you come back to a long chat it reads only the new part. This saves time on long
chats. These settings are saved in the Engine.

- **Keep model memory on disk**: on or off. The line under it shows the space used and the folder.
- **Disk limit**: **1, 2, 5, 10 or 20 GB**. When the saved memory grows past this, the chats used least recently
  lose theirs first. One long chat can need from a few MB up to about 1 GB, depending on the model.
- **Remove unused memory after**: **7 days**, **30 days**, **3 months** or **Only the disk limit**. A chat's saved
  memory not used for this long is deleted. The chat itself stays.
- **Clear model memory > CLEAR**: deletes every saved chat memory now. No chat or message is deleted; the next
  message in each chat is just slower once.
- **Refresh model memory > REFRESH**: reads the Engine's current values and the space used again.
- **Saved KV Caches by Chat**: each saved memory with its size. **Remove Cache** deletes one.

Not every model can save its memory to disk (some ONNX models cannot). Then the chat still works, it just reads
the whole history again.

On a small disk, pick a low disk limit (1 or 2 GB). If you never return to old chats, turn the switch off.

## Old App Chats

Older App versions kept chats in their own folders. **Count** shows how many such chats exist; **Import** copies them
into the Engine so they are in the chat list and the model can search and recall them. Chats the Engine already
has are skipped, so pressing Import twice does no harm.

## Archive

An archived chat leaves the main list but is kept. Find it under **Archive** at the top of the chat list.

- **Delete archived chats after**: **Never** (default), **7 days**, **30 days** or **3 months**, counted from
  the day a chat was archived.
- **New message in an archived chat**: what happens when you continue an archived chat.
  - **Move back to chats**: it leaves the archive and its delete timer stops.
  - **Stay archived, restart timer**: it stays archived and the countdown starts again.
  - **Stay archived, keep timer**: it is still deleted on its original date.
- **Delete all archived chats > DELETE**: removes every archived chat and its attachments now. The button is
  greyed out when the archive is empty.

## Automatic Cleanup

- **Archive inactive chats after**: **Never**, **30 days**, **3 months** or **6 months** without a new message.
- **Delete inactive chats after**: **Never**, **3 months**, **6 months** or **1 year** without a new message,
  archived or not.
- **Run cleanup now > RUN**: applies the rules at once.

Cleanup is done by the App: at start, every hour while the App is open, and right after you change a rule. The
open chat and private chats are never touched. If the App is closed for a month, nothing is cleaned in that
time; it catches up when you open it.

## Common problems

### My old chats disappeared

Look under **Archive** in the chat list first. Then check **Keep at most**, **Delete archived chats after** and
**Delete inactive chats after** on this tab. Deleted chats cannot be restored.

### New chats are not saved

**Save chat history** is off, so every new chat starts in Private Mode. Turn it on.

### Long chats are slow to continue

Turn on **Keep model memory on disk** and give it a disk limit that fits a few long chats (2 to 5 GB).

### The disk is filling up

Lower the **Disk limit**, or press **Clear model memory**. Your chats stay.
