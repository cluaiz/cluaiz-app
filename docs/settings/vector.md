<!-- name: Vector generation settings in the Cluaiz App
description: What Settings > Vector Generation in the Cluaiz App shows: the check of which embedding model fits on the GPU, on the CPU or not at all, and where the other embedding settings live. -->

# Vector generation settings in the Cluaiz App

**Settings > Vector Generation** is about embedding models: the models that turn text into numbers ("vectors")
so the Engine can search your files and chats by meaning. In this version the tab has one tool, the check of
where each embedding model fits in your memory today.

![Opening Vector Generation and pressing Check, which lists each embedding model with GPU, CPU or none, its memory need and whether it is installed or recommended](../assets/settings/settings-vector.gif "Check where embedding models fit")

## Where Embedding Models Fit

Press **Check** (later **Check again**). The Engine looks at today's free GPU memory and RAM and lists each
embedding model it knows:

- **gpu**: it fits on the graphics card, the fastest place.
- **cpu**: it runs on the processor. Slower, but fine for small embedding models.
- **none**: there is no room for it right now.
- **recommended**: the Engine's pick for your hardware.
- **not installed**: you would have to install it first.
- **needs X GB**: the memory it needs.

Use the check before you install an embedding model, and after you start another program that uses the GPU.
The result is for this moment; free memory changes when models load and unload.

## Where the other embedding settings are

- Which embedding model is used: [Engine and models](engine-models.md), the **Embedding & Vector Model** slot.
- GPU layers and batch size of a GGUF embedding model: the shared GGUF settings in [Inference](inference.md).
- ONNX embedding models: the **ONNX Schemas** part of [Inference](inference.md).

"Vectorize User Input" and "Vectorize AI Responses" are not on this tab. They appear in
[Security and access](security.md) with the note that the Engine does not use them yet.

## Common problems

### Search over my files finds nothing

No embedding model is set. Install one (for example a BGE or Nomic model) and pick it in the
**Embedding & Vector Model** slot.

### The check says "none" for every model

The GPU and RAM are full right now. Unload the chat model (see [Chat](../chat/chat.md)) or close other programs,
then press **Check again**.
