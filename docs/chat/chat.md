# Chat

[Back to the guide](../get-started/overview.md)

The chat is the first screen you see. You type a question, a model on your computer (or a cloud model you
connected) answers, and the answer appears word by word.

On this page:

- [The screen at a glance](#the-screen-at-a-glance)
- [Pick a model](#pick-a-model)
- [Send a message](#send-a-message)
- [The context meter](#the-context-meter)
- [Thinking](#thinking)
- [Attach a file](#attach-a-file)
- [Tools with @ and the + menu](#tools-with--and-the--menu)
- [Approvals](#approvals)
- [Settings for one chat](#settings-for-one-chat)
- [Chat options (right-click)](#chat-options-right-click)
- [Memory](#memory)
- [Chat list: pin, archive, delete](#chat-list-pin-archive-delete)
- [Search](#search)
- [Private chat](#private-chat)
- [Unload a model](#unload-a-model)
- [Voice input](#voice-input)

## The screen at a glance

![The icon rail: New Chat, Search & Chats, Library, APIs, Toolkit and Settings](../assets/chat/chat-tour.gif)

On the far left is a thin column of icons, the **rail**. From top to bottom:

| Icon | What it opens |
| --- | --- |
| + (New Chat) | An empty chat |
| Magnifier (Search & Chats) | The search and command launcher |
| Picture (Library) | Files and images from your chats, see [Library](../library/library.md) |
| `< >` (APIs) | The API explorer, see [APIs](../apis/apis.md) |
| Box (Toolkit) | Models, skills, connectors and plugins, see [Toolkit](../toolkit/toolkit.md) |
| Gear, at the bottom (Settings) | All settings, see [Settings](../settings/settings.md) |

Next to the rail is the **chat list** (All, Old, Archive), and the big area on the right is the chat itself.
The model name sits at the top of the chat, and the input box is at the bottom (in the middle on an empty chat).

## Pick a model

![Opening the model menu, switching between the Local and Cloud tabs, and choosing a model](../assets/chat/chat-model-picker.gif)

Click the model name at the top of the chat. The menu has two tabs:

- **Local**: models installed in the Engine on this computer, grouped by family (for example LLAMA and QWEN).
- **Cloud**: models from cloud providers you connected in [Toolkit > AI Models > Cloud](../models/models.md#cloud-models).

At the bottom of the menu, **Install models** opens the model catalogue and **Add provider** opens the cloud
provider screen.

How not to use it:

- A model that is too large for your memory will load slowly or fail. Start with a small model (for example a
  1B to 4B model with Q4 in its name) on a laptop.
- Switching the model does not move the old answers to the new model. The next message is answered by the new
  model, using the same chat history.

## Send a message

![Typing a question, pressing Enter and the answer streaming in, with speed numbers below it](../assets/chat/chat-send.gif)

1. Click the input box ("Ask AI...").
2. Type your question.
3. Press **Enter** to send. Press **Shift + Enter** for a new line instead.

While the model writes, the send button turns into a **Stop** button. Under each finished answer you see:

- **TPS**: tokens per second, how fast the model wrote.
- The total time, and **TTFT**: time to first token, how long you waited for the first word.
- **Tokens**: how many tokens the answer used. A token is a piece of a word.

The first message after start can take a few seconds longer, because the Engine loads the model into memory
first. The chat shows "Model loaded in ... s" when that happens.

## The context meter

![Clicking the Context meter under the input to open the details](../assets/chat/chat-context.gif)

Every model can only read a limited amount of text at once. This limit is the **context window**. The
**Context** meter at the bottom right of the input shows how much of it this chat uses, for example
"293 / 6k (4.8%)". Click it to keep the details open:

- What fills the window: messages, system prompt, skills, plugins and connectors.
- How much of the model's full window the Engine loaded. The loaded size depends on free memory
  (see [LLM Inference](../settings/settings.md#llm-inference-configuration)).
- When the chat will be **compacted**. Compacting means the Engine replaces old messages with a short summary,
  so the chat can go on. It happens on its own at 80%; **Compact now** does it at once.
- **Inspect reports, preview and jobs** opens the Context Diagnostics window.

## Thinking

![Choosing a thinking effort, then a model thinking before it answers](../assets/chat/chat-thinking.gif)

Some models (for example Qwen3) "think" before they answer: they write their reasoning first, then the answer.

- The **effort** button in the input (it shows **Auto** at first) sets how long the model may think:
  Auto, Low, Medium, High or Max. Low is faster; Max is slower but more careful.
- While the model thinks, a **Thinking** block shows the reasoning. **Skip** stops the thinking and makes the
  model answer from what it has so far.
- After the answer, the block folds to "Thought for 2.9s". Click it to read the reasoning again.

Important: the effort you choose is not only for this chat. The App saves it in the Engine as the default, so
every chat (and other programs that use the same Engine without choosing their own effort) gets it until you
change it again. Models that do not
think ignore this button.

## Attach a file

![Uploading a text file with the + menu, then asking about it](../assets/chat/chat-attach.gif)

1. Click **+** in the input and choose **Upload File**.
2. Pick a file. It appears above the input as a card. It stays there until you send.
3. Type your question and send.

Limits:

- When the model cannot see images, **Upload File** shows a **Docs only** label. Text files and documents
  work; images are not read by that model.
- A very long file fills the context window quickly. Check the [context meter](#the-context-meter).
- Attached files also appear in the [Library](../library/library.md).

## Tools with @ and the + menu

Tools give the model new abilities: a skill (instructions for a task), a plugin (for example Math or Time) or a
connector (an MCP server). Install them in the [Toolkit](../toolkit/toolkit.md) first.

![The + menu: Upload File, Skills, Plugins, Connectors, Thinking Mode and Chat settings](../assets/chat/chat-plus-menu.gif)

There are two ways to add a tool to a message:

- Type **@** in the input. A list of every installed skill, plugin and connector opens where you typed. Pick
  one; it becomes a chip in your message.
- Open **+** and use the **Skills**, **Plugins** or **Connectors** submenus.

![Typing @ to add the Math plugin to a message](../assets/chat/chat-at-tools.gif)

If nothing is installed, typing @ shows no list. Install something in the Toolkit first.

The same **+** menu also has **Thinking Mode** (Auto, On or Off) and **Chat settings** (see below). Like the
effort button, Thinking Mode is saved in the Engine as the default for all chats.
**Think Mode** in [Settings > LLM Inference](../settings/settings.md#llm-inference-configuration) is the same saved
setting, so changing one changes the other.

## Approvals

![The approvals menu in the input: As in Settings, Ask every time, Auto and Full access](../assets/chat/chat-approvals.gif)

Before a tool does something risky (writes a file, runs a program, uses the internet), the Engine can ask you.
The button in the input (it shows **As in Settings** at first) sets this for the current chat only:

| Choice | What happens |
| --- | --- |
| As in Settings | Follows [Settings > Security & Access](../settings/settings.md#security--access) |
| Ask every time | Every tool asks before it runs |
| Auto | Safe tools run, risky ones ask |
| Full access | Tools run without asking |

When a tool asks, a card appears above the input with **Approve**, **Allow in chat** and **Reject**.

Important: a chat is never looser than Settings. If Settings says Strict and the chat says Full access, the
Engine keeps the stricter one. A call that is still waiting when the answer ends is marked expired.

## Settings for one chat

![Opening + > Chat settings and its Advanced part](../assets/chat/chat-settings.gif)

**+ > Chat settings** changes how the model answers in this chat only. **Auto** means the Engine chooses.

- **Instructions**: text the model reads before every message in this chat.
- **Creativity**: low gives exact and steady answers, high gives more varied answers.
- **Answer length**: the longest answer, in tokens.
- **Thinking budget**: how long the model may think, in tokens. The effort button picks Low to Max; this sets
  an exact number. The note on screen says it is saved for every chat.
- **When thinking runs out, write**: the text the model gets when its thinking budget ends.
- **Advanced**: Top P, Top K, Min P, Less repeating, New topics, Fewer repeated words and **Same answer every
  time**.
- **Reset** brings everything back to Auto.

Leave these on Auto unless you know why you change them. Very high creativity can make small models write
nonsense.

## Chat options (right-click)

![Right-clicking a chat to open CHAT OPTIONS](../assets/chat/chat-read-aloud-and-menu.gif)

Right-click anywhere in an open chat to see **CHAT OPTIONS**:

- **AI Memory**, **Conversation Memory** and **Context Diagnostics** (see [Memory](#memory)).
- **Archive** (or **Unarchive**).
- **Close chat**.

Under an answer, the speaker button **Read aloud** opens a small audio player that reads the answer out loud
with the Engine's speech API. It needs a Text-To-Speech model in
[Settings > Engine & Models](../settings/settings.md#engine--models).

## Memory

![Opening Conversation Memory and AI Memory from the right-click menu](../assets/chat/chat-memory.gif)

- **Conversation Memory** shows what the Engine indexed from this chat: you can search it, see the messages
  it keeps, the event log, the permissions given to tools in this chat (and take them back), and export the
  chat as a JSON file.
- **AI Memory** keeps facts and preferences that last longer than one chat, for example "My name is Ravi".
  You add a fact, choose where it applies (this chat, the workspace or everywhere) and save it. A fact the
  model proposes must be confirmed by you. Notes cannot be edited or deleted; you mark them inactive instead.
- **Context Diagnostics** shows the Engine's reports about what it put into the model's context.

Private chats do not read or write AI Memory.

## Chat list: pin, archive, delete

![Dragging a chat right to pin it, dragging another left to archive it, then the Archive filter](../assets/chat/chat-pin-archive.gif)

In the chat list on the left:

- With a mouse, **point at a chat**: the **pin**, **Archive** and **bin** buttons appear at the right end of
  the row.
- On a touch screen, or with a mouse if you like, **drag a chat to the right** to show the **pin** button. Pinned chats stay on top, under the **Pinned** filter.
- **Drag a chat to the left** to show **Archive** and the **bin**.
- The filters at the top: **All**, **Pinned** (when something is pinned), **Old** and **Archive**.

![Dragging a chat left, then pressing and holding the bin for 1.2 seconds to delete it](../assets/chat/chat-delete.gif)

To delete a chat, **press and hold the bin for 1.2 seconds** (the bin in the row or in the dragged-open
row). A short click does nothing; this protects you
from deleting by mistake. A deleted chat cannot be brought back.

What happens to old chats on their own is set in [Settings > Chats & History](../settings/settings.md#chats--history).

## Search

![Searching all chats from the launcher, then filtering the chat list](../assets/chat/chat-search.gif)

- **Search & Chats** in the rail (or **Ctrl + M**) opens the launcher. Type to find chats and actions.
- The **Search chats...** box above the chat list filters the list as you type.

## Private chat

![Turning on private mode on an empty chat](../assets/chat/chat-private.gif)

On an empty New Chat screen, the ghost button in the top right corner turns on **private mode**. The screen
says: "This chat is not saved to disk and does not appear in your chat list or history."

Use it for one-off questions you do not want to keep. When you close it, it is gone. **Alt + Shift + N**
starts a new private chat directly.

## Unload a model

![Pressing Unload next to the model name](../assets/chat/chat-unload.gif)

A loaded model uses memory (RAM, or VRAM on a graphics card). **Unload** next to the model name removes it
from memory. The next message loads it again, which takes a few seconds.

## Voice input

The microphone button in the input writes what you say into the box. Words appear while you speak; a pause
ends a phrase. It uses the Engine's Speech-To-Text model, so a model must be set in the Speech-To-Text slot of
[Settings > Engine & Models](../settings/settings.md#engine--models). Without one, nothing is written. There is no GIF for
this part because the recording computer had no microphone input.
