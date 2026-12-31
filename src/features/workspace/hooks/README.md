# Hooks of the terminal (`src/features/workspace/hooks/`)

What the terminal of the Code page does behind its view (`../components/WorkspaceTerminal.tsx`).

| File | What it does |
|---|---|
| `useTerminalHost.ts` | Reads the system and the folder of the connected Engine; an answer that comes too late is dropped |
| `useTerminalExecution.ts` | Runs one command of a tab: approval, output, end, and finding it again after a reload |
| `terminalTasks.ts` | The Engine task of a command: start, watch, send keys, stop, and its saved id for each tab |
| `terminalShell.ts` | Whether command lines are allowed (`exec.allow_shell`), and the button that allows them |
| `terminalInput.ts` | Turns typed and pasted text into one line without control sequences |
| `terminalPaths.ts` | `cd`, completion with Tab, and how a folder is written for the shell of the Engine's system |

## Decisions

| Decision | Why | Alternative not taken |
|---|---|---|
| A command is a task of the Engine (`system.exec` with `background` and `interactive`) | It works in a browser and on another computer, and goes on during a reload | A shell started by the App |
| Keys go through `system.terminal_input`, Ctrl+C through `tasks.cancel` | A program can ask something, and is ended with all it started | Output only |
| An approved command is sent once more with the same content | Approval belongs to exactly that command | Asking for a class of commands |
| `cd` changes only the tab | The working folder of the Engine is shared by all chats | `workspace.set` |

## Tested

`test/code_terminal_recovery.test.cjs` (start, reload, lost connection, stop) and `test/cep_execution.test.cjs` (paths,
errors, history). The browser run with a real Engine is in [the README of Code](../README.md#tested).
