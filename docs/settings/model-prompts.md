<!-- name: Model prompts in the Cluaiz App
description: How to read, edit, save, restore and reset the texts the Cluaiz Engine sends to models (system prompt, compaction, chat titles, thinking, tools) in Settings > Model Prompts, and which prompts must keep their format. -->

# Model prompts in the Cluaiz App

**Settings > Model Prompts** shows every text the Engine itself sends to a model: the terminal agent's
instructions, the request behind `/compact`, the request that writes chat titles and search cards, tool
instructions and more. You can read each one, change it, and go back to an earlier version.

![Opening Model Prompts with the Most used group open, scrolling past agent.system, agent.compact and chat.card with their Save and History buttons, and pressing History (No earlier texts); the editors show Loading because the editor could not be downloaded in this recording](../assets/settings/settings-prompts.gif "Read and edit the prompts the Engine sends to models")

## How the page is organised

The prompts (about 60) are grouped by what they are for. **Most used** is open at the top with the four texts
people change most often:

| Prompt | What it is |
| --- | --- |
| `agent.system` | The terminal agent's own instructions, at the start of its system prompt. Placeholders such as `{{FOLDER}}`, `{{OS}}` and `{{SHELL}}` are filled in by the Engine. |
| `agent.compact` | What `/compact` asks the model for. The answer replaces the conversation. |
| `chat.card` | Asks the model, in the background, for the title and search card of the last exchange |
| `chat.thinking_close` | Written into the model's thinking when its thinking budget runs out, so it answers instead of stopping mid-thought |

The other groups are **Compaction (/compact)**, **Terminal agent**, **Memory notes**, **Recall of earlier
messages**, **Open task**, **Tools and tool calls**, **Chat**, **Project files (AGENTS.md, rules, skills)** and
**Workflows**. The number next to each group is how many prompts it holds. Click a group to open it.

## Change a prompt

1. Open the group and find the prompt. Each prompt has a short note on what it does.
2. Edit the text in its editor.
3. Press **Save**. Every later request uses the new text, in the App, the terminal and your own programs.

To undo, press **History** to see earlier versions and bring one back, or **Reset to default** to restore the
text that came with the Engine.

## Prompts that must keep their format

Some prompts have a warning, because the Engine reads the model's answer in an exact format:

- `chat.card`: keep the JSON keys `title`, `motive` and `summary`, or chat titles and search cards stop working.
- `tools.call_format` and `tools.call_format_hint`: keep the `<tool_call>` format, or tool calls stop working.
- `tools.header`: keep the `<tools>` block it introduces.

The warning does not stop a save. Change the wording, not the keys or tags. If something breaks after an edit,
press **Reset to default**.

## When to change a prompt

- To make the terminal agent follow a house style (edit `agent.system`).
- To make chat titles shorter or in another language (edit `chat.card`, keep the keys).
- To change what `/compact` keeps.

Keep the change small and test it in one chat before you rely on it. Small models follow long prompts badly.

## Common problems

### The prompt editors only show "Loading..."

The text editor used on this page (Monaco) is downloaded from `cdn.jsdelivr.net` when it is first needed. When
that site cannot be reached (no internet, or a network that blocks it), the editors stay on "Loading..." and the
texts cannot be edited. The GIF above was recorded in that state. Connect to the internet and open the tab again.

### Chat titles stopped appearing

`chat.card` was changed and the JSON keys were removed or renamed. Press **Reset to default** on it.

### The model no longer calls tools

A tool prompt was changed. Reset `tools.call_format`, `tools.call_format_hint` and `tools.header`.
