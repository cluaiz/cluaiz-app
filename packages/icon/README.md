# `@cluaiz/icon`

Static Lucide icons and animated icons matching the Cluaiz icon scale.

**Live interactive docs:** https://cluaiz.com/docs/cluaiz-app/sdk/icon

## What it is

`@cluaiz/icon` provides one clean import path for both static Lucide glyphs (`@cluaiz/icon/lucide`) and animated Cluaiz icons (`@cluaiz/icon`).

## Why use it

- **Static where calm matters:** use `@cluaiz/icon/lucide` inside dense 40px toolbars, headers, and locked/disabled states.
- **Animated where feedback helps:** use named exports from `@cluaiz/icon` for interactive buttons and media states.

## Install

```bash
npm i @cluaiz/icon@alpha @cluaiz/ui@alpha
# or install everything together:
npm i @cluaiz/sdk@alpha
```

## Quick start

```tsx
import { Play, Pause } from '@cluaiz/icon';
import * as Lucide from '@cluaiz/icon/lucide';

export function Controls() {
  return (
    <>
      <Play size="sm" />
      <Lucide.Maximize2 size={14} />
    </>
  );
}
```
