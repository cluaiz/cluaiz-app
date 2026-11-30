<!-- name: Cluaiz App user guide
description: What the Cluaiz App is, how it works with the Cluaiz Engine, how to install it, and a map of every page of the App guide with the words it uses. -->

# Cluaiz App user guide

This guide explains the Cluaiz App for everyday users: what the App is, how to install it, and every screen and
setting, with what each one does, how to use it, the mistakes to avoid and the limits you should know. Each
feature has a short animated picture (GIF) recorded from the real App.

The App is in development and has not been released yet. Screens can change between versions. The GIFs were
recorded on 29 and 30 November 2026 from the development build in a browser window, with a real Engine and small
models on a laptop. The desktop window looks the same, plus a title bar. The theme GIFs are in colour so you can
see each theme; the other GIFs are greyscale.

## What the App is

The **Cluaiz Engine** is the program that runs AI models on your computer. The **Cluaiz App** is the window you
use it from: chats, models, tools, the Engine's APIs and every setting.

The App does not run models itself. It talks to a running Engine. So a model is loaded once and is shared by
the App, the terminal and your own programs at the same time.

## Install

One command installs the Engine, and it asks whether to install the App too.

Windows (PowerShell):

```powershell
irm https://cluaiz.com/install.ps1 | iex
```

macOS and Linux:

```sh
curl -fsSL https://cluaiz.com/install.sh | bash
```

Answer **Y** (or wait 30 seconds) to the question "Also install the Cluaiz App?". Then open the App with
`cluaiz-app`. The details, and what happens when the Engine is missing, are in
[Install and first start](install.md).

## Contents

| Page | What it covers |
| --- | --- |
| [Install and first start](install.md) | Install, the App question, opening the App, connecting to the Engine, first question |
| [Chat](../chat/chat.md) | Model picker (Local and Cloud), sending, the context meter, thinking, attachments, @ tools, approvals, chat settings, memory, pin, archive, delete, search, private chat, unloading |
| [Models](../models/models.md) | The model catalogue, installed models, cloud providers, which model does which job |
| [Install a model](../models/install-a-model.md) | Step by step: pick a family, a model and a package, download it, then use it in a chat |
| [Toolkit](../toolkit/toolkit.md) | Agent skills, connectors (MCP) and plugins: find, install, use |
| [APIs explorer](../apis/apis.md) | The map of the Engine's APIs, sending a real request, documentation and code snippets |
| [Library](../library/library.md) | Files and images from your chats |
| [Settings](../settings/overview.md) | One page per Settings tab: General, Chats & History, Engine & Models, Inference, Vector Generation, Project Files & Memory, Model Prompts, Security & Access, Notifications, Keyboard Shortcuts, Help |
| [Change the theme](../themes/themes.md) | The 8 themes in colour, accent colours, match system theme, code colours, night light, glow |
| [Text size and layout](../themes/text-and-layout.md) | Font, text size, panel styles, shades, density, zoom, reduce motion, borders, sidebar, tablet and phone widths |
| [Common problems](../help/common-problems.md) | The App cannot connect, no model shows, slow answers, the theme changed and other frequent questions |
| [Not available yet](../status/not-yet-available.md) | Automation (workflows), the code workspace with "Ask AI" on a selection, the notebook |

## Words used in this guide

| Word | Meaning |
| --- | --- |
| Engine | The program that runs the models. The App talks to it. |
| Model | The AI that writes the answers, for example Qwen3 1.7B. |
| Token | A piece of a word. Models read and write tokens; limits and speeds are counted in tokens. |
| Context window | How much text a model can read at once, in tokens. |
| Quantization | A smaller, compressed copy of a model (for example Q4_K_M). Smaller files need less memory and lose a little quality. |
| GGUF, ONNX | Two file formats for models. The Engine runs GGUF files with llama.cpp and ONNX files with ONNX Runtime. |
| Skill, plugin, connector | Tools the model can use. A skill is a set of instructions, a plugin is a small program, a connector is an MCP server. |
| MCP | Model Context Protocol, a standard way to connect tools to models. |

## Get help

- Questions and talk: [Discord](https://discord.gg/mab8kBURz)
- Bugs: [open an issue](https://github.com/cluaiz/cluaiz-app/issues/new/choose). Leave out keys and tokens.
