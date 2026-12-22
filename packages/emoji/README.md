# `@cluaiz/emoji`

Animated Lottie emoji and emoji picker components for Cluaiz apps and extensions.

**Live interactive docs:** https://cluaiz.com/docs/cluaiz-app/sdk/lottie-emoji

## What it is

`@cluaiz/emoji` renders cached animated Lottie emoji (`LottieEmoji`, `AnimatedEmoji`) and a searchable emoji picker (`EmojiPicker`).

## Why use it

- **Cached playback:** Lottie JSON files are cached after first load so repeat emojis stay fast.
- **Theme native:** picker overlays follow Cluaiz surface, border, and hover tokens automatically.

## Install

```bash
npm i @cluaiz/emoji@alpha @cluaiz/ui@alpha
# or install everything together:
npm i @cluaiz/sdk@alpha
```

## Quick start

```tsx
import '@cluaiz/ui/styles.css';
import { EmojiPicker, LottieEmoji } from '@cluaiz/emoji';
```
