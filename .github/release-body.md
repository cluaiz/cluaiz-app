## Cluaiz App 0.2.0

**[Full release notes, every commit](https://github.com/cluaiz/cluaiz-app/blob/app-v0.2.0/.github/release-notes.md)** · [Changelog](https://github.com/cluaiz/cluaiz-app/blob/main/CHANGELOG.md) · [All commits](https://github.com/cluaiz/cluaiz-app/compare/app-v0.1.0...app-v0.2.0)

### New

**Voice call**
- Talk with a model hands-free in any chat: the App hears when you begin and stop, answers aloud, and marks the word being spoken. Pause, type in between, share a picture of the screen, or take the call over in another window.

**Code**
- The files of a project, an editor, a terminal and the project's chats on one page. A command shows its output as it comes, takes keys, asks before it runs, and is still there after a reload.
- With the Project Code skill the AI reads, writes and checks files of the open project, each step after your approval.

**Agents**
- A canvas for automations: a run up to one step, pinned outputs, notes, and a chat beside it that can build and change the automation.
- Overview, Runs, Approvals and Connections pages, for Personal, one project or all places.

**Store**
- One page for models, plugins, skills, connectors and apps, with pictures and videos, search, filters and what is installed.

**Projects**
- Websites, web pages and APIs as sources that the chats of a project read.
- One Tasks page with a calendar for what automations and agents do.

**Library**
- What an answer makes (pages, drawings, documents, tables, slides) is kept beside the files you sent, with previews.
- CSV and Excel files open as tables, PDF files as pages.

**Chat**
- Screen pictures and short recordings as attachments, charts and diagrams in answers, a menu for agents that work beside the chat.

**Settings**
- Storage shows the used space of every part and lets you choose whether a deleted item goes to the bin.

**UI SDK**
- Packages with the App's own components, and a page that shows each of them.

### Updated

- Developer holds the APIs and the SDK; the Store replaces the Toolkit.
- Six shades for each of the eight themes, and custom themes with a background and a brand colour.
- Every delete asks first and says whether it can be brought back.
- The API pages list 206 CEP methods.

### Fixed

- A sent message is kept when the App closes before the Engine has saved it.
- A chat whose first answer was stopped has a name.
- A long chat that is opened again sends its whole history to the model.
- The App starts an Engine again that ended while the App was open.
- Page full screen covers the taskbar of a maximized window.
- Escape closes only the topmost window.
- A voice call uses the installed speech and chat models when none was chosen in Settings.
- The chat header names the model that answers when none was chosen.
- Voices are no longer offered as chat models, and speech recognition models are shown as transcription.
- A cloud provider's page says when its key is refused.
- The task list in Settings scrolls inside its own box.
- The Load Model button is readable on the light themes.

Found a bug? Open an issue with your OS, the App version and the output of `cluaiz --version`.

## Install

**Engine and App together** (recommended). The Engine installer asks once whether to install the App too; no answer in 30 seconds means yes. `CLUAIZ_APP=0` installs the Engine only.

Linux and macOS:

```sh
curl -fsSL https://cluaiz.com/install.sh | bash
```

Windows (Command Prompt or PowerShell):

```powershell
powershell -c "irm https://cluaiz.com/install.ps1 | iex"
```

The installer picks the App file for your system and checks it against this release's `SHA256SUMS.txt`. It keeps that SHA-256 in `~/.cluaiz/bin/packs/app.txt`, so a rebuilt release with the same version number is installed again.

**App only**: download the file for your system below. On Windows the setup offers to install the Engine when it is missing.

## Files

| File | System |
|---|---|
| `Cluaiz.App_<version>_x64-setup.exe` | Windows x64 (per-user setup, used by the Engine installer) |
| `Cluaiz.App_<version>_x64_en-US.msi` | Windows x64 (MSI, for managed installs) |
| `Cluaiz.App_<version>_universal.dmg` | macOS, Apple Silicon and Intel |
| `Cluaiz.App_<version>_amd64.AppImage` | Linux x64, one file, no root needed (used by the Engine installer) |
| `Cluaiz.App_<version>_amd64.deb` / `Cluaiz.App-<version>-1.x86_64.rpm` | Linux x64 packages (Debian/Ubuntu, Fedora/RHEL) |
| `SHA256SUMS.txt` | The SHA-256 of every file above |

Linux ARM64 has no App build yet; the Engine installs there without it.
