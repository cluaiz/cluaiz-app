<!-- name: Engine and models settings in the Cluaiz App
description: How Settings > Engine & Models in the Cluaiz App works: model slots for chat, embeddings, documents and speech, lazy loading, Load Model, Inspect Files, VRAM and RAM safety buffers, flash attention, context shifting, KV cache quantization, background tasks, load history and update check. -->

# Engine and models settings in the Cluaiz App

**Settings > Engine & Models** decides which installed model does which job, when the chat model is loaded, how
much memory the Engine leaves free, and a few speed options for GGUF models. It also shows background tasks, the
model load history and the update check. Everything on this tab is saved in the Engine, so it also applies to
the terminal and to your own programs.

The two buttons at the top switch between **Models & Paths** and **LLM Optimization**.

## Models & Paths

![Scrolling through Models & Paths: turning Lazy Load Model off and on, opening the Chat Model, Embedding and Text-To-Speech menus, then opening Inspect Files & Header for the chat model](../assets/settings/settings-engine-models.gif "Choose which model does which job")

### Pure Brain Mode (LLM OFF)

Greyed out. The screen says "This control is not supported by the current Engine." It has no effect.

### Lazy Load Model (On Send)

- On (default): the chat model is loaded only when you send the first message. Until then it uses no memory.
  The first answer waits for the load (a few seconds for a small model, longer for a big one).
- Off: the Engine loads the chat model in the background when the Engine starts, so the first answer is faster.

The change is used the next time the Engine starts. Keep it on for a laptop that also runs other programs;
turn it off on a machine that is mainly for AI.

### Model slots

Each slot is one job. Pick an installed model in its menu, or **None (Unloaded)** to leave the job empty.

| Slot | What it does | What to pick |
| --- | --- | --- |
| Chat Model | Answers in chat. A vision model here can also read images. | A chat (text generation) model. The model menu at the top of a chat changes the same thing. |
| Embedding & Vector Model | Turns text into numbers for search and memory | An embedding model, for example a BGE or Nomic model |
| Cloud Embeddings API Default | Which model answers Embeddings API requests that name no model | **Use installed embedding model**, or a connected cloud embedding model |
| Document & Ingest Model | Reads documents, tables and scanned pages | A document or OCR model, if you have one |
| Text-To-Speech (TTS) Model | Speaks answers when you press Read aloud | A TTS model |
| Speech-To-Text (STT) Model | Writes what you say into the microphone | A speech recognition model such as Whisper |

A slot only lists installed models that fit the job. If a menu is empty, install a model first
([Install a model](../models/install-a-model.md)).

### The chat model card

Under the Chat Model menu the App shows facts the Engine read from the model file: parameters (the weights
counted in the file, for example 596.05M), bit precision, context window, quantization (for example Q4_K_M) and
supported tasks (for example text-generation, chat-completion). A fact the Engine does not know shows **?**;
bit precision is **?** for GGUF files in this version.

- **Load Model** loads it into memory now, so the next message does not wait.
- **Inspect Files & Header** opens a window with the model's manifest (its files and catalogue entry), the facts
  the Engine read from it, and for a GGUF file the raw GGUF header (architecture, layers, context length and the
  other values the file itself states). Use it to check what a file really is.

## LLM Optimization

![Opening LLM Optimization: the hardware line, the VRAM and RAM safety buffers, the Flash Attention menu, setting Context Shifting to Standard and back to Auto, then the KV Cache Quantization menu](../assets/settings/settings-engine-optimization.gif "Memory buffers and speed options for GGUF models")

At the top a status box checks your settings against your hardware and names the GPU, its memory and the RAM,
for example "NVIDIA GeForce RTX 3050 A Laptop GPU, 4.0 GB VRAM, 24 GB RAM". Green ("All Systems Nominal")
means nothing looks wrong; yellow or red lists what to fix.

Settings marked "load-time" below change how a model is loaded. The Engine notices the change and reloads the
model by itself on the next message, so you do not need to restart anything.

### VRAM Safety Buffer (load-time)

How much graphics memory (VRAM) the Engine leaves free when it decides how much of a model and its context go
on the GPU. **Auto** uses a share that depends on your card. Press **Auto** to switch to a fixed value (it starts
at 2.0 GB) and drag from 0 to 16 GB; press it again to go back to Auto.

A bigger buffer means less risk of an out-of-memory error, but fewer layers on the GPU or a smaller context.
Raise it if a game, a browser or another AI program uses the same GPU. Keep Auto otherwise.

### CPU RAM Safety Buffer

The same for normal memory: how much RAM is left for the system and your other programs. **Auto**, or a fixed
value from 0 to 32 GB (it starts at 4.0 GB). Raise it if your computer becomes slow or swaps while a model is
loaded. It is used the next time a model is loaded.

### Flash Attention (load-time)

**Auto** (default), **On** or **Off**. Flash attention is a faster way to compute the model's attention step and
uses less memory on long chats. Auto uses it when your hardware and the model support it. Choose Off only if a
model gives wrong output or fails to load with it.

### Smart Memory Management (Context Shifting)

What happens when a chat becomes longer than the model's context window:

| Choice | What happens |
| --- | --- |
| Auto (default) | The oldest turns are left out, only as much as needed |
| Minimal | Leaves out the oldest turns, at least 5% of the context at a time; remembers the most |
| Standard | At least 10% at a time |
| Aggressive | At least 25% at a time; fewer pauses to re-read |
| Extreme | Half the context at a time; fastest, forgets the most |
| Off | Nothing is left out. A chat longer than the context shows an error, like llama.cpp |

Keep Auto. Choose Off only if you never want the model to silently forget the start of a chat.

### KV Cache Quantization (load-time)

The KV cache is the model's working memory for the chat. **Auto** lets the Engine decide; **Kv16** keeps full
quality and uses the most memory; **Kv8** halves that memory with little quality loss; **Kv4** uses the least
memory and loses the most quality. Pick Kv8 or Kv4 when you need a longer context on a small GPU.

## Background Tasks, Model Load History and Updates

![Scrolling down Engine & Models to Background Tasks, pressing Refresh, opening Model Load History with Show, then pressing Check now under Updates](../assets/settings/settings-engine-maintenance.gif "Background tasks, model load history and the update check")

- **Background Tasks**: downloads, installs, flow runs and other long jobs you started that have not expired.
  **Refresh** reads the list again. A running task can be cancelled from its row.
- **Model Load History > Show**: each time a model was loaded: where it went (GPU or CPU), the memory planned and
  taken, retries and how long it took. Useful when a model loads slowly or falls back to the CPU.
- **Updates > Check now**: asks GitHub for the newest Cluaiz release and shows it. Nothing is installed.

## Common problems

### My model is not in the Chat Model menu

Only installed chat models are listed. Check **Cluaiz Store > Models > Installed**. An embedding or speech model
never shows in the Chat Model slot. See [Install a model](../models/install-a-model.md).

### The first answer takes long

Lazy Load Model is on, so the model loads on the first message. Press **Load Model** before you chat, or turn
Lazy Load off.

### "Out of memory" or the model fails to load

Raise the **VRAM Safety Buffer**, set **KV Cache Quantization** to Kv8, or use a smaller context window in
[Inference](inference.md). Then look at **Model Load History** to see what was planned.
