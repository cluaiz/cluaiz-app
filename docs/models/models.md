<!-- name: Models in the Cluaiz App
description: How the Cluaiz App shows local and cloud models: browsing the model catalogue, installed models, cloud providers, and which model does which job. -->

# Models in the Cluaiz App

Models live in the **Cluaiz Store** (the shop icon in the rail) under **Models**. A switch at the top has two sides:
**Local** (models that run on your computer) and **Cloud** (models from online providers).

## Browse the catalogue

![Opening Toolkit > AI Models, clicking a model family and reading its README with sizes and packages](../assets/models/models-browse.gif "Browse the model catalogue")

**Local > Discover** lists the model catalogue from cluaiz.com, grouped by family (for example BGE, Bonsai,
Gemma, Llama, Mistral, Nomic, Qwen and Whisper). The large card is
the model that fits this computer best. **Download** on a card gets the model named on it. **All models** shows single
models, and the filters narrow the list by what a model can do, its maker, its format and whether it fits this
computer. Click a family to read its README: what the models are for,
their sizes, their context length and the packages (files) you can install.

How to choose:

- Look at the **task** labels. A chat model says text generation or conversational; an embedding model (for
  search) says feature extraction or sentence similarity. An embedding model cannot chat.
- Look at the **size** (for example 1.72B means 1.72 billion parameters). On a laptop without a strong
  graphics card, start with 4B or smaller.
- A package is one file of the model in a given format and quantization (for example GGUF Q4_K_M). Smaller
  quantizations use less memory and lose a little quality.

How not to use it:

- Do not install many large models "just in case". Each one takes gigabytes of disk.
- If the list says "The model list could not be loaded", the catalogue could not be reached (for example no
  internet, or the site limits requests for a while). Press **Try again** later. Installed models still work.

To download a model step by step, see [Install a model](install-a-model.md).

## Installed models

![Opening the Installed tab of AI Models and the details of one installed model](../assets/models/models-installed.gif "Installed models")

**Local > Installed** shows the models already on this computer, with their task (Chat, Embedding and so on).
Click one to see its details.

To use an installed model:

- For chat, pick it in the [model menu](../chat/chat.md#pick-a-model) at the top of a chat.
- For other jobs (embeddings, speech, documents), set it in its slot in
  [Settings > Engine & Models](../settings/engine-models.md).

## Cloud models

![Opening the Cloud tab of AI Models with the provider list and the Add custom screen for your own endpoint](../assets/models/models-cloud.gif "Cloud model providers")

**Cloud** lists model providers (from the models.dev list); **Connected** shows the ones you connected. **Add your own endpoint** connects
your own endpoint or API with your own key. A connected provider's models appear in the **Cloud** tab of the
chat's model menu.

Things to know:

- A cloud model sends your messages to that provider over the internet. Use a local model for private data.
- The provider may charge for each request. The App shows "Price not listed" when it does not know the price.
- Keep your provider key private. Do not record or share the screen where you paste it.

## Which model does which job

| Job | Where you choose it |
| --- | --- |
| Answering in chat | The model menu at the top of the chat, or Settings > Engine & Models > Chat Model |
| Search and memory (embeddings) | Settings > Engine & Models > Embedding & Vector Model |
| Reading documents | Settings > Engine & Models > Document & Ingest Model |
| Reading answers aloud | Settings > Engine & Models > Text-To-Speech Model |
| Voice input | Settings > Engine & Models > Speech-To-Text Model |

A loaded model uses memory. [Unload](../chat/chat.md#unload-a-model) frees it when you need the memory for something else.

## Common problems

### A model is not showing after I installed it

Check **Local > Installed**. If it is there but not in the chat's model menu, it is not a chat model (for example
an embedding model); set it in its slot in [Engine and models](../settings/engine-models.md). If it is not there,
the download did not finish: look at **Background Tasks** in Settings > Engine & Models.

### The model list could not be loaded

The catalogue comes from cluaiz.com and needs the internet. Press **Try again** later. Installed models keep
working.

### Which model should I start with?

A chat model of 4B or smaller in a Q4_K_M package runs on most laptops. Bigger models need a graphics card with
more memory.
