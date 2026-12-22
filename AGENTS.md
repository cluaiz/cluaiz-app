# AGENTS.md: Cluaiz App

Instructions for AI coding agents working in this repository. People read [CONTRIBUTING.md](CONTRIBUTING.md);
both say the same thing.

The Cluaiz App is a desktop and web workspace (Tauri v2, React, TypeScript) for the Cluaiz Engine: chat, models,
tools, the API explorer, library and settings. The App runs no models itself; it talks to a running Engine.

## Where things are

| Folder | What it holds |
|---|---|
| `app/src-tauri/` | the native core (Rust, Tauri v2): window, Engine start and stop, native pipe transport, file access |
| `src/core/` | calls into the native core, Engine health |
| `src/api/` | typed adapters for the Engine's HTTP routes and CEP methods |
| `src/store/` | Zustand stores: chats, models, engine, layout |
| `src/components/` | shared components, the app shell, file previews |
| `src/features/` | chat, toolkit and catalogue, API explorer, notebook, library, settings, extensions |
| `packages/` | `@cluaiz/extension-sdk` and `@cluaiz/extension-devkit` |
| `docs/` | the user guide shown on cluaiz.com |
| `test/` | the App's tests; `test/README.md` says how to run each |

Every folder has a README. Read it before changing that folder.

## Build and test

```bash
npm install
npm run build:web          # type check and production build of the web App
npm run test:api-docs      # API explorer and its documentation
npm run check:api          # the API documentation matches the Engine's (npm run sync:api updates it)
npm run dev:desktop        # the desktop App, for manual checks
```

Run the tests in `test/` that cover what you changed; `test/README.md` lists the command for each.
For manual checks, run the Engine with its own home (`CLUAIZ_HOME=<a temporary folder>`) so the user's models and
settings are never touched.

## Rules for code

- One task per commit and per pull request. Title: `type(scope): description`.
- Reuse the existing components (dialogs, menus, lists, buttons) and themes. A new look for an existing kind of
  control is not taken.
- Every screen is built from the SDK (`@cluaiz/ui/<subpath>`, `packages/ui`). A control the SDK does not have is
  added to `packages/ui` first, with its `DESIGN.md` entry, and then imported; a screen does not draw its own
  version with class names. Extensions build with the same SDK, so what the App can show, an extension can show.
- The Engine owns its rules (model variants, placement, quantization tags, permissions). The App shows the Engine's
  answer and does not compute its own.
- A new Engine method in the App: its typed adapter in `src/api/`, its API explorer entry and its documentation
  copy (`npm run sync:api`).
- Optional fields from the Engine may be missing; the App handles that without an error.
- Update the README of every folder you touch in the same change.
- No secrets, tokens or personal paths in code, logs, tests or screenshots.

## Before you open a pull request

1. Search the open pull requests and the issue. If someone already works on it, stop and tell the user.
2. A typo-only or style-only change is not a pull request. Stop and tell the user.
3. Build, run the tests, and keep their output for the template. Take a screenshot of a visible change.
4. Remove stray files from the diff: notes, plans, logs, test output.
5. Keep it under 800 changed lines. Split a larger change, agreed in its issue first.
6. Fill in every section of [the pull request template](.github/pull_request_template.md).
7. Ask the user before `git push` or `gh pr create`. The user is responsible for every line.
