<!-- name: Cluaiz App settings
description: How to open Settings in the Cluaiz App, what each of the 14 settings tabs is for, which settings are saved in the Engine and which in the App, and what to do when Settings says the Engine is offline. -->

# Cluaiz App settings

This page explains how to open Settings in the Cluaiz App, what each settings tab is for, and where each setting
is saved. Every tab has its own page with every setting, what it does, which value to choose and what to avoid.

## Open and close Settings

![Opening Settings with the gear at the bottom of the icon rail, moving between tabs and closing it again](../assets/settings/settings-open.gif "Open Settings in the Cluaiz App")

1. Click the **gear** at the bottom of the icon rail on the left, or press **Ctrl + ,**.
2. Click a tab in the menu on the left. The page on the right shows that tab.
3. Close Settings with the **X** at the top or with **Esc**. When a menu is open, the first **Esc** closes only
   the menu.

On a phone-width window Settings first shows only the menu. Tap a tab to open it and **Back** to return to the
menu.

## The tabs

| Tab | What you set there | Page |
| --- | --- | --- |
| General | Start with the computer, how the App reaches the Engine, temporary files | [General](general.md) |
| Chats & History | How many chats are kept, model memory on disk, archive and automatic cleanup | [Chats and history](chats-history.md) |
| Storage | What uses the disk, S3 storage for files, a database for chats | [Storage](storage.md) |
| Engine & Models | Which model does which job, lazy loading, memory buffers, background tasks, updates | [Engine and models](engine-models.md) |
| LLM Inference Configuration | GPU layers, context window, samplers, thinking default, ONNX options | [Inference](inference.md) |
| Vector Generation | Where embedding models fit in memory | [Vector generation](vector.md) |
| Project Files & Memory | The project folder, its AGENTS.md, rules, skills and memory facts | [Project files and memory](project-memory.md) |
| Model Prompts | The texts the Engine sends to models | [Model prompts](model-prompts.md) |
| Security & Access | When tools must ask you, API keys, privacy, audit log | [Security and access](security.md) |
| Theme | Themes, colours, text size, layout | [Change the theme](../themes/themes.md) and [Text size and layout](../themes/text-and-layout.md) |
| Notifications | Desktop notifications and sounds | [Notifications](notifications.md) |
| Tasks | Reminders, quiet hours and the calendar | [Tasks](../projects/projects.md#tasks) |
| Keyboard Shortcuts | Change the App's shortcut keys | [Keyboard shortcuts](shortcuts.md) |
| Help & Feedback | Documentation, bug reports, community | [Help and feedback](help.md) |

## Where settings are saved

Some settings are saved in the **Engine** and some in the **App**. This matters when you use the Engine from
more than one place.

- **Saved in the Engine**: General (port, host, cleanup policy), model memory in Chats & History, Engine &
  Models, LLM Inference Configuration, Project Files & Memory, Model Prompts and Security & Access. These also
  apply to the terminal (`cluaiz chat`) and to your own programs that use the same Engine. They need the Engine
  to be running; while it is offline these tabs show a warning and cannot be saved.
- **Saved in the App on this device**: Theme, Notifications, Keyboard Shortcuts, the connection protocol, and the
  chat history and cleanup choices in Chats & History. Another browser or another computer keeps its own copy.

A label "The Engine does not use this setting yet, so changing it does nothing." appears under some switches.
It is true: those switches are saved but have no effect in this version. They are listed on each tab's page.

## Common problems

### Settings says "Cluaiz Engine is Offline"

The tabs that are saved in the Engine need a running Engine. The page offers **Start Engine**,
**Change Port**, **Retry Connection** and **Enter Token**:

1. Make sure the Engine is running. In a terminal, `cluaiz status` tells you; `cluaiz serve` starts it.
2. If the Engine runs on another port, press **Change Port** and type that port.
3. If the Engine asks for an API key (authentication is on), press **Enter Token** and paste a key.
4. Press **Retry Connection**.

See also [Install and first start](../get-started/install.md).

### A setting does not change anything

Check for the line "The Engine does not use this setting yet". If it is there, the setting has no effect in
this version. Load-time model settings (context window, GPU layers and the like) apply the next time the model
loads; the Engine reloads it by itself on the next message.

### My settings are different in the terminal and in the App

Theme, notifications and shortcuts are App-only. Model and inference settings are shared through the Engine.
If you changed one in the terminal while the App was open, close and open Settings again to read the new value.
