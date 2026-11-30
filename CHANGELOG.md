# Changelog

Every Cluaiz App release, newest first. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
