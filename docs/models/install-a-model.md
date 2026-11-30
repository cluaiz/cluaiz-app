<!-- name: Install a model in the Cluaiz App
description: Step by step: download a local AI model in the Cluaiz App from Toolkit > AI Models (pick a family, a model and a package such as Q4_K_M), follow the download, then pick the model in a chat, load it and unload it. -->

# Install a model in the Cluaiz App

This page shows, step by step, how to download a model on your computer with the Cluaiz App and then chat with
it. The example is Qwen3.5 0.8B, a small model of about 0.5 GB that runs on most laptops. The same steps work for
every model in the catalogue.

## 1. Find the model and download it

![Opening Toolkit > AI Models, clicking the Qwen family, typing 0.8B in its search box, opening the package menu (Q4_K_M or Q8_0), pressing Download and the card showing Downloading with a progress bar](../assets/models/models-install-download.gif "Download a model from the catalogue")

1. Click the **box icon** (Toolkit) in the icon rail. The App opens **AI Models** with **Local > Browse**.
2. Click a **family** in the list on the left, for example **Qwen**. The page shows what the family is for and
   its models as cards.
3. Find the model. Scroll the cards, or type in the family's search box (for example `0.8B`). Each card shows the
   size in parameters (752M means 752 million), the tasks (for example text-to-text), the context length and
   how many packages there are. Click the card.
4. Under the cards, choose a **package** in the menu. A package is the same model in another file size
   (quantization). The size next to it (for example **0.50 GiB**) is what is downloaded and roughly the memory the
   model needs.
5. Press **Download**.

Which package to choose:

| Package | Size and quality | When to choose it |
| --- | --- | --- |
| Q4_K_M | Small, a little quality lost | The best start on a laptop or a small graphics card |
| Q8_0 | About twice as big, close to full quality | When you have the memory to spare |

Check your free disk space before you download a big model. A 7B to 9B model in Q4_K_M takes about 4.5 to 6 GB.

The line under the package shows the same download as a terminal command, for example
`cluaiz run unsloth/Qwen3.5-0.8B-GGUF:Q4_K_M`, with a **Copy** button.

## 2. Follow the download

The card shows **Downloading...** with a progress bar, and the AI Models header shows a **Downloading** badge.
The download runs in the Engine, so you can leave the page or use the chat while it runs. You can also follow it
in **Settings > Engine & Models > Background Tasks**.

When it is done, the model is listed under **Local > Installed**.

## 3. Pick the model in a chat and ask something

![Opening the model menu at the top of a new chat, choosing Qwen3.5 0.8B, sending Say hello in five words, the model loading and thinking, then pressing Skip so it answers](../assets/models/models-use-new.gif "Use a newly installed model in a chat")

1. Start a new chat (the **+** at the top of the icon rail).
2. Click the model name at the top of the chat. The menu has **Local** and **Cloud** tabs; local models are
   grouped by family. Click your new model.
3. Type a message and press **Enter**.

The first message loads the model into memory. The chat shows "Model loaded in 1.54s · GPU" (or CPU) above the
answer. A thinking model then thinks before it answers; **Skip** next to "Thinking..." ends the thinking so the
model answers at once. Small thinking models sometimes think for a long time on simple questions; Skip, or Think
Mode Off in [Inference](../settings/inference.md), helps.

The model menu also has **Install models** (opens the catalogue) and **Add provider** (connects a cloud
provider) at the bottom.

## 4. Load and unload

- A model loads by itself on the first message. To load it before you chat, use **Load Model** in
  [Engine and models](../settings/engine-models.md).
- **Unload** next to the model name at the top of the chat frees its memory. See
  [Unload a model](../chat/chat.md#unload-a-model).
- Only one chat model is loaded at a time. Picking another model unloads the first one when the new one loads.

## Common problems

### The model is not in the chat's model menu

The download has not finished, or it is not a chat model. Check **Local > Installed** and Background Tasks.
Embedding, speech and OCR models go in their own slots in [Engine and models](../settings/engine-models.md).

### The download stopped

Look in Background Tasks for the error. A full disk or a lost connection stops a download; free space or
reconnect, then press **Download** again.

### The model loads but answers very slowly

It does not fit on your graphics card, so part of it runs on the processor. Choose a smaller model or a smaller
package. **Model Load History** in Settings > Engine & Models shows where it was placed.

### Connect a cloud model instead

Open **Toolkit > AI Models > Cloud**, or **Add provider** in the model menu. See
[Models](models.md#cloud-models).
