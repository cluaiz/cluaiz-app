# Code

The Code page (`/code`): the files of one project, an editor, a terminal and the chats of that project side by side.
The project and its folder come from the Engine; the page never opens a folder the Engine does not list as a project.

| Part | File |
|---|---|
| Page, file tree and editor | `components/CodePage.tsx`, `WorkspaceFileTree.tsx`, `EditorGroups.tsx`, `WorkspaceEditorPane.tsx` |
| Chats of the project | `components/CodeChat.tsx`; what is sent with a request: `../chat/utils/codeRequest.ts` |
| Terminal | `components/WorkspaceTerminal.tsx`, `hooks/useTerminalExecution.ts`, `hooks/terminalTasks.ts`, `hooks/terminalShell.ts` |

## Decisions

- **A terminal line is an Engine task, not a shell in the App.** `system.exec` starts it with `background` and
  `interactive`, `tasks.get` brings the output, `system.terminal_input` sends keys and `tasks.cancel` ends the
  program and all it started. The App therefore works the same in a browser and on another computer, and the Engine
  asks for approval of each command. A page that is loaded again finds its running command by the saved task id.
- **Command lines are off until the owner of the Engine allows them** (`exec.allow_shell`). The terminal shows one
  button for it. The button changes only that setting; approval of each command stays as it was.
- **The AI changes files with an installed skill.** `project-code` is used when it is installed and on, else
  `code-interpreter`. With neither, the chat says so, links to the Store, and the model is told not to claim that it
  saved a file. When the list of tools cannot be read, the request goes out as with `code-interpreter`.
- **A request waits for the files that are being saved**, so the AI reads what the editor shows.

## Tested

Browser on Linux with the real Engine 0.4.0 (2026-12-31): switched-off command lines and the button, approval, output
while a command runs, an answer typed into a program, Ctrl+C, a reload during a command, the terminal at 390 px.
Qwen3 4B with `project-code` made a file, read it back, and asked before each of the two calls.

Unit tests: `test/code_send.test.ts`, `test/code_terminal_recovery.test.cjs`, `test/recent_workspaces.test.cjs`.

## Failure and recovery

| What happens | What to do |
|---|---|
| A file made outside the App does not appear in the browser | Sync button of the file tree; the desktop App watches the folder |
| The connection is lost during a command | The terminal asks the Engine again and goes on; the command is never started twice |
| A command still runs after one hour | The Engine ends it |

## Pending

| Item | State |
|---|---|
| The terminal's browser run on Windows and macOS | Run on Linux; the Engine's own command tests run on all three systems |
| Building a whole project and repairing its errors by the AI | Not proven |
