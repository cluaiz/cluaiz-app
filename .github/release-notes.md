## Developer preview

The Cluaiz App is the desktop window for the Cluaiz Engine: chat, the API explorer, the Toolkit, settings and themes. It talks to an Engine on this computer (or one you connect to), so the Engine is needed too.

- This is a pre-release for developers who try it and report bugs. It is not ready for everyday use yet.
- The installers are not code-signed yet. Windows SmartScreen may warn before it runs; the macOS DMG is not notarized.
- Found a bug? Open an issue with your OS, the App version and the output of `cluaiz --version`.

## Install

**Engine and App together** (recommended). The Engine installer asks once whether to install the App too; no answer in 15 seconds means yes. `CLUAIZ_APP=0` installs the Engine only.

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
