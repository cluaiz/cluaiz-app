<!-- name: Code in the Cluaiz App
description: The Code page of the Cluaiz App: open a project folder, edit its files, run commands in the terminal with approval, and let a model change files with the Project Code skill. -->

# Code

The **Code** page shows the files of one project, an editor, a terminal and the chats of that project side by side.

![The Code page: the files of a project on the left, a Python file in the editor, the terminal with the output of the script, and the chat on the right](../assets/code/code.webp "The Code page")

## Open a project

1. Press the **Code** icon in the rail.
2. Choose a project from **Recent Projects**, or press **Open Folder...** and choose a folder on your computer.
3. Click a file in the tree to open it. Each file has its own tab.

The folder becomes a project of the Engine, so the same project also stands under [Projects](../projects/projects.md).

## Edit files

- The buttons above the tree make a new file or folder, search, close all folders, and read the folder again.
- Right-click a file for more, for example **Copy Path**.
- The line under the editor has the language, the spaces of a tab and the line wrap.

## Use the terminal

Press **Ctrl + `** to open the terminal.

1. The first time, press **Allow command lines**. They are off until you allow them.
2. Type a command and press Enter.
3. Approve the command. The program then runs in the folder of the project and its output appears while it works.

You can answer a program that asks something, and stop it with **Ctrl + C**. A command that is still running after one
hour is ended. When commands ask is set in [Security & Access](../settings/security.md).

## Let the AI change files

The AI changes files with the skill **Project Code** from the [Cluaiz Store](../toolkit/toolkit.md). Without it, the chat
answers questions about the code and offers the skill.

1. Install **Project Code**.
2. Write in the chat at the right what you want, for example "Create a script that prints the total of all lamps in
   sales.csv".
3. Read the card that asks for approval: it shows the file and its new text. Approve or reject it.
4. Open the changed file, and run it in the terminal.

## How not to use it

- Do not take "the script is correct" from a model as proof. Run it and read the output.
- Do not approve a command that you do not understand. Ask the model what it does first.
- A small model reads a small file well and loses the thread in a big one. Name the file and the place you mean.

## Common problems

| Problem | What to do |
| --- | --- |
| A file made in another program is missing | Press the button that reads the folder again |
| The terminal does not take a command | Look for a card that waits for your approval |
| The connection is lost during a command | The terminal connects again and goes on with the same command |
