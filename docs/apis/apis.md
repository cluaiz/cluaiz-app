<!-- name: APIs explorer in the Cluaiz App
description: How to use the APIs screen of the Cluaiz App: the map of the Engine APIs, sending a real request, the documentation and code snippets. -->

# APIs explorer in the Cluaiz App

The Engine has an API: a list of addresses (routes) and methods that programs use to talk to it. The App
itself uses them. The **APIs** side of **Developer** (the `< >` icon at the bottom of the rail) shows all of them and lets you try each one
on your own Engine. You do not need it to chat; it is for the curious and for people who build their own
programs on Cluaiz.

## The map

![The APIs screen: the grouped list of Engine APIs on the left and the map of the Engine on the right](../assets/apis/apis-map.gif "The APIs explorer")

The left side lists the Engine's HTTP routes and its **206** CEP methods in groups, for example:

- **AI & Inference Core** (chat, speech, embeddings, memory, notes, prompts, context, KV cache)
- **Agents, MCP & Tools**
- **Filesystem & Security Jail**
- **Models & Engine Vault**
- **System & Infrastructure**
- **Automation**

Each row shows its method (for example **POST**) and its path, such as `/v1/chat/completions`, or a CEP method
name such as `chat.cancel`. CEP is the Engine's own JSON-RPC protocol at `/v1/cep`.

The big area shows a map: how a request goes from the App through the connection and the request checks (auth,
approvals, paths) to chat, memory, tools, files, models, system and automation. Click a box to expand it; drag
to move. The map is an explanation, not live activity.

## Send a request

![Opening POST /v1/chat/completions in the APIs explorer, choosing a model and pressing Send to get a real answer](../assets/apis/apis-send.gif "Send a real API request")

1. Click an API in the list, for example **POST /v1/chat/completions**.
2. Check the **Body Payload**. A working example is filled in. For chat, pick an installed model in the model
   field at the top.
3. Press **Send**.
4. The **Response Output** on the right shows the Engine's raw reply. **Preview** shows it formatted.

Buttons you will use: **Reset Payload** (back to the example), **Beautify JSON**, **Copy**.

## Documentation and code

![Switching to the Documentation and Code Snippets tabs of one API](../assets/apis/apis-docs.gif "API documentation and code snippets")

- **Documentation**: what the API does and its fields.
- **Code Snippets**: the same request as code you can copy into your own program.
- **Headers**: the HTTP headers that are sent.

## How not to use it

- These are **real** calls to your Engine. A request that deletes, installs or changes settings really does
  it. Read what an API does before you press Send on it.
- A request can load a model, which takes memory and time.
- Before you copy a snippet or headers, check them for your API key or session token. Do not paste them into public places.
