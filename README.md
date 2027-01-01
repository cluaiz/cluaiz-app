<p align="center">
  <img src="public/logo/logo.png" alt="Cluaiz App" width="30%">
</p>

<h3 align="center">
Chat, voice calls, projects, code, agents and automations with your own models or a cloud model, in a desktop window or a local browser.</h3>

</br>
<p align="center">
  <img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg?style=for-the-badge" alt="License">
  <img src="https://img.shields.io/badge/Built_with-Tauri_%26_React-24c8db?style=for-the-badge" alt="Tauri and React">
  <img src="https://img.shields.io/badge/Platform-Win_|_Mac_|_Linux-lightgrey?style=for-the-badge" alt="Platform">
</p>

<p align="center">
  <a href="https://cluaiz.com"><b>Website</b></a> &nbsp;|&nbsp;
  <a href="https://github.com/cluaiz/cluaiz"><b>Engine</b></a> &nbsp;|&nbsp;
  <a href="https://github.com/cluaiz/cluaiz-tools"><b>Tools</b></a> &nbsp;|&nbsp;
  <a href="https://discord.gg/CYU6X9f7vd"><b>Discord</b></a>
</p>

<p align="center">
  <video src="https://github.com/user-attachments/assets/8e32aad4-82da-4ca2-8698-4188d33c0037" controls width="100%"></video>
</p>

<p align="center">
  <img src=".github/media/cluaiz-app-tour-v2.gif" alt="Cluaiz App tour: the launch logo and the eight built-in themes, Qwen3 4B running locally on a laptop GPU answering with a picnic checklist, Gemini 3.1 Flash Lite in the cloud reading a Wikipedia page with the browser tool, the Library with filters, the API map with a live call, and every Settings tab. Screen recordings from 30 November 2026, default theme, real models; waiting time sped up, up to 50x while the local model works." title="Cluaiz App tour" width="100%">
</p>

## About the Cluaiz App

The [Cluaiz Engine](https://github.com/cluaiz/cluaiz) runs and serves the models. The App is the window you
use it from: chats, models, tools, the Engine's APIs and every setting.

The App does not run models itself. It talks to a running Cluaiz Engine, so a model is loaded once and shared by the
App, the terminal and your own programs at the same time.

## What you can do in it

### Chat

Talk to any model installed in the Engine, or to a cloud model you connected. Answers stream in, and each one
shows its speed (tokens per second), the time to the first token and the token count. Type `@` to add a skill,
plugin or connector to the message; the list opens where you typed. Attach files, a picture of the screen or a short
recording. Charts, number cards and diagrams are drawn inside the answer.

The context panel under the input shows what fills the model's context window (messages, system prompt, tools)
and when the chat will be compacted. For a cloud model it uses the size saved for that model; for a local
model it shows the size the Engine loaded.

### Voice call

Talk with a model hands-free in any chat. The App hears when you begin and stop, answers aloud and marks the word being
spoken. You can pause, type in between, share a picture of the screen, or take the call over in another window.

### Projects and tasks

A project keeps its files, its chats, its rules and its sources: websites whose pages are copied as text, and outside
APIs. Chats of the project read them. The Tasks page puts what automations and agents do, and everything that waits for
your yes, into one list and one calendar.

### Code

The files of a project, an editor, a terminal and the project's chats on one page. A command shows its output as it
comes, takes keys, asks before it runs and is still there after a reload. With the Project Code skill the AI reads,
writes and checks files of the open project, each step after your approval.

### Agents and automations

Build an automation on a canvas: a trigger (by hand, a schedule, a webhook, a changed file), then steps that ask a
model, call a tool, or wait for your approval. Run it up to one step, look at what went in and came out, or ask the chat
beside the canvas to build it. Runs, Approvals and Connections have their own pages.

### Library

What an answer makes (pages, drawings, documents, tables, slides) is kept with its versions beside the files you sent.
CSV and Excel files open as tables, PDF files as pages.

### Developer

A map of the Engine's HTTP routes and its 206 CEP methods, grouped by what they do. Open any of them, edit the
request, press Send and read the raw reply from your own Engine. Code snippets and documentation sit next to
each one. The SDK has a page that shows each of the App's own components, ready to use in your extension.

### Cluaiz Store

| Tab | What is there |
| :--- | :--- |
| Models | Local: the model catalogue from cluaiz.com with each family's README. Cloud: providers you connect with your own key |
| Plugins | Small programs a model can call |
| Skills | Ways of working from [Cluaiz Tools](https://github.com/cluaiz/cluaiz-tools) |
| Connectors | MCP servers and bridges |
| Apps | Workspaces made with the Cluaiz SDK |
| Installed | Everything you have, in one place |

### Settings

Engine and model slots, llama.cpp and ONNX inference options, where embedding models fit in memory, the storage that
every part uses, chats in files or in your own database, project files and memory,
the prompts the Engine sends to models, security and API tokens, notifications and shortcuts.

### Themes and layout

8 themes (4 dark, 4 light), 4 panel styles (Flat, Floating, Islands, Bordered), accent
colours, fonts, text size, code colours and a night light. The layout works from a 300 px wide window: phones
get one pane at a time with a Back bar, tablets get the sidebar as a drawer, and the desktop layout stays as
it is.

## Install the App

New to the App? The [user guide](docs/get-started/overview.md) explains the screens and settings, with a short GIF for each.

The Engine installer installs the App too. It asks once at the start; no answer in 30 seconds means yes, and
`CLUAIZ_APP=0` installs the Engine only. It picks the App file for the system (Windows setup, macOS DMG into
Applications, Linux x64 AppImage as `~/.cluaiz/bin/cluaiz-app`), checks it against the App release's
`SHA256SUMS.txt` and keeps that hash in `~/.cluaiz/bin/packs/app.txt`, so a rebuilt release with the same version
is installed again. Linux ARM64 has no App build yet.

Or choose an installer from [App Releases](https://github.com/cluaiz/cluaiz-app/releases).

| System | Install and launch |
| --- | --- |
| Windows | Run the `.exe` or `.msi` installer. Setup adds the command to PATH by default. When the Engine is not installed yet, the `.exe` setup asks whether to install the latest Engine release for this computer; answering No is fine, the App asks again on start. Open **Cluaiz App** from Start or open a new terminal and run `cluaiz-app`. For managed MSI installs, set `CLUAIZADDTOPATH=0` to skip the machine PATH entry. |
| Linux | Install the `.deb` with `sudo apt install ./<file>.deb` or the `.rpm` with `sudo dnf install ./<file>.rpm`. Open the desktop entry or run `cluaiz-app`. |
| Linux AppImage | Make the download executable with `chmod +x ./<file>.AppImage`, then run it by path. Pass the same launcher flags after the filename. |
| macOS | Open the `.dmg`, drag the App into Applications and open it from there. To use flags, run the executable inside the App bundle at `/Applications/cluaiz App.app/Contents/MacOS/cluaiz-app` with the path quoted. The DMG is unsigned and has not been notarized. |

## Open a window or use a browser

```sh
cluaiz-app
cluaiz-app --web
cluaiz-app --web --port 1420 --no-open
```

The first command opens the desktop window. With `--web`, the same executable serves the bundled UI
on `127.0.0.1` and opens your browser. It prints the final URL if it needs to move to the next free
port. Port 8000 and the configured Engine port are reserved. With `--no-open` you can open the URL
yourself. Press Ctrl+C to stop the web launcher. Node is needed to build the UI from source.

`http://127.0.0.1:<port>` and `http://localhost:<port>` both open it; any other host name is refused. The page in
the browser talks to the Engine on the browser's own computer, at the Engine port the launcher reports (8000 by
default). To use the App of another machine through an SSH tunnel, forward its Engine port to the same port number
on your computer as well; if your computer already runs an Engine on that port, the page reaches yours instead. On
a Linux server without a desktop, the AppImage also needs `libgbm1`, `libgl1` and `libegl1`
(`sudo apt-get install libgbm1 libgl1 libegl1`; seen on Ubuntu 24.04, 2026-11-29).

In an interactive Windows Command Prompt, use `start "" /wait /b cluaiz-app --web`
to keep the prompt waiting for the web launcher. Desktop shortcuts open the App window directly.

## How the App finds and starts the Engine

The launcher checks for a running Cluaiz Engine on loopback. It reads the port from `CLUAIZ_PORT`
when set, then from the Engine's saved configuration, and otherwise uses the Engine default.
The executable lookup checks `CLUAIZ_HOME/bin` when set. Otherwise it looks for a workspace install
and then `~/.cluaiz/bin`. If the Engine is installed and offline, the App starts `cluaiz serve`.
An Engine you started yourself keeps running when the App quits.

If the Engine is missing, the App shows the official install command and runs it only when you
choose **Install for me**. If you install in a separate terminal, use **Check again**. The launcher
uses the Engine's existing authentication. In browser mode, enter the Engine session token when prompted.

## Run it from source

You need **Node.js 24**, **Rust** (stable), the
[Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS, and the
[Cluaiz Engine](https://github.com/cluaiz/cluaiz#quick-start). Checkout the Engine source beside the App
for API documentation generation, or set `CLUAIZ_ENGINE_SOURCE` to that checkout.

```bash
git clone https://github.com/cluaiz/cluaiz-app
cd cluaiz-app
npm install
npm run build:extensions   # builds the SDK packages that the App imports

npm run dev:desktop     # the desktop App, with hot reload
npm run dev:web         # the same screens in a browser, over HTTP
npm run build:desktop   # an installer for this OS
```

## Architecture

| Layer | Path | Responsibility |
| :--- | :--- | :--- |
| Native core (Rust, Tauri v2) | [`app/src-tauri/`](app/src-tauri/) | Window, Engine start and stop, native pipe transport, file access |
| Runtime bridge | [`src/core/`](src/core/) | Calls into the native core, Engine health |
| API contracts | [`src/api/`](src/api/) | Typed adapters for the Engine's HTTP routes and CEP methods |
| State | [`src/store/`](src/store/) | Zustand stores: chats, models, engine, layout |
| UI building blocks | [`src/components/`](src/components/) | Shared components, the app shell, file previews |
| Features | [`src/features/`](src/features/) | Chat, voice, code, projects, tasks, agents, store, API explorer, library, settings, extensions |
| Extension SDK | [`packages/`](packages/) | `@cluaiz/extension-sdk` and `@cluaiz/extension-devkit` for local UI packages |

The full guide, with the rules every change follows, is [ARCHITECTURE_GUIDE.md](ARCHITECTURE_GUIDE.md). Every folder
is listed in [Files.md](Files.md).

## Community

- **Found a bug, or something is missing?** [Open an issue](https://github.com/cluaiz/cluaiz-app/issues/new/choose).
- **Want to talk or help?** Join the [Discord](https://discord.gg/CYU6X9f7vd).
- **Found a security problem?** Report it privately, as [SECURITY.md](SECURITY.md) describes.

How to contribute: [CONTRIBUTING.md](CONTRIBUTING.md).

## License

The Cluaiz App is released under the [Apache License 2.0](LICENSE).
