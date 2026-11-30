<!-- name: Inference settings in the Cluaiz App
description: What each setting in Settings > LLM Inference Configuration of the Cluaiz App does: GPU layers, context window size, no mmap, batch and ubatch size, temperature and the other samplers, think mode, and the ONNX execution, memory and determinism options. -->

# Inference settings in the Cluaiz App

**Settings > LLM Inference Configuration** holds the low-level options of the model runners: llama.cpp for GGUF
models and ONNX Runtime for ONNX models. They decide how much of a model goes on the graphics card, how much text
it can read at once, and how it picks words. This page explains each one and which value is safe.

The settings are saved in the Engine as soon as you change them; the label **Persisted to engine** at the top
right confirms it. They apply to the App, the terminal and your own programs. **GGUF Schemas** and **ONNX
Schemas** at the top switch between the two kinds of model.

When unsure, keep the Auto values. The Engine measures your free memory and picks sizes that fit.

## GGUF models

![Opening the GPU Layers, Context Window Size and Batch Size menus, scrolling through the sampler sliders, then opening the Think Mode menu](../assets/settings/settings-inference-gguf.gif "GGUF inference settings: GPU layers, context, samplers and thinking")

### Hardware & Execution (GGUF)

These are load-time settings. When you change one, the Engine reloads the model by itself on the next message.

**GPU Layers (n_gpu_layers)**: how much of the model goes on the graphics card.

- **Full GPU (-1 / Auto)** (default): the Engine plans the placement from your free GPU memory and puts as much
  on the GPU as fits.
- **CPU Only (0 Layers)**: everything runs on the processor. Slow, but works without a usable GPU.
- **8 to 48 Layers**: a fixed number. It skips the Engine's planning and is used as is, so too many layers for
  your GPU can make loading fail.

**Context Window Size (n_ctx)**: how many tokens (pieces of words) the model can read at once, chat history
included.

- **Dynamic Auto (0)** (default): the Engine picks the biggest size that fits in free memory, up to the model's
  limit.
- **Max Native (-1)**: the model's full limit. Long contexts need a lot of memory.
- **2,048 to 65,536 Tokens**: a fixed size. 4,096 is enough for short chats; documents and long chats need more.

**No MMAP (no_mmap)**: off by default, so the model file is read from disk as needed (memory-mapped), which
starts fast. On: the whole file is copied into RAM at load. Turn it on only if you know your disk is slow at
random reads; it uses more RAM and the load takes longer.

**Batch Size** and **UBatch Size**: how many tokens are processed per step when the model reads your message.
**512 (Default)** suits most machines. Bigger can read long prompts faster but needs more memory; smaller can
help a model fit on a small GPU.

### Samplers & Penalties

These decide how the model picks each next word. A label ending in **(model default)** means no value is set, so
the model's own recommended value is used. Once you move a slider, that value is used instead.

| Slider | Range | What it does |
| --- | --- | --- |
| Temperature | 0 to 2 | Randomness. Low (0.2) gives steady, exact answers; high (1.0 and up) more varied ones |
| Top-P | 0 to 1 | Picks only from the likeliest words that add up to this share |
| Top-K | 0 to 100 | Picks only from this many likeliest words |
| Min-P | 0 to 1 | Drops words much less likely than the best one |
| Presence Penalty | 0 to 2 | Pushes the model toward new topics |
| Repeat Penalty | 1 to 2 | Above 1 repeats itself less |
| Frequency Penalty | 0 to 2 | Uses the same words less often |

A chat's own **Chat settings** (in the chat's + menu) win over these. When a chat leaves a value on Auto, the
value here is used.

There is no button on this page to go back to "(model default)" after you moved a slider. If answers get worse,
set the slider to the model's recommended value (its model card usually says), or set that value per chat
instead.

### Reasoning Default: Think Mode

The default for all chats: **Auto (Default)** and **On** let a thinking model think before it answers (the model
decides how much); **Off** means no thinking. It is the same saved setting as **Thinking Mode** in the chat
**+** menu, so changing one changes the other. Turn it off for quick answers from a thinking model.

## ONNX models

![Switching to ONNX Schemas, opening the Hardware Offload and Intra-Op Threads menus, then scrolling to the memory and determinism settings](../assets/settings/settings-inference-onnx.gif "ONNX Runtime settings in the Cluaiz App")

These apply to ONNX models (some embedding, speech and vision models) and are used when such a model is loaded.

- **Hardware Offload**: **GPU when available (DirectML / CUDA)** uses the graphics card if the ONNX build
  supports it, otherwise the CPU. Choose **CPU Only** if a model gives errors on the GPU.
- **Intra-Op Threads**: how many processor threads one step may use. **Auto (0 - Native Cores)** uses all cores.
  Pick 1 to 16 threads to limit it, for example if the computer becomes slow while a model runs.
- **Enable CPU Memory Arena**: lets ONNX Runtime reuse a big block of memory instead of asking for many small
  ones. Usually faster; turn off only to lower memory use.
- **GPU Memory Limit Bytes**: the most GPU memory one ONNX model may take: **Unlimited (0)** (default), 2 GB,
  4 GB or 8 GB. Set a limit when an ONNX model shares the GPU with a GGUF chat model.
- **Arena Extend Strategy**: how that memory block grows: **kNextPowerOfTwo (Default)** grows in big steps
  (fewer pauses, may waste memory); **kSameAsRequested** grows by exactly what is asked.
- **Use Deterministic Compute**: the same input gives exactly the same output every time, at some cost in speed.
  Useful for tests.

## Common problems

### Answers are cut off or the model forgets the start of the chat

The context window is too small. Set **Context Window Size** to Dynamic Auto or a bigger number, if memory
allows. See also Context Shifting in [Engine and models](engine-models.md).

### The model fails to load after I changed GPU Layers

A fixed layer count skips the Engine's memory planning. Set it back to **Full GPU (-1 / Auto)**.

### Answers are random or repeat themselves

Lower **Temperature** (around 0.7), or raise **Repeat Penalty** a little (1.1). Check the chat's own Chat
settings too.

### The model thinks for too long

Set **Think Mode** to Off, or pick Low effort in the chat's reasoning menu.
