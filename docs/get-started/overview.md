<!-- name: Cluaiz App user guide
description: What the Cluaiz App is, how it works with the Cluaiz Engine, how to install it, and a map of every page of the App guide with the words it uses. -->

# Cluaiz App user guide

This guide explains the Cluaiz App for everyday users: what the App is, how to install it, and every screen and
setting, with what each one does, how to use it, the mistakes to avoid and the limits you should know. The pictures
come from the App itself, connected to an Engine with small models. The pictures of the themes are in colour, the others in grey.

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
| [Chat](../chat/chat.md) | Model picker (Local and Cloud), sending, the context meter, thinking, attachments, @ tools, approvals, chat settings, memory, pin, archive, delete, search, private chat, unloading, charts |
| [Voice call](../chat/voice-call.md) | Talk with a model without typing, talk over an answer, agents during a call |
| [Code](../code/code.md) | Files, editor and terminal of a project, and a model that changes files with your approval |
| [Projects, sources and tasks](../projects/projects.md) | Files, chats, websites and APIs of one piece of work, and what is due |
| [Agents and automations](../agents/agents.md) | Steps that run by themselves, schedules, approvals, runs |
| [Models](../models/models.md) | The model catalogue, installed models, cloud providers, which model does which job |
| [Install a model](../models/install-a-model.md) | Step by step: pick a family, a model and a package, download it, then use it in a chat |
| [Cluaiz Store](../toolkit/toolkit.md) | Models, plugins, skills, connectors (MCP), apps, updates and what is installed |
| [APIs explorer](../apis/apis.md) | The map of the Engine's APIs, sending a real request, documentation and code snippets |
| [Library](../library/library.md) | What the AI made and the files you sent |
| [Settings](../settings/overview.md) | One page per Settings tab: General, Chats & History, Storage, Engine & Models, Inference, Vector Generation, Project Files & Memory, Model Prompts, Security & Access, Notifications, Keyboard Shortcuts, Help |
| [Change the theme](../themes/themes.md) | The 8 themes in colour, accent colours, match system theme, code colours, night light, glow |
| [Text size and layout](../themes/text-and-layout.md) | Font, text size, panel styles, shades, density, zoom, reduce motion, borders, sidebar, tablet and phone widths |
| [Common problems](../help/common-problems.md) | The App cannot connect, no model shows, slow answers, the theme changed and other frequent questions |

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

- Questions and talk: [Discord](https://discord.gg/CYU6X9f7vd)
- Bugs: [open an issue](https://github.com/cluaiz/cluaiz-app/issues/new/choose). Leave out keys and tokens.
