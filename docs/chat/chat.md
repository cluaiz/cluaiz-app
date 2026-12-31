<!-- name: Chat in the Cluaiz App
description: How to chat with a local or cloud model in the Cluaiz App: pick a model, send, the context meter, thinking, attach files, @ tools, approvals, chat settings, memory, pin, archive, delete, search, private chats and unloading a model. -->

# Chat in the Cluaiz App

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
- [Voice call](#voice-call)
- [Charts and diagrams](#charts-and-diagrams)

## The screen at a glance

![Moving over the icon rail on the left: New Chat, Search & Chats, Library, APIs, Toolkit and Settings at the bottom](../assets/chat/chat-tour.gif "The icon rail of the Cluaiz App")

On the far left is a thin column of icons, the **rail**. From top to bottom:

| Icon | What it opens |
| --- | --- |
| + (New Chat) | An empty chat |
| Magnifier (Search & Chats) | The search and command launcher |
| Prompt sign (Code) | A project's files, an editor and a terminal, see [Code](../code/code.md) |
| Folder (Projects) | Projects, sources and tasks, see [Projects](../projects/projects.md) |
| Picture (Library) | What the AI made and the files you sent, see [Library](../library/library.md) |
| Two joined shapes (Agents) | Automations, runs and approvals, see [Agents](../agents/agents.md) |
| `< >` (Developer, above Settings) | The API explorer and the SDK, see [APIs](../apis/apis.md) |
| Shop (Cluaiz Store) | Models, plugins, skills, connectors and apps, see [Cluaiz Store](../toolkit/toolkit.md) |
| Gear, at the bottom (Settings) | All settings, see [Settings](../settings/overview.md) |

Next to the rail is the **chat list** (All, Old, Archive), and the big area on the right is the chat itself.
The model name sits at the top of the chat, and the input box is at the bottom (in the middle on an empty chat).

## Pick a model

![Opening the model menu at the top of a chat, switching between the Local and Cloud tabs, and choosing a model](../assets/chat/chat-model-picker.gif "Pick a model for a chat")

Click the model name at the top of the chat. The menu has two tabs:

- **Local**: models installed in the Engine on this computer, grouped by family (for example LLAMA and QWEN).
- **Cloud**: models from cloud providers you connected in [Cluaiz Store > Models > Cloud](../models/models.md#cloud-models).

At the bottom of the menu, **Install models** opens the model catalogue and **Add provider** opens the cloud
provider screen.

How not to use it:

- A model that is too large for your memory will load slowly or fail. Start with a small model (for example a
  1B to 4B model with Q4 in its name) on a laptop.
- Switching the model does not move the old answers to the new model. The next message is answered by the new
  model, using the same chat history.

## Send a message

![Typing a question in the chat box, pressing Enter and the answer streaming in, with tokens per second and time to first token under it](../assets/chat/chat-send.gif "Send a message and get an answer")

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

![Clicking the context meter under the chat box to see how full the model context is and what fills it](../assets/chat/chat-context.gif "The context meter")

Every model can only read a limited amount of text at once. This limit is the **context window**. The
**Context** meter at the bottom right of the input shows how much of it this chat uses, for example
"293 / 6k (4.8%)". Click it to keep the details open:

- What fills the window: messages, system prompt, skills, plugins and connectors.
- How much of the model's full window the Engine loaded. The loaded size depends on free memory
  (see [LLM Inference](../settings/inference.md)).
- When the chat will be **compacted**. Compacting means the Engine replaces old messages with a short summary,
  so the chat can go on. It happens on its own at 80%; **Compact now** does it at once.
- **Inspect reports, preview and jobs** opens the Context Diagnostics window.

## Thinking

![Choosing a reasoning effort in the chat box, then a thinking model thinking before it answers](../assets/chat/chat-thinking.gif "Thinking and reasoning effort")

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

![Uploading a text file with the + menu and asking the model about its content](../assets/chat/chat-attach.gif "Attach a file to a chat")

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
connector (an MCP server). Install them in the [Cluaiz Store](../toolkit/toolkit.md) first.

![Opening the + menu in the chat box: Upload File, Skills, Plugins, Connectors, Thinking Mode and Chat settings](../assets/chat/chat-plus-menu.gif "The + menu of the chat box")

There are two ways to add a tool to a message:

- Type **@** in the input. A list of every installed skill, plugin and connector opens where you typed. Pick
  one; it becomes a chip in your message.
- Open **+** and use the **Skills**, **Plugins** or **Connectors** submenus.

![Typing @ in the chat box and choosing the Math plugin so the model can use it for this message](../assets/chat/chat-at-tools.gif "Use a tool with @")

If nothing is installed, typing @ shows no list. Install something in the Cluaiz Store first.

The same **+** menu also has **Thinking Mode** (Auto, On or Off) and **Chat settings** (see below). Like the
effort button, Thinking Mode is saved in the Engine as the default for all chats.
**Think Mode** in [Settings > LLM Inference](../settings/inference.md) is the same saved
setting, so changing one changes the other.

## Approvals

![Opening the approvals menu in the chat box: As in Settings, Ask every time, Auto and Full access](../assets/chat/chat-approvals.gif "Tool approvals for one chat")

Before a tool does something risky (writes a file, runs a program, uses the internet), the Engine can ask you.
The button in the input (it shows **As in Settings** at first) sets this for the current chat only:

| Choice | What happens |
| --- | --- |
| As in Settings | Follows [Settings > Security & Access](../settings/security.md) |
| Ask every time | Every tool asks before it runs |
| Auto | Safe tools run, risky ones ask |
| Full access | Tools run without asking |

When a tool asks, a card appears above the input with **Approve**, **Allow in chat** and **Reject**.

Important: a chat is never looser than Settings. If Settings says Strict and the chat says Full access, the
Engine keeps the stricter one. A call that is still waiting when the answer ends is marked expired.

## Settings for one chat

![Opening + > Chat settings with the Creativity and Answer length sliders, then its Advanced part](../assets/chat/chat-settings.gif "Per-chat settings")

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

![Right-clicking a chat in the list to open its chat options menu](../assets/chat/chat-read-aloud-and-menu.gif "Chat options menu")

Right-click anywhere in an open chat to see **CHAT OPTIONS**:

- **AI Memory**, **Conversation Memory** and **Context Diagnostics** (see [Memory](#memory)).
- **Archive** (or **Unarchive**).
- **Close chat**.

Under an answer, the speaker button **Read aloud** opens a small audio player that reads the answer out loud
with the Engine's speech API. It needs a Text-To-Speech model in
[Settings > Engine & Models](../settings/engine-models.md).

## Memory

![Opening Conversation Memory and AI Memory from the right-click menu of a chat](../assets/chat/chat-memory.gif "Conversation memory and AI memory")

- **Conversation Memory** shows what the Engine indexed from this chat: you can search it, see the messages
  it keeps, the event log, the permissions given to tools in this chat (and take them back), and export the
  chat as a JSON file.
- **AI Memory** keeps facts and preferences that last longer than one chat, for example "My name is Ravi".
  You add a fact, choose where it applies (this chat, the workspace or everywhere) and save it. A fact the
  model proposes must be confirmed by you. Notes cannot be edited or deleted; you mark them inactive instead.
- **Context Diagnostics** shows the Engine's reports about what it put into the model's context.

Private chats do not read or write AI Memory.

## Chat list: pin, archive, delete

![Dragging a chat right to pin it, dragging another left to archive it, then opening the Archive filter](../assets/chat/chat-pin-archive.gif "Pin and archive chats")

In the chat list on the left:

- **Drag a chat to the right** to show the **pin** button. Pinned chats stay on top, under the **Pinned** filter.
- **Drag a chat to the left** to show **Archive** and the **bin**.
- The filters at the top: **All**, **Pinned** (when something is pinned), **Old** and **Archive**.

![Dragging a chat left, then pressing and holding the bin for 1.2 seconds to delete it](../assets/chat/chat-delete.gif "Delete a chat")

To delete a chat, **press and hold the bin for 1.2 seconds**. A short click does nothing; this protects you
from deleting by mistake. A deleted chat cannot be brought back.

What happens to old chats on their own is set in [Settings > Chats & History](../settings/chats-history.md).

## Search

![Searching all chats from the launcher, then filtering the chat list by typing](../assets/chat/chat-search.gif "Search chats")

- **Search & Chats** in the rail (or **Ctrl + M**) opens the launcher. Type to find chats and actions.
- The **Search chats...** box above the chat list filters the list as you type.

## Private chat

![Turning on private mode on an empty chat with the ghost button at the top right](../assets/chat/chat-private.gif "Start a private chat")

On an empty New Chat screen, the ghost button in the top right corner turns on **private mode**. The screen
says: "This chat is not saved to disk and does not appear in your chat list or history."

Use it for one-off questions you do not want to keep. When you close it, it is gone. **Alt + Shift + N**
starts a new private chat directly.

## Unload a model

![Pressing Unload next to the model name at the top of a chat to free the memory the model uses](../assets/chat/chat-unload.gif "Unload a model")

A loaded model uses memory (RAM, or VRAM on a graphics card). **Unload** next to the model name removes it
from memory. The next message loads it again, which takes a few seconds.

## Voice input

The microphone button in the input writes what you say into the box. Words appear while you speak; a pause
ends a phrase. It uses the Engine's Speech-To-Text model, so a model must be set in the Speech-To-Text slot of
[Settings > Engine & Models](../settings/engine-models.md).
Without one, nothing is written.

## Voice call

The round button with the sound waves starts a call: you talk, and the model answers aloud. See
[Voice call](voice-call.md).

## Charts and diagrams

![A bar chart of six months in an answer, with buttons for the table, copy, download and full size](../assets/chat/chat-chart.webp "A chart in an answer")

With the skill **Visuals** from the [Cluaiz Store](../toolkit/toolkit.md), a model answers with charts, number cards and
diagrams. Give it the numbers and say what you want to see, for example "Show these sales as a bar chart". The buttons on
the chart show its table, copy it, download it or make it larger. Check the numbers under a chart like any other answer.

## Common problems

### The model menu says "Models unavailable"

The App cannot reach the Engine. See
[the App cannot connect to the Engine](../help/common-problems.md#the-app-cannot-connect-to-the-engine).

### My model is not in the model menu

Only installed chat models and the models of connected cloud providers are listed. See
[Install a model](../models/install-a-model.md).

### The first answer takes long

The model loads into memory on the first message. Later answers in the same session are faster. A model that is
too big for your graphics card also answers slowly; try a smaller one.

### The answer stops in the middle

The answer reached its length limit (Answer length in the chat's Chat settings) or the context window is full.
Raise the limit, or start a new chat.
