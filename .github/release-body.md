## Cluaiz App 0.1.0 (pre-release)

**[Full release notes, every commit](https://github.com/cluaiz/cluaiz-app/blob/app-v0.1.0/.github/release-notes.md)** · [Changelog](https://github.com/cluaiz/cluaiz-app/blob/main/CHANGELOG.md) · [All commits](https://github.com/cluaiz/cluaiz-app/commits/app-v0.1.0)

### Included

**Chat**
- Chat with any installed model or a connected cloud model; answers stream with speed, time to first token and token count.
- `@` adds a skill, plugin or connector to a message; images, files and voice input; voice replies.
- Context panel shows what fills the context window; a chat can be compacted into a summary, by hand or at 80% context.

**APIs**
- Map of the Engine's HTTP routes and CEP methods: edit a request, send it to your own Engine, read the raw reply, with code snippets and docs beside it.

**Toolkit**
- Model catalogue from cluaiz.com with each family's README, download and installed models.
- Agent skills, connectors (MCP servers) and plugins from Cluaiz Tools.

**Workspace**
- Project files with a code editor that works offline, notebook, library of documents and notes.

**Settings**
- Engine and model slots, inference options, embedding model placement, memory, the prompts sent to models, security and API tokens, notifications and shortcuts; a Model default button for sampler sliders.

**Themes and layout**
- 8 themes (4 dark, 4 light), 4 panel styles, accent colours, fonts, text size, code colours and night light.
- Works from a 300 px wide window: one pane on phones, sidebar drawer on tablets.

**Desktop and Engine**
- Windows (.exe, .msi), Linux (.deb, .rpm, AppImage) and macOS (.dmg); `cluaiz-app --web` serves the same UI in a browser.
- Finds a running Engine or starts `cluaiz serve`; offers the official Engine install when it is missing.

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
