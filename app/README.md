# The App package (`app/`)

Entry point and native part of the Cluaiz App. The screens are in [`src/`](../src/), the shared UI in
[`packages/ui/`](../packages/ui/README.md).

| Path | What it holds |
|---|---|
| `src/main.tsx` | Starts the App from `../src/App.tsx` |
| `src-tauri/src/core/` | Finding, starting and watching the Engine, and its native pipe |
| `src-tauri/src/features/` | Native features: browser window, screen capture, colour picker, tray, extensions |
| `src-tauri/capabilities/` | What each window may call |
| `src-tauri/tauri.conf.json` | Window, bundle and update settings |

## Commands

Run them in the repository root:

```bash
npm install
npm run dev:desktop     # the desktop App, with hot reload
npm run dev:web         # the same screens in a browser
npm run build:web       # type check and web build
npm run build:desktop   # an installer for this system
```

How the parts fit together: [ARCHITECTURE_GUIDE.md](../ARCHITECTURE_GUIDE.md).
