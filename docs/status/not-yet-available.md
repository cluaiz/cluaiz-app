<!-- name: Not available yet in the Cluaiz App
description: Which Cluaiz App screens exist in the code but are hidden or unfinished in this build: automation workflows, the code workspace and the notebook. -->

# Not available yet in the Cluaiz App

Some parts of the App are written but switched off in the current build, so you cannot open them from the
App. They are listed here so you know they are coming and do not search for them.

## Automation (workflows)

Automation lets you build **workflows**: steps on a canvas that run on their own, plus **agents** (tools your
chats can call), a list of **runs** and an **Approvals** list. Its dashboard shows active workflows, runs in
the last 24 hours, the success rate and failures, with buttons **Create workflow**, **New agent** and
**Import** (a `.yaml` or `.json` flow file).

![Preview of the hidden Automation screen with Dashboard, Workflows, Agents, Runs and Approvals](../assets/status/automation-preview.gif "Automation preview, not in this build")

This preview was recorded by opening the screen from the development tools; you cannot open it from the App
yet. In this build the Automation icon is hidden from the rail and its address opens the chat instead. The Engine
side of workflows is separate: the [APIs](../apis/apis.md) explorer lists the Engine's Automation group (flows,
triggers and runs), and you can call those from there.

## Code workspace and "Ask AI" on a selection

The App has a code editor (the **workspace**) that opens next to the chat. In it you can select lines of code
and choose **Ask AI** (or **Ask AI with Selection**, Ctrl + Shift + A, in the editor's right-click menu) to send
that selection to the chat. "Ask AI" on a selection exists only in this project editor, not in the chat or the
API explorer.

In this build the code workspace is hidden: the rail button, the launcher item, "Open in Workspace Editor" on
code blocks and the project cards do not appear, and nothing opens it. The chat is for chat and tool calls for
now.

## Notebook

A notebook view (pages and books of notes) is also in the code. It is hidden from the rail in this build.
