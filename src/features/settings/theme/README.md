# Settings > Theme

The Theme tab of Settings: theme, accent, code block colours, night light and App background tint (all in the Appearance Theme card), font, text size, panel style, density, zoom,
reduce motion, and borders and contrast.

## Files

| File | What it holds |
|---|---|
| `ThemeSettings.tsx` | The page. It only reads and writes the theme store; it applies nothing itself. |
| `ThemePreviewCard` (`@cluaiz/ui/theme`, `packages/ui/src/theme/ThemePreviewCard.tsx`) | One theme card: a small App window drawn in that theme's colours, with six variant dots (each sets the background and the accent together) and a last dot that opens the SDK colour picker (`ColorField`) for any accent colour. It lives in the UI package so the showcase Colors page shows the same card. |
| `themeControls.tsx` | The page's building blocks: `ThemeRow`, `Switch`, `Segmented`, `OptionTile`, `ValueBadge` and others. Settings > Notifications uses them too. |

## Where each setting takes effect

The page only changes `useThemeStore` (`src/store/ui/useThemeStore.ts`, saved in localStorage under
`cluaiz-theme-storage`). Everything visible happens in one of these places:

| Setting | Applied by | How |
|---|---|---|
| Theme, accent, glow, borders and contrast | `src/core/ThemeProvider.tsx` | CSS variables on `<html>` |
| Font | `ThemeProvider` + `src/config/fonts.ts` | `--font-family`; only the chosen font is downloaded at start |
| Text size | `ThemeProvider` + `packages/ui/src/theme/tokens.css` | `--text-scale` (size / 14); every Tailwind text size and every `text-px-N` size is multiplied by it. Chat uses `--chat-bubble-font-size` (14.5px x scale) |
| Density | `ThemeProvider` | `<html>` font size: 100% or 93.75% |
| Code blocks | `ThemeProvider` + `src/config/codeThemes.ts` | One `<style id="cluaiz-code-theme">` with the highlight.js style, plus `--code-bg` / `--code-fg` for the block body (`MarkdownCodeBlock`) |
| Reduce motion | `ThemeProvider` + `src/styles/base.css` | `.reduce-motion` class and framer-motion `MotionConfig` |
| Match system theme | `ThemeProvider` | `prefers-color-scheme` listener; switches to the last light or last dark theme picked |
| Panel style | `src/core/panelStyle.ts` (AppShell, ResizableSidebar, SettingsOverlay, TitleBar) | Flat; Floating (rounded panel, shadow); Islands (icon rail and sidebar panel are rounded cards too, 8px apart, frame `--frame-bg` a step off the sidebar colour: 10% of the text colour mixed in on light themes, only 4% on dark themes so the dark frame does not turn grey; Settings starts after the rail card; the preview tile draws all three cards); Bordered (rounded panel, own thin line, no shadow, so Borders "None" cannot hide it) |
| Panel shadow | `src/core/panelStyle.ts` | None, Outside (default) or Inside, for Floating and Islands; soft `--panel-shadow` per light / dark theme; Inside is drawn by an `::after` overlay so content backgrounds cannot cover it |
| Night light | `src/components/layout/AppShell.tsx` | Warm multiply layer above every popup (light themes only, optional 19:00-07:00) |
| Body shade, Sidebar shade | `src/core/panelStyle.ts` (AppShell, SettingsOverlay) | `--bg-primary` on the body, `--bg-secondary` on the whole shell (title bar included); stored -30..30, shown 0..100, 0.2% black or white per step; Flat and Floating |
| Shadows | `ThemeProvider` | `--shadow-sm`, `-md`, `-lg`, `-overlay` from `SHADOW_VALUES` (`packages/ui/src/theme/shadows.ts`): made from the text colour on light themes, black plus a lighter face on dark ones |
| Zoom | `src/core/appZoom.ts` | WebView zoom, 50% to 150% |

## Decisions

- **Phones and tablets** (src/core/README.md, Screen sizes): a row's control moves under its text on a phone
  when both do not fit (ThemeRow, and SettingItem for the other tabs); the theme cards keep two columns with
  smaller accent dots; Panel style is drawn Flat on phones while the chosen style is kept.
- **One list per thing.** Fonts live only in `config/fonts.ts`, code colour sets only in `config/codeThemes.ts`,
  themes, the offered order and each theme's accents only in `packages/ui/src/theme/themes.ts` (`@cluaiz/ui/theme`). Before, the font list existed
  twice (picker and loader) and could drift.
- **Each theme keeps its own accent** (`themeAccents` in the store). Picking a theme brings its accent back and also
  sets `darkAccent` / `lightAccent`, which the code editor and other older readers still use.
- **Selected items use the picked accent** (owner, 2026-11-29: "the colour I picked should be on the buttons"):
  accent fill with `--accent-contrast` text, or an accent border. Before, they used `--text-primary` (white on
  dark themes) because a grey or white accent can be hard to see; every chosen item still keeps a shape cue
  (knob position, check mark, thicker border) for that case.
- **Fonts download on demand.** Loading all 25 Google fonts at every start cost about 25 requests; now only the
  chosen one loads at start and the rest load when this page opens (the picker shows each name in its font).
- **Text size changes all text, not spacing** (owner, 2026-11-29: 11 to 18px, whole App, seen live). Changing the
  `<html>` font size was not used: Tailwind spacing is in rem too, so it would act like a second zoom. Instead
  `tokens.css` multiplies each text size by `--text-scale`. Fixed sizes are written `text-px-11`; a plain
  `text-[11px]` does not scale, so all 701 of them were changed to `text-px-*`. Store version 3 moves the old
  chat-only value (default 14.5) to the new range (default 14).
- **Code block colours fill the whole block.** Before, only the words took the chosen set's colours and the
  block kept the App background, so a light set on a dark theme looked broken. Dark App themes list only dark
  sets; light App themes list all. A light set saved on a light theme shows as "Match theme" while a dark theme
  is on, and comes back on a light one.
- **Floating is the default panel style** (owner, 2026-11-29). Store version 1 moves a saved `flat` to `floating`
  once.

## Test

`test/e2e/theme_settings.e2e.mjs` clicks every control in a headless Chrome against the running dev server
(`npm run dev` in `app/`) and checks the effect (CSS variable, class, `<style>` element, overlay, saved store).
Requests to port 8000 are blocked so the owner's Engine is never touched. Run from the App repo:

```
node test/e2e/theme_settings.e2e.mjs
```

The checks read what is on screen, not only the saved value: the computed font size of a real answer paragraph,
the colour of a highlighted keyword, the panel's corner radius and background against its frame, and the
transition time of a switch.

Result on 2026-11-29: `35/35 passed`.

Three settings changed nothing visible before this test read the screen (owner report, 2026-11-29):

- **Chat text size:** answer paragraphs, lists and headings had fixed Tailwind sizes (`text-sm`), so only the
  outer box changed. `MarkdownRenderer` now sizes them in `em`, relative to `--chat-bubble-font-size`.
- **Code blocks:** the notebook editor imported a second highlight.js stylesheet globally, and it could load after
  the chosen one and win. That import was removed; all code uses the one ThemeProvider sets.
- **Floating panel:** the panel and the frame had almost the same colour on dark themes. The panel is now one step
  lighter (dark themes) or whiter (light themes) than the frame, with no border between sidebar and frame.

Reduce motion also stops the animated icons now (they check the setting before they start).

## Pending

| Item | Why it is open |
|---|---|
| Density only shrinks sizes written in rem | Many components use fixed px spacing, which density does not change |
| Text size does not reach inline `style={{ fontSize: N }}` | Those are numbers in TSX, outside Tailwind; few, not counted yet |
| Reduce motion is not checked on screen for icons | The e2e test reads a switch's transition time, not an icon's frames |
| The e2e test needs the dev server already running | It does not start Vite itself |
