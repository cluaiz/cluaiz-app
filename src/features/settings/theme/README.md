# Settings > Theme

The Theme tab of Settings: theme, background and brand colour, code block colours, night light and App background tint (all in the Appearance Theme card), font, text size, panel style, density, zoom,
reduce motion, and borders and contrast.

## Files

| File | What it holds |
|---|---|
| `ThemeSettings.tsx` | The page. It only reads and writes the theme store; it applies nothing itself. |
| `ThemePreviewCard` (`@cluaiz/ui/theme`, `packages/ui/src/theme/ThemePreviewCard.tsx`) | One theme card: a small App window drawn in that theme's colours, with six ready dots (each sets the background and the accent together) and a last dot that opens the SDK colour picker with a switch Background / Brand on top, for a colour of your own for each. It lives in the UI package so the showcase Colors page shows the same card. |
| `themeControls.tsx` | The page's building blocks: `ThemeRow`, `Switch`, `Segmented`, `OptionTile`, `ValueBadge` and others. Settings > Notifications uses them too. |

## Where each setting takes effect

The page only changes `useThemeStore` (`src/store/ui/useThemeStore.ts`, saved in localStorage under
`cluaiz-theme-storage`). Everything visible happens in one of these places:

| Setting | Applied by | How |
|---|---|---|
| Theme, background, accent, glow, borders and contrast | `src/core/ThemeProvider.tsx` | CSS variables on `<html>` |
| Font | `ThemeProvider` + `src/config/fonts.ts` | `--font-family`; only the chosen font is downloaded at start |
| Text size | `ThemeProvider` + `packages/ui/src/theme/tokens.css` | `--text-scale` (size / 14); every Tailwind text size and every `text-px-N` size is multiplied by it. Chat uses `--chat-bubble-font-size` (14.5px x scale) |
| Density | `ThemeProvider` | `<html>` font size: 100% or 93.75% |
| Code blocks | `ThemeProvider` + `src/config/codeThemes.ts` | One `<style id="cluaiz-code-theme">` with the highlight.js style, plus `--code-bg` / `--code-fg` for the block body (`MarkdownCodeBlock`) |
| Reduce motion | `ThemeProvider` + `src/styles/base.css` | `.reduce-motion` class and framer-motion `MotionConfig` |
| Match system theme | `ThemeProvider` | `prefers-color-scheme` listener; switches to the last light or last dark theme picked |
| Panel style | `src/core/panelStyle.ts` (AppShell, ResizableSidebar, SettingsOverlay, TitleBar) | Flat; Floating (rounded panel, shadow); Islands (icon rail and sidebar panel are rounded cards too, 8px apart, frame `--frame-bg` a step off the sidebar colour: 10% of the text colour mixed in on light themes, only 4% on dark themes so the dark frame does not turn grey; Settings starts after the rail card; the preview tile draws all three cards); Bordered (rounded panel, own thin line, no shadow, so Borders "None" cannot hide it) |
| Panel shadow | `src/core/panelStyle.ts` | None, Outside (default) or Inside, for Floating and Islands; soft `--panel-shadow` per light / dark background; Inside is drawn by an `::after` overlay so content backgrounds cannot cover it |
| Night light | `src/components/layout/AppShell.tsx` | Warm multiply layer above every popup (light backgrounds only, optional 19:00-07:00) |
| Body shade, Sidebar shade | `src/core/panelStyle.ts` (AppShell, SettingsOverlay) | `--bg-primary` on the body, `--bg-secondary` on the whole shell (title bar included); stored -30..30, shown 0..100, 0.2% black or white per step; Flat and Floating |
| Shadows | `ThemeProvider` | `--shadow-sm`, `-md`, `-lg`, `-overlay` from `SHADOW_VALUES` (`packages/ui/src/theme/shadows.ts`): made from the text colour on light backgrounds, black on dark ones |
| Zoom | `src/core/appZoom.ts` | WebView zoom, 50% to 150% |

## Decisions

- **Phones and tablets** (src/core/README.md, Screen sizes): a row's control moves under its text on a phone
  when both do not fit (ThemeRow, and SettingItem for the other tabs); the theme cards keep two columns with
  smaller accent dots; Panel style is drawn Flat on phones while the chosen style is kept.
- **One list per thing.** Fonts live only in `config/fonts.ts`, code colour sets only in `config/codeThemes.ts`,
  themes, the offered order and each theme's accents only in `packages/ui/src/theme/themes.ts` (`@cluaiz/ui/theme`). Before, the font list existed
  twice (picker and loader) and could drift.
- **Each theme keeps its own background and accent** (`themeBackgrounds` and `themeAccents` in the store). Picking a
  theme brings both back and also sets `darkAccent` / `lightAccent`, the accent on screen for a dark or a light family.
- **Background and brand are two colours.** `themePalette(id, accent, background)` takes page, surfaces, borders and
  text from the background alone; the accent changes only `--accent-color` and `--accent-glow`. Before, one picked
  colour gave both, so nobody could have a blue background with an orange button. A dot counts as chosen only when
  both its colours match, and changing one colour from a dot keeps everything the other half gave: the surfaces of a
  dot go with its background, not with the accent now chosen.
- **No saved background is not an error.** Settings saved before there were two colours have only an accent: a dot's
  accent gives that dot's background, any other the one mixed from it, as before. The first change of either colour
  saves both.
- **Text follows the background, not the family.** `isThemeDark(theme)` says only which family a theme is of (its
  accent slot, its side of "Match system theme"). Whatever must be readable asks `isAppDark(state)`: text, shadows,
  panel shadows, the Islands frame, night light, the code sets, the preview of an API answer and the emoji picker. The
  code editor (`useEditorTheme`) takes the light family of a dark one when the page is light, and the reverse. Charts,
  diagrams and the terminal are drawn from the colours, so they are drawn again when `themeKey(state)` changes.
- **How readable:** primary text 7:1 and muted text 4.5:1 on all three surfaces. On a grey between `#5a5a5a` and
  `#949494` no text reaches 7:1, not even black or white; there the text is pure black or white (4.58:1 at the worst
  grey) and the surfaces step away from it instead of toward it. A mid background is also where the words of a code set
  cannot be read, so with "Match theme" the code block keeps the background of the set there (`isMidBackground`).
- **App background tint at its default (15%) leaves a chosen background alone.** The value is saved for everybody, so
  "still on the default" and "chosen 15" look the same; a new default of 0 would have changed the ready dots. So for
  two colours of your own the tint starts above 15% and is as strong as before at 100%; the page says so under the
  title. A ready dot keeps its faint tint (at most 4 of 255 per channel), also with another brand colour, so a dot's
  background such as `#000000` is painted `#040404`; tint 0% gives the exact value.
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
  block kept the App background, so a light set on a dark theme looked broken. Dark backgrounds list only dark
  sets; light ones list all. A light set saved on a light background shows as "Match theme" while a dark one
  is on, and comes back on a light one.
- **Floating is the default panel style** (owner, 2026-11-29). Store version 1 moves a saved `flat` to `floating`
  once.

## Test

`node --test test/theme_derive.test.cjs` checks the palette: the ready dots against the values they had before
(`test/fixtures/theme_dots.json`), that neither colour moves the other, and the contrast over 6,088 backgrounds.

`python test/theme_colours_browser.py [folder for pictures]` picks both colours through this page in the running dev App
with a made-up Engine: what the browser paints after each choice, after a reload and in a chat, on 1440 and 390 px.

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
| Turning on Reduce motion stops the App with a React error (seen 2026-12-28) | `ToastContainer.tsx` and `Toast.tsx` write `useReducedMotion() \|\| !!useSystemReducedMotion()`, so the second hook is skipped once the first is true |
| The contrast is not kept when the App background tint is far above its default, or with a Body or Sidebar shade | Both change the surfaces after the text colours are worked out |
| Status colours (error, warning, success) are the same on every background | They are fixed tokens; on a mid grey they are weak |
| `theme_settings.e2e.mjs` still clicks a card "Midnight Blue" and a dot `#06b6d4` | Both left with the families of 2026-12-14; the checks of colours are in `theme_colours_browser.py` |
| Density only shrinks sizes written in rem | Many components use fixed px spacing, which density does not change |
| Text size does not reach inline `style={{ fontSize: N }}` | Those are numbers in TSX, outside Tailwind; few, not counted yet |
| Reduce motion is not checked on screen for icons | The e2e test reads a switch's transition time, not an icon's frames |
| The e2e test needs the dev server already running | It does not start Vite itself |
