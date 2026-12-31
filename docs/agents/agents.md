<!-- name: Agents and automations in the Cluaiz App
description: Build work that runs by itself in the Cluaiz App: steps on a canvas, schedules and other starts, approvals, runs with their logs, helper agents and saved connections. -->

# Agents and automations

An **automation** is a list of steps that runs by itself: every morning, when a file arrives, or when you press Run. A step
can read a file, ask a model, call a tool, wait for your yes, or save a result.

![The editor of an automation: the list of nodes on the left and the steps of a monthly report on the canvas](../assets/agents/automation-editor.webp "An automation in the editor")

The picture shows a monthly report: the schedule starts it, the first step reads a table, the second asks the model for a
text, the third waits for a yes, and the last writes the file.

## The pages

Press the **Agents** icon in the rail.

| Page | What it shows |
| --- | --- |
| Overview | What waits for you, what failed, what runs, and what comes next |
| Automations | All automations, with their switch |
| Used in chat | Automations that your chats can start |
| Helper agents | Agents that belong to one chat |
| Runs | Every time an automation ran, with its steps, results and errors |
| Approvals | Questions that wait for your yes, and earlier ones |
| Connections | Saved keys for other services |

The tab **Chat** beside the menu has the chats of this section.

## Make an automation

1. Press **New** on the Overview.
2. Choose where it belongs: **Personal** or one project. It works with the files of that place.
3. Add a start: by hand, a schedule, a fixed interval, a webhook, a new or changed file, or another automation.
4. Click a node in the list, or drag it onto the canvas. Double-click a step to fill in its fields.
5. Press **Run** to try it and read the result of each step under **Logs**.
6. Press **Save**. It starts by itself while its switch is **On**.

You can also describe in the **Chat** tab of the editor what should happen, and let the model write the steps. Read them
before you save.

## Approvals

Put an approval before each step that sends, deletes or overwrites something. The run stops there and shows you what it
is about to use. **Approve** goes on, **Deny** ends it. A question stays open for a limited time, which is shown on its card.

## When a run fails

Open it under **Runs**. The failed step has the reason in red. Correct the step and run it again.

"The model stayed busy" means that another chat or run used the model the whole time. Run it again later, or give the
step another model.

## How not to use it

- Do not switch on an automation that you never ran by hand.
- Do not write a key or password into a step. Save it under **Connections** and choose it there.
- The computer must be on and the Engine must run at the time of a schedule.
