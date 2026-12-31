# Changelog

Every Cluaiz App release, newest first. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2027-01-01

871 commits. [Release page](https://github.com/cluaiz/cluaiz-app/releases/tag/app-v0.2.0) · [Release notes](https://github.com/cluaiz/cluaiz-app/blob/app-v0.2.0/.github/release-notes.md) · [All commits](https://github.com/cluaiz/cluaiz-app/compare/app-v0.1.0...app-v0.2.0)

Commits: [`ddd62ddb`](https://github.com/cluaiz/cluaiz-app/commit/ddd62ddb) (2026-11-30) to [`a9407cf9`](https://github.com/cluaiz/cluaiz-app/commit/a9407cf9) (2026-12-31)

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

## [0.1.0] - 2026-11-30

First release, 425 commits. [Release page](https://github.com/cluaiz/cluaiz-app/releases/tag/app-v0.1.0) · [Release notes](https://github.com/cluaiz/cluaiz-app/blob/app-v0.1.0/.github/release-notes.md) · [All commits](https://github.com/cluaiz/cluaiz-app/commits/main)

Commits: [`127a062`](https://github.com/cluaiz/cluaiz-app/commit/127a062) (2026-06-13) to [`e209990`](https://github.com/cluaiz/cluaiz-app/commit/e209990) (2026-11-30)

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
