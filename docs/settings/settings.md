# Settings

[Back to the guide](../get-started/overview.md)

Open Settings with the **gear** at the bottom of the icon rail, or press **Ctrl + ,**. Close it with the
**X** at the top or with **Esc**.

![Opening Settings, moving between tabs and closing it again](../assets/settings/settings-open.gif)

The menu on the left has one tab per area. Each tab is described below, in the same order as the menu.

Many settings are saved in the **Engine**, not in the App. That means they also apply to the terminal and to
your own programs that use the same Engine. The page says so where it matters.

Some switches show the line "The Engine does not use this setting yet, so changing it does nothing." Believe
that line: those switches are greyed out and have no effect today.

- [General](#general)
- [Chats & History](#chats--history)
- [Engine & Models](#engine--models)
- [LLM Inference Configuration](#llm-inference-configuration)
- [Vector Generation](#vector-generation)
- [Project Files & Memory](#project-files--memory)
- [Model Prompts](#model-prompts)
- [Security & Access](#security--access)
- [Theme](#theme)
- [Notifications](#notifications)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Help & Feedback](#help--feedback)

## General

![The General tab: startup, network and temporary files, then Clean Now](../assets/settings/settings-general.gif)

### Login & Startup

- **Launch on startup**: not available yet. The switch is shown turned off and cannot be changed; the App
  does not yet register itself to start with the computer.
- **Run in background**: available in the desktop App. In a browser tab it shows "Closing a browser tab ends
  this App session."

### Network & Connection

- **Connection Protocol**: how the App talks to the Engine. **HTTP REST API (Default)** works everywhere.
  **Native IPC (Desktop)** is for the desktop App. If the chosen way does not work, the App says so and you
  can switch back.
- **API Port**: the port of the Engine's HTTP address, shown as "Target Gateway" with the full address, for example `http://127.0.0.1:8011`.
  The App asks you to confirm a change, switches to the new port at once and writes it to the Engine's
  settings. If the Engine is still listening on the old port, the App shows it as offline until the Engine
  runs on the new port.
- **API Host**: which network addresses the Engine listens on. **0.0.0.0 (All Interfaces - Default)** means
  other devices on your network can reach it (they still need a key when authentication is on).
  **127.0.0.1 (Local Loopback)** means only this computer.

Do not change the port or host unless you know why. A wrong value cuts the App off from the Engine.

### Temp Media & Storage

- **Cleanup Policy**: when downloaded media, charts and temporary files are deleted: Immediate (after the
  model has read them), after 1, 7 or 30 days, or Manual.
- **Current Usage** shows the space used. **Clean Now** deletes those temporary files at once.

## Chats & History

![The Chats & History tab, from chat history down to automatic cleanup](../assets/settings/settings-chats.gif)

### Chat history

- **Save chat history**: keeps chats on this device so they appear in the list after a restart. Off means
  chats are lost when you close the App.
- **Keep at most**: when there are more saved chats than this, the oldest are deleted first.
- **Protect pinned and favourite chats**: pinned chats are never archived or deleted on their own.

### Model memory (Engine)

When a chat goes on, the Engine can reuse what it already processed (its "KV cache") instead of reading the
whole history again. That makes long chats answer sooner.

- **Keep model memory on disk**: save that cache to disk. The line below shows the space used and the folder.
- **Disk limit**: when the cache grows past this, the least recently used chats lose theirs first. One long
  chat can need from a few MB up to about 1 GB.
- **Remove unused memory after**: a chat's cache not used for this long is deleted. The chat itself stays.
- **Clear model memory** deletes every saved cache now. No chat or message is deleted.
- **Saved KV Caches by Chat** lists each cache with its size, and **Remove Cache** deletes one.

**Old App chats**: chats saved by older App versions can be copied into the Engine so the model can search
and recall them. **Import** does it; chats the Engine already has are skipped.

### Archive

- **Delete archived chats after**: counted from the day a chat was archived.
- **New message in an archived chat**: what happens when you continue an archived chat (for example, move it
  back to the chats).
- **Delete all archived chats**: removes every archived chat and its attachments now.

### Automatic cleanup

- **Archive inactive chats after** and **Delete inactive chats after**: chats with no new message for that
  long are archived or deleted.
- **Run cleanup now**. Cleanup also runs at startup and every hour. The open chat and private chats are never
  touched.

Careful: the delete options cannot be undone. Turn on **Protect pinned and favourite chats** before you set a
short delete time.

## Engine & Models

![The Engine & Models tab: model slots, background tasks and updates](../assets/settings/settings-engine.gif)

This tab decides which model does which job. Each row is a **slot**:

| Slot | What it is for |
| --- | --- |
| Chat Model | The model that answers in chat (it can also be a model that sees images) |
| Embedding & Vector Model | Turns text into numbers for search and memory |
| Cloud Embeddings API Default | Which embedding model answers Embeddings API requests that name no model |
| Document & Ingest Model | Reads documents and tables |
| Text-To-Speech (TTS) Model | Speaks answers (Read aloud) |
| Speech-To-Text (STT) Model | Writes what you say (the microphone) |

Under the Chat Model you see facts about it (context window, quantization, supported tasks), **Load Model**
and **Inspect Files & Header**.

Other parts of the tab:

- **Lazy Load Model (On Send)**: the model loads only when you send the first message. This saves memory
  while you do not chat.
- **Pure Brain Mode (LLM OFF)**: greyed out. The screen says the current Engine does not have this mode.
- **Background Tasks**: downloads, installs and other long jobs that are still running. **Refresh** reads the
  list again.
- **Updates > Check now** asks GitHub for the newest release. Nothing is installed.
- The **Models & Paths** and **LLM Optimization** buttons at the top switch between the two parts of the tab.

![Opening the model load history](../assets/settings/settings-engine-load-history.gif)

**Model Load History > Show** lists each time a model was loaded: where it was placed (GPU or CPU), the
memory it planned and took, retries and how long it took. Useful when a model is slow to load.

## LLM Inference Configuration

![The LLM Inference tab: hardware, samplers and the reasoning default](../assets/settings/settings-inference.gif)

These are the low-level options of the model runner (llama.cpp for GGUF files, ONNX Runtime for ONNX files).
The label **Persisted to engine** means they are saved in the Engine and apply to every program that uses it.
**GGUF Schemas** and **ONNX Schemas** at the top switch between the two kinds of model.

### Hardware & Execution (GGUF)

- **GPU Layers**: how much of the model goes on the graphics card. Full GPU (-1 / Auto) puts all of it there;
  0 runs on the CPU only.
- **Context Window Size**: how much text the model can read at once. 0 (Dynamic Auto) lets the Engine pick a
  size that fits in free memory; -1 uses the model's full limit. A bigger window needs more memory.
- **No MMAP**: loads the whole model into RAM instead of reading it from disk on demand.
- **Batch Size** and **UBatch Size**: how many tokens are processed per step. Leave them at 512 unless you
  test speed.

**Samplers & Penalties**: Temperature, Top-P, Top-K, Min-P, Presence Penalty, Repeat Penalty and Frequency
Penalty. "(model default)" means the model's own value is used.

**Reasoning Default > Think Mode**: the default for all chats. It is the same saved setting as **Thinking
Mode** in the chat **+** menu, so changing one changes the other. Auto and On let the model think;
Off means no thinking.

Mistakes to avoid: setting GPU Layers to full on a small graphics card can make loading fail. A huge context
window on a laptop uses a lot of memory. When unsure, use the Auto values.

## Vector Generation

![The Vector Generation tab and the check of where embedding models fit](../assets/settings/settings-vector.gif)

- **Where Embedding Models Fit > Check** looks at today's free memory and says which embedding model runs on
  the GPU, which on the CPU, and which has no room.

The "Vectorize User Input" and "Vectorize AI Responses" switches are only in
[Security & Access](#security--access), where they are marked "The Engine does not use this setting yet".

## Project Files & Memory

![Saving a project memory fact](../assets/settings/settings-project.gif)

The top line shows the **project folder** the Engine works in.

**Project Memory Facts** are short facts that every chat in this project reads, for example "The weekly report
is due on Friday". They are saved as files in the project's `.agents/memory` folder. Type a fact under
**Remember a fact** and save it.

Keep facts short and true. A wrong fact is read by every chat in the project.

## Model Prompts

![The Model Prompts tab, a prompt's history and a group of prompts](../assets/settings/settings-prompts.gif)

This tab shows every text the Engine itself sends to a model, grouped by what it is for (for example
Compaction, Terminal agent, Memory notes, Tools and tool calls, Chat). **Most used** is open at the top.

Each prompt has an editor, **Save** and **History**. A change applies to every later request. **History** and
**Reset to default** bring an earlier text back.

Be careful: some prompts expect a fixed answer format. For example `chat.card` says the Engine reads the JSON
keys `title`, `motive` and `summary`; if you remove them, chat titles and search cards stop working. Change the
wording, not the keys.

## Security & Access

![Choosing how tools may run: Strict, then Sandboxed](../assets/settings/settings-security.gif)

**Agent Execution Security Mode** decides when a tool must ask you before it runs:

| Mode | What it means |
| --- | --- |
| Full Access | Tools run without asking. A tool you set to always ask still asks. |
| Sandboxed (default) | Tools that only read run. Tools that write files, run programs, use the internet, MCP tools and tools that declare no permissions ask first. |
| Strict | Every tool call asks, except tools you set to always allow. |

A single chat can be stricter (see [Approvals](../chat/chat.md#approvals)), never looser.

**Security & SSO**: **Require Login on Boot** and **API Key Storage** show "The Engine does not use this
setting yet, so changing it does nothing."

### API Keys (Bearer Tokens)

- **Require API Authentication**: other programs must send a key to use the Engine.
- **Manage Engine API Keys**: up to 5 keys. **Generate New Key** makes one. The list shows keys in a masked form
  (only the last characters are visible).

**Agent Permissions** (Auto-execute Shell Commands, Workspace Read Access) and **WASM Firewall Mode**: the
Engine does not use these settings yet.

### Engine Security & Privacy

- **Stream Telemetry**: off means no performance data leaves your machine.
- **Model Header**: adds the model's name to the chat stream.

![Opening the audit log](../assets/settings/settings-audit-log.gif)

**Audit Log > Show** lists every Engine method call: who called it, when, and whether it worked.

**Context & Memory Permissions** (Vectorize User Input, Vectorize AI Responses, KV Cache): the Engine does not
use these switches yet.

Do not share API keys in screenshots, chats or issues. Anyone with a key can use your Engine.

## Theme

The Theme tab has its own page: [Themes and layout](../themes/themes-and-layout.md).

## Notifications

![The Notifications tab: desktop notifications and sounds](../assets/settings/settings-notifications.gif)

- **Notify when an answer is ready**: a desktop notification when an answer finishes while the App is in the
  background. **Send a test** sends one now. If the status says "Not allowed yet", your system or browser has
  not given permission.
- **Sound effects** and **Volume**: short sounds when you send, when an answer finishes and when something
  fails. Each sound can be changed (Message sent, Reply finished, Error).
- **Only when the App is in the background**: no sounds while you look at the App.
- **Quiet hours**: no sounds from 10 PM to 7 AM. Desktop notifications still show.

## Keyboard Shortcuts

![Clicking a shortcut to change it, then Esc to cancel](../assets/settings/settings-shortcuts.gif)

| Action | Default keys |
| --- | --- |
| New Chat | Alt + N |
| New Private Chat | Alt + Shift + N |
| Toggle Sidebar | Ctrl + B |
| Hide Sidebar | Ctrl + Shift + B |
| Open Launcher | Ctrl + M |
| Settings Menu | Ctrl + , |
| Close Overlay / Back | Escape |

Click a shortcut and press the new keys. **Esc** cancels. **Reset All** brings back the defaults.

Avoid keys your system already uses (for example Alt + Tab), or the App never sees them.

## Help & Feedback

![The Help & Feedback tab](../assets/settings/settings-help.gif)

Links to the Engine and App documentation on cluaiz.com, the feedback page, GitHub Issues, GitHub Sponsors and
the Discord community. When you report a bug, say what you clicked, what you expected and what happened, and
leave out keys and tokens.
