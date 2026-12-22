# Contributing to the Cluaiz App

## How a change gets in

1. **Open an issue first.** Describe the bug or the feature before writing code. A bug needs the steps that show
   it. For a feature, wait until a maintainer agrees in the issue.
2. **Work in your fork.** Fork the repository and make a branch there. This repository keeps only `main`.
3. **One change per pull request.** The title uses the commit format `type(scope): description`, for example
   `fix(chat): keep the scroll position after a reply`.
4. **Fill in the pull request template.** Every section, as described below.
5. **Checks run, then a maintainer reviews.** Pull requests are squash-merged into `main` as one commit.

## What you send with your code

You are responsible for every line you send, however it was written. A reviewer reads your proof first:

- **How it was tested:** the exact commands and their output, and what you did in the App. `npm run build:web`
  and the tests in [`test/`](test/README.md) that cover your change must pass. A visible change has a screenshot
  or a short recording.
- **Machine:** your OS, web or desktop build, and the Engine version (`cluaiz --version`) when the App talks to it.
- **Tested against:** the `main` commit you built on and the Engine release you used. A change must work with the
  current `main` and the current Engine release.
- **Status:** "tested and working", or "partly tested" and what was not tested.
- **Fit:** reuse the existing components and themes; the App shows what the Engine answers and does not redo the
  Engine's work. Screens are built from the SDK (`@cluaiz/ui`); a control it lacks is added to `packages/ui`
  first and then imported.
- **Docs:** the README of every folder you touched is updated in the same pull request.
- **Clean:** no tokens, keys or personal paths in code, logs or screenshots; no stray files in the diff.

## Limits

- A pull request changes at most 800 lines. A larger change is agreed in its issue first and split into steps.
- Until your first pull request is merged, keep one open at a time.
- Typo-only or style-only pull requests are not taken; include such fixes in a real change.
- A pull request that duplicates an open one is closed. Search the open pull requests first.

## What happens to your pull request

1. The **PR check** reads the template, the linked issue and the size.
2. A pull request with a red check or an empty template is not reviewed. Fix it and push again; the check reruns.
3. A maintainer reviews it, may ask for changes, and merges it. A pull request that does not follow this guide
   can be closed.

## A good report

Say which App version or commit you used, your OS, the Engine version (`cluaiz --version`), what you did, what you
expected and what happened. A screenshot helps. Remove tokens, keys and personal paths first.

Security problems are never reported in public. See [SECURITY.md](SECURITY.md).

## For AI coding agents

[AGENTS.md](AGENTS.md) has the build, test and pull request rules in one place.

## Tools

Skills, plugins and MCP servers live in [cluaiz-tools](https://github.com/cluaiz/cluaiz-tools/blob/main/CONTRIBUTING.md).

## Stay in touch

Join the [Discord](https://discord.gg/CYU6X9f7vd) to talk about the App.

## Code of conduct

Be respectful and helpful. The [Code of Conduct](https://github.com/cluaiz/cluaiz/blob/main/CODE_OF_CONDUCT.md) of
the Cluaiz project applies here too.
