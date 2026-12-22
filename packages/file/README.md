# `@cluaiz/file`

Virtual file tree helpers for fast rendering of large folders inside Cluaiz apps and extensions.

**Live interactive docs:** https://cluaiz.com/docs/cluaiz-app/sdk

## What it is

`@cluaiz/file` provides pure virtualization helpers (`flattenVisibleTree`, `visibleWindow`, `TREE_ROW_HEIGHT`, `TREE_OVERSCAN`) for rendering thousands of files without lag.

## Why use it

- **Millisecond folder scrolling:** render only the visible slice of a flattened file tree instead of thousands of DOM nodes.
- **Zero framework lock-in:** pure TypeScript logic that works with any React or JS list renderer.

## Install

```bash
npm i @cluaiz/file@alpha @cluaiz/ui@alpha
# or install everything together:
npm i @cluaiz/sdk@alpha
```

## Quick start

```ts
import { flattenVisibleTree, visibleWindow, TREE_ROW_HEIGHT, TREE_OVERSCAN } from '@cluaiz/file';
```
