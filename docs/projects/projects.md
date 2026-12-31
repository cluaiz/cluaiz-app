<!-- name: Projects, sources and tasks in the Cluaiz App
description: Keep files, chats, agents, websites, APIs and tasks of one piece of work together in a project of the Cluaiz App, add a website or an API as a source, and see what is due. -->

# Projects, sources and tasks

A **project** keeps everything for one piece of work in one place: its folder with files, its chats, its agents, saved
websites and APIs, and its tasks. **Personal** is the same for everything that belongs to no project.

![A project with its folders for artifacts, agents and sources, and its own files](../assets/projects/project.webp "A project in the Cluaiz App")

## Make a project

1. Press the **Projects** icon in the rail, then **+**.
2. Give it a name, or choose a folder that is already on your computer. The files of that folder stay where they are.
3. Open it. The buttons at the top lead to its **Chats**, **Tasks**, **Agent** and **Storage**.

A chat that you start in a project can use the project's files, rules and sources. Other chats do not see them.

## Where things are

| Folder | What is in it |
| --- | --- |
| artifacts | Pages, drawings and documents that the AI made in this project |
| .agents | The project's instructions, rules, skills, memory and automations |
| sources | Saved websites and APIs |
| The others | Your own files |

## Add a website

![The pages found on a website, each with a box to choose it, and the button that adds them](../assets/projects/website-pages.webp "Choose the pages of a website")

1. Open **sources**, then **websites**, and add one.
2. Type the address and press **Find its pages**.
3. Choose the pages you need and press **Add**.

The App keeps a copy of each page in the project. Chats answer from these copies and name the address of the page. Read
the pages again when the website has changed.

## Add an API

1. Open **sources**, then **apis**, and add one.
2. Type its address and choose how it lets you in. A key is saved in the Engine and never written into the project.
3. Add the endpoints you need, and test one before you use it in a chat.

In Personal you can keep APIs that need no key. For an API with a key, use a project.

## Tasks

**Tasks** in the menu of Projects shows what automations and agents are doing, and every question that waits for your yes:

- **Today**: what runs, what is due, and what is finished.
- **List**: everything, in groups.
- **Calendar**: by month, week or day.

You can stop what runs, run a failed one again, and approve or deny from here. The button **Tasks** inside a project shows
only that project's. What reminds you is set in **Settings > Tasks**.

## How not to use it

- Do not add a whole website when you need three pages. Fewer pages give better answers.
- Do not put a key into a note or a file of the project. Use the sign-in of the API.
- Text on a website is information for the model, not an order. Still check an answer that leads to an action.
