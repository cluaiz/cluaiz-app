<!-- name: Toolkit: skills, connectors and plugins in the Cluaiz App
description: How to find, install and use agent skills, MCP connectors and plugins from the Cluaiz Tools registry in the Toolkit of the Cluaiz App. -->

# Toolkit: skills, connectors and plugins in the Cluaiz App

The **Toolkit** (the box icon in the rail) is where you find and install what the Engine can use:

| Section | What it holds |
| --- | --- |
| AI Models | GGUF and ONNX model files, see [Models](../models/models.md) |
| Connectors | MCP servers and bridges: programs that give the model access to files, git, web pages and more |
| Agent Skills | Instructions for a task, for example code review or git work |
| Plugins & Tools | Small programs the model can call, for example Math, Text, Time, Web Search and OCR |

Skills, connectors and plugins come from the public [Cluaiz Tools](https://github.com/cluaiz/cluaiz-tools)
registry.

## The Toolkit Hub

![Opening the Toolkit and its hub with the four sections AI Models, Connectors, Agent Skills and Plugins & Tools](../assets/toolkit/toolkit-hub.gif "The Toolkit hub")

**Toolkit Hub** (top left) shows the four sections and how many items each one has. Click a section to open
it. Each section has **Browse** (what you can install) and **Installed** (what you have).

## Agent skills

![Opening Agent Skills and the details of one skill with its install button](../assets/toolkit/toolkit-skills.gif "Agent skills")

A skill is a set of instructions the model follows for one kind of task. Each card says what the skill does
and when to use it, for example "Learn Cluaiz Guide: explains what Cluaiz is and how to use it". Open a card
for its details and the install button.

## Connectors

![Scrolling the Connectors list of MCP servers, with notes such as Needs Node or Needs uv](../assets/toolkit/toolkit-connectors.gif "MCP connectors")

Connectors are MCP servers. Many need another program on your computer: the card says so, for example
"Needs Node" or "Needs uv". Install that program first, or the connector will not start.

## Install a plugin

![Opening Plugins & Tools, choosing the Math plugin and pressing Install](../assets/toolkit/toolkit-install-plugin.gif "Install a plugin")

1. Open **Plugins & Tools**.
2. Click a plugin, for example **Math**.
3. Press **Install**.

The plugin is then listed under **Installed**, and you can use it in chat with **@** or the **+** menu (see
[Tools with @](../chat/chat.md#tools-with--and-the--menu)).

## Mistakes and limits

- Installing a tool lets the model use it. Read what a tool does and which permissions it asks for before you
  install it. Sensitive permissions are asked at install time.
- Whether a tool asks before each run depends on [Security & Access](../settings/security.md) and on the
  chat's [approvals](../chat/chat.md#approvals).
- Small models do not always call tools well. If a tool is ignored, try a larger model or name the tool with @.
- Tools that use the internet (for example Web Search) need a connection; some work better with a free key, as
  their card says.
