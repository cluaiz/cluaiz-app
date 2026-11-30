<!-- name: Install the Cluaiz App and ask your first question
description: Install the Cluaiz Engine and App with one command on Windows, macOS or Linux, open the App, connect it to the Engine, get a model and ask a first question, and fix "Cluaiz Engine is offline". -->

# Install the Cluaiz App and ask your first question

This page takes you from nothing installed to your first answer.

## 1. Install the Engine and the App

The App does not run models by itself. It is a window for the **Cluaiz Engine**, a program that runs the
models on your computer. One installer sets up both.

**Windows** (PowerShell):

```powershell
irm https://cluaiz.com/install.ps1 | iex
```

**macOS and Linux** (terminal):

```sh
curl -fsSL https://cluaiz.com/install.sh | bash
```

At the start the installer asks one question:

```text
  Also install the Cluaiz App? [Y/n]
```

- Press **Enter** or **Y**, or do nothing: after 30 seconds the answer is yes and the App is installed too.
- Press **n** to install only the Engine.
- To decide without the question, set `CLUAIZ_APP=1` (App too) or `CLUAIZ_APP=0` (Engine only) before you run
  the installer.

What you get:

| System | The App |
| --- | --- |
| Windows | Installed with its setup program. Open **Cluaiz App** from the Start menu, or run `cluaiz-app` in a new terminal. |
| macOS | The DMG is copied into Applications. The v0.1.0 DMG is not signed, so macOS may warn you the first time. |
| Linux x64 | An AppImage saved as `~/.cluaiz/bin/cluaiz-app`. Run `cluaiz-app`. |
| Linux ARM64 | No App build yet. Use the Engine from the terminal. |

You can also download an installer yourself from the
[App releases page](https://github.com/cluaiz/cluaiz-app/releases).

Note: the App is in development. Until its pre-release is published, some of this may change.

## 2. Open the App

```sh
cluaiz-app            # opens the desktop window
cluaiz-app --web      # opens the same App in your web browser instead
```

When the App starts, it looks for a running Engine on this computer:

- **Engine running**: the App connects to it. An Engine you started yourself keeps running when you close
  the App.
- **Engine installed but not running**: the App starts it for you (`cluaiz serve`).
- **Engine not installed**: the App shows a screen called **Install the Cluaiz Engine** with the official
  install command, and two buttons:
  - **Install for me** runs that command for you.
  - **Check again** looks again, for example after you installed the Engine in another terminal.

While it looks, the screen says "Checking the Engine...". There is no GIF of this screen: it only appears in
the installed App, and the GIFs in this guide were recorded from a development build.

In browser mode (`--web`) the page talks to the Engine on the computer where the browser runs. If you open the App
of a server through an SSH tunnel and your own computer also runs an Engine, the page shows your own Engine, not the
server's. Forward the server's Engine port to the same port number, or stop your own Engine first.

In browser mode (`--web`) the App may ask for the Engine's session token. The Engine keeps it in the file
`session.token` in its home folder (`~/.cluaiz` unless you changed it). Do not share it: anyone with the token can use your Engine.

## 3. The first screen

![Moving over the icon rail on the left: New Chat, Search & Chats, Library, APIs, Toolkit and Settings at the bottom](../assets/chat/chat-tour.gif "The icon rail of the Cluaiz App")

You land on an empty chat that says "Hello there" (or a greeting for the time of day). The icon rail on the
left opens every part of the App. [Chat](../chat/chat.md) explains each icon.

## 4. Get a model

If the model name at the top of the chat is empty, no model is installed yet.

1. Open **Toolkit** (the box icon) and then **AI Models**.
2. In **Browse**, pick a small model family (for example Qwen) and download a small size.
3. Come back to the chat and pick the model at the top.

[Install a model](../models/install-a-model.md) shows every step with a GIF.

## 5. Ask your first question

![Typing a question in the chat box, pressing Enter and the answer streaming in, with tokens per second and time to first token under it](../assets/chat/chat-send.gif "Send a message and get an answer")

Type in the box and press **Enter**. The first answer is slower because the model loads into memory first.

## Common problems

### Cluaiz Engine is offline: the App cannot reach the Engine

![The App when the Engine is not reachable: the input says Cluaiz Engine is offline, the model menu says Models unavailable and the chat list offers Try again](../assets/get-started/start-engine-offline.gif "What the App shows when it cannot connect to the Engine")

If the Engine stops, or the App looks at the wrong port, the App shows it in several places: the input box
says "Cluaiz Engine is offline...", a notice "Cluaiz Engine is Offline" appears in the corner, the model menu
says "Models unavailable" and the chat list says the chat history could not be read from the Engine, with
**Try again**. What to check:

- Is the Engine running? In a terminal, `cluaiz serve` starts it.
- Which port does it use? [Settings > General](../settings/general.md) shows the address the App talks to, for
  example `http://127.0.0.1:8011`. The Engine's own default port is used unless you changed it.
- A firewall or another program on the same port can block the connection.

### Mistakes to avoid

- Do not close the terminal that runs `cluaiz serve` if you started the Engine by hand: closing it stops the
  Engine, and the App loses its connection.
- Do not install the largest model first. A model that does not fit in memory loads slowly or fails.
- Do not post your session token or API keys in screenshots or issues.
