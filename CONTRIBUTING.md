# Contributing to the Cluaiz App

## How a change gets in

1. **Open an issue first.** Describe the bug or the feature before writing code. For a feature, wait until a
   maintainer agrees in the issue.
2. **Work in your fork.** Fork the repository and make a branch there. This repository keeps only `main`.
3. **One change per pull request.** The title uses the commit format `type(scope): description`, for example
   `fix(chat): keep the scroll position after a reply`. Link the issue in the description.
4. **Show it works.** `npm run build:web` passes, and so do the tests in [`test/`](test/README.md) that cover what
   you changed. Update the README of every folder you touched. Add a screenshot for a visible change. Remove
   tokens, keys and personal paths from code, logs and screenshots.
5. **A maintainer reviews and merges.** Pull requests are squash-merged into `main` as one commit. A pull
   request that does not follow these steps can be closed.

## A good report

Say which App version or commit you used, your OS, the Engine version (`cluaiz --version`), what you did, what you
expected and what happened. A screenshot helps. Remove tokens, keys and personal paths first.

Security problems are never reported in public. See [SECURITY.md](SECURITY.md).

## Tools

Skills, plugins and MCP servers live in [cluaiz-tools](https://github.com/cluaiz/cluaiz-tools/blob/main/CONTRIBUTING.md).

## Stay in touch

Join the [Discord](https://discord.gg/mab8kBURz) to talk about the App.

## Code of conduct

Be respectful and helpful. The [Code of Conduct](https://github.com/cluaiz/cluaiz/blob/main/CODE_OF_CONDUCT.md) of
the Cluaiz project applies here too.
