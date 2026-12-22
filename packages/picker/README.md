# `@cluaiz/picker`

Icon, emoji, and color picker components designed for Cluaiz apps and extensions.

**Live interactive docs:** https://cluaiz.com/docs/cluaiz-app/sdk/color-picker

## What it is

`@cluaiz/picker` exports ready-to-use `ColorPicker`, `ColorField`, `IconPicker`, and `IconEmojiPicker` controls styled with Cluaiz tokens.

## Why use it

- **Consistent popovers:** uses the same floating surface, border, radius, and focus tokens as the Cluaiz App.
- **Modular subpaths:** import only `@cluaiz/picker/color` or `@cluaiz/picker/icon` when you do not need both.

## Install

```bash
npm i @cluaiz/picker@alpha @cluaiz/ui@alpha
# or install everything together:
npm i @cluaiz/sdk@alpha
```

## Quick start

```tsx
import '@cluaiz/ui/styles.css';
import { ColorPicker } from '@cluaiz/picker/color';
import { IconPicker } from '@cluaiz/picker/icon';
```
