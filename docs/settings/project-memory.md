<!-- name: Project files and memory in the Cluaiz App
description: How Settings > Project Files & Memory in the Cluaiz App shows the project folder, its AGENTS.md instructions, rules, workflows and skills, and how to save, edit and forget project memory facts that every chat reads. -->

# Project files and memory in the Cluaiz App

**Settings > Project Files & Memory** shows the folder the Engine works in (the project) and the files in it
that every chat reads: instructions (AGENTS.md), rules, workflows, skills and memory facts. You can add, change
and forget memory facts here.

![Typing a fact name and the fact "The weekly report is due on Friday.", saving it, then forgetting it again](../assets/settings/settings-project.gif "Save and forget a project memory fact")

## Project folder

The first line shows the project folder, for example `Project folder: C:\Users\you\projects\shop`. The Engine
reads the files below from this folder.

## Instructions, Rules, Workflows and Skills

When the project has them, the tab lists them in groups:

- **Instructions**: the project's AGENTS.md files, with their size in characters. The model reads them at the
  start of every chat in this project.
- **Rules**, **Workflows** and **Skills**: files in the project's `.agents` folder. Rules are standing instructions,
  workflows describe a fixed series of steps, and skills are instructions the model loads when a task needs them.

The tab lists them so you can see what the model is told. Edit the files themselves in your editor. A long
AGENTS.md uses part of the model's context in every chat, so keep it short.

## Project Memory Facts

Facts are short notes every chat in this project reads, for example "The weekly report is due on Friday". Each
fact is a file in the project's `.agents/memory` folder.

### Save a fact

1. Under **Remember a fact**, type a short name, for example `report-day`.
2. Type the fact in one or two sentences (up to 2,000 characters).
3. Press **Save fact**.

If other facts may be about the same thing, the App says so and names them. Edit one of those instead of adding
a second fact that says something else.

### Edit or forget a fact

- **Edit** puts the fact back in the form. Change the text and save; the name stays.
- **Forget** asks first, then deletes the fact's file. Chats in this project no longer read it.

## What not to do

- Do not save secrets (passwords, keys) as facts. Every chat reads them, and they are plain files.
- Keep facts true and current. A wrong fact misleads every chat in the project.

## Common problems

### The tab says it cannot read the project

The Engine is offline or the project folder is missing. Start the Engine and open the tab again.

### The model ignores a fact

Small models do not always use every fact. Keep facts short and specific, and ask about them directly in the chat.
