# Models

[Back to the guide](../get-started/overview.md)

Models live in **Toolkit > AI Models** (the box icon in the rail). The screen has two tabs at the top:
**Local** (models that run on your computer) and **Cloud** (models from online providers).

## Browse the catalogue

![Opening AI Models, a model family and its README](../assets/models/models-browse.gif)

**Local > Browse** lists the model catalogue from cluaiz.com, grouped by family (for example BGE, Bonsai,
Gemma, Llama, Mistral, Nomic, Qwen and Whisper). Click a family to read its README: what the models are for,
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

## Installed models

![The Installed tab and the details of one installed model](../assets/models/models-installed.gif)

**Local > Installed** shows the models already on this computer, with their task (Chat, Embedding and so on).
Click one to see its details.

To use an installed model:

- For chat, pick it in the [model menu](../chat/chat.md#pick-a-model) at the top of a chat.
- For other jobs (embeddings, speech, documents), set it in its slot in
  [Settings > Engine & Models](../settings/settings.md#engine--models).

## Cloud models

![The Cloud tab and the Add custom screen](../assets/models/models-cloud.gif)

**Cloud** lists model providers (from the models.dev list) and the ones you connected. **Add custom** connects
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
