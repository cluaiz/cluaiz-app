# Cluaiz UI

The base package: theme, tokens, controls, overlays, layout and navigation. The App, the SDK
showcase and extensions import from the same paths.

```tsx
import { Button, IconButton } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { Card } from '@cluaiz/ui/display';
import '@cluaiz/ui/theme/tokens.css';
```

Every colour, space, radius, shadow, text size and motion value comes from
the variables listed in [FOUNDATION.md](FOUNDATION.md), with the rule for where each one is used.
Component rules (icons, Sidebar, chat parts) are in [DESIGN.md](DESIGN.md).

## Subpaths

One subpath per category. Each subpath is `src/<subpath>/index.ts`, which re-exports the files in
that folder only.

| Subpath | Exports |
|---|---|
| `/theme` | `THEMES`, `THEME_CHOICES`, `THEME_ACCENTS`, `ThemePreviewCard`, `themeTokens`, `deriveThemeVars`, `deriveRadii`, `contrastColor`; CSS: `/theme/tokens.css` |
| `/utils` | `cn`, `toCssPx` |
| `/hooks` | `useIsInView`, `useScrollReveal`, `useZoom`, `useContextMenu`, `useCloseOnOutsideScroll` |
| `/motion` | `useReducedMotion`, `Slot`, `Reveal`, `motionDuration`, `motionEase`, `motionSpring` |
| `/effects` | `Backlight`, `BorderGlow`, `ClickSpark` |
| `/button` | `Button`, `IconButton`, `HoldButton` |
| `/input` | `Input`, `PasswordInput`, `TextArea` |
| `/choice` | `Checkbox`, `ToggleSwitch`, `SelectableCard`, `ElasticSlider` |
| `/select` | `Dropdown` (selects, filters, action and multi-level menus, any panel content), `DropdownItem`, `Calendar` (Dropdown content), `filterEntries` |
| `/form` | `Field`, `SchemaForm` |
| `/display` | `Card` (+ `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `CardMedia`, `CardStat`), `Accordion`, `Badge`, `Tag`, `DateDivider`, `ContextChip` |
| `/code` | `CodeEditor` (plain and `diff` mode), `useEditorTheme`, `LIGHT_THEME_KEYS`, `normalizeLanguage` and the language list |
| `/feedback` | `EmptyState`, `Spinner`, `Tooltip`, `ErrorDiagnosticsPopover`, `toast`, `Toast`, `ToastContainer`, `useToastStore`, `useToastWhen` |
| `/overlay` | `Dialog` (with `DialogAction`, `closeTopDialog`, `useDialogStack`, `useModalFocus`), `Drawer`, `PickerPopover`, `RichHoverCard`, `stripMarkdown` |
| `/icon` | `Icon`, the `Lucide` namespace, every animated icon as a named export (`Folder`, `Search`...), `createAnimateIconsIcon`, `useIconHover`, `useSectionHover`; `/icon/lucide` (static lucide icons), `/icon/animated/<name>` (one frame icon file) |
| `/emoji` | `EmojiPicker`, `AnimatedEmoji`, `LottieEmoji`, `EmojiMeta` |
| `/picker` | `IconPicker` (one icon, or several with `multiple`), `IconEmojiPicker`, `IconPickerButton`, `EmojiPickerButton`, `IconEmojiPickerButton`, `ChoiceGlyph`, `PickedIcon`, `ICON_NAMES` |
| `/markdown` | `MarkdownRenderer`, `parseMarkdownWithFrontmatter`, `CodeBlock`, `MermaidDiagram` |
| `/menu` | `ActionListMenu` |
| `/layout` | `AppFrame`, `Sidebar`, `SplitView`, `ResizableDivider`, `TitleBar`, `StatusBar` |
| `/chat` | `ChatWindow` (the App's whole chat window: header with model, search, filters, menu and close; messages; composer; context line), and its parts: `ChatWindowHeader`, `ChatSearchField`, `ChatWindowMessageView`, `ChatWindowComposer`, `ChatContextMeter`, `ChatScrollToBottomButton`, `ChatAudioDeck` (the Read aloud sound bar), `ComposerFrame`, `ChatComposerContent`, `CollapsibleUserMessage`, `MessageTelemetry`, `WaitingIndicator` and the pickers. The App renders `ChatWindow` and keeps stores and Engine calls |
| `/navigation` | `Tabs` (variants underline, pill, segment, sidebar, attached; the only tab component) |

The root entry (`@cluaiz/ui`) and `@cluaiz/ui/styles.css` are the built extension entry from
`npm run build:extensions`; they are unchanged by the subpath layout.

## Decisions

- **One CodeEditor.** `CodeEditor` (`/code`) is the editor of every App screen, the SDK and the showcase. `diff`
  with `original` turns it into the diff view (original left, `value` right, the diff toolbar; right-side edits
  come back through `onChange`); the diff mode is drawn inside `CodeEditor.tsx`, with no separate diff
  component. Before 2026-12-13 there were a `CodeEditor` and a `DiffEditor` in
  the old SDK package's `ui/code-editor/` folder plus an App wrapper (`src/components/connected/CodeEditor.tsx`) that passed
  the theme from the App store; the wrapper is gone because the editor now reads the theme class on `<body>` or
  `<html>` and `--accent-color` and follows changes with a `MutationObserver` (Monaco themes take hex values, not
  CSS variables). Light themes are the keys whose `--bg-primary` is light. The frame is `--radius-lg` with no
  shadow; toolbar controls are `--control-h-sm` high with `--radius-md`. `monacoLoader.ts` bundles Monaco and its
  workers, so no editor loads from a CDN. Checked on 2026-12-13: the showcase page drew the plain editor and,
  with the Diff control on, one `.monaco-diff-editor`; the frame measured 14px radius.
- **One Dialog.** Every modal window in the App, the SDK and the showcase is `Dialog` with props: `size`
  (`sm` / `md` / `lg` / `xl` / `full`, widths `--dialog-w-*` in `tokens.css`), `tone` (`danger` for a
  destructive confirm: `role="alertdialog"`, a warning icon, focus on the safe button), `title`, `description`,
  `icon`, `headerExtra`, the body, footer `actions` (the SDK Button at its default size) and `footer`. It handles
  Escape, a backdrop click, the Tab trap, focus return, the close stack and the open motion (`--motion-normal`,
  scale 0.98 to 1 and fade, none with Reduce motion). The look is FOUNDATION.md section 7: `--radius-lg`,
  `--bg-secondary`, a 1px `--border-color` border and `--shadow-lg` over the light `--scrim`. The alternative,
  a component per job (`ConfirmationModal`, the `DialogContent` / `DialogHeader` / `DialogFooter` parts and the
  hand-built `fixed inset-0` modals), gave each dialog its own width, radius, padding and a shadow up to
  `--shadow-overlay` over a 55% black backdrop; they were deleted on 2026-12-13. Escape is skipped while a menu
  inside the Dialog is open (its trigger has `aria-haspopup` and `aria-expanded="true"`), so the menu closes first.
  Dialogs stay on `--z-dropdown`, so a menu portalled from inside one (also `--z-dropdown`, later in the DOM)
  still draws over it.
- **One package for every UI part.** Until 2026-12-13 icons, pickers, markdown, `ContextChip` and
  `RichHoverCard` lived in a second package (the SDK package), which also held the
  extension client. Two packages meant two import styles for one UI and a base package that imported
  icons from outside itself. They moved here with `git mv` under the subpaths above; the client moved to
  `@cluaiz/extension-sdk/guest`. The App's look won where both existed: the pure component here is
  what the App renders, and App data enters only through `src/components/connected/` wrappers.
- **One icon picker.** `IconPicker` (added 2026-12-12 with the App's project icon look) is the only
  picker. `multiple` turns on several icons with removable chips and a count; `IconPickerButton multiple`
  wraps it in a popover with Cancel and Done. The later multi icon picker (a second component with its
  own "Choose icons" modal) was deleted. Picked icons are saved as names, so `PickedIcon` draws a saved
  name; code that knows its icon imports it directly (`import { Folder } from '@cluaiz/ui/icon'`) and
  there is no function that looks an icon up by a name string.
- **Exports point at source.** In this workspace each subpath export is the `.ts` source, so the
  App, the showcase and TypeScript use it without a build step (the workspace link
  `node_modules/@cluaiz/ui` points at this folder). The alternative, a Vite and tsconfig alias per
  subpath, would add a second place that maps names to folders. Publishing needs built `dist`
  files per subpath; that build is not written yet (see Pending).
- **No old paths.** Files moved with `git mv`; the old SDK package paths and the App's
  re-export files (`src/components/ui/Button.tsx` and similar) were deleted, and every importer
  now names the subpath.
- **Inside the package, imports are relative** to the file, never through a subpath barrel, so
  no barrel imports itself.

## Checks

From the App root:

- `npx tsc --noEmit -p app/tsconfig.json`
- `npx vite build` in `app/`, and `npm run build:showcase`
- `npm run check:ui` (`packages/ui/scripts/check-boundaries.mjs`; rule 11 lists imports that leave this package)
- `node --test test/*.test.cjs test/*.test.mjs test/*.test.ts`

## Pending

| Item | Why it is open |
|---|---|
| Calendar inside DateDivider | `DateDivider` opens `Calendar` in a `Dropdown`, so `/display` depends on `/select`. |
| Per-subpath `dist` build and publish exports | `scripts/build-extension-packages.mjs` builds only the root entry. |
| App-only items planned for this package | `HoldButton`, `InlinePromptInput`, `LabelModal`, `ActionMenu`, `ResizableSidebar` and the others marked (App) in the SDK plan still live in `src/`. |
| New components | The items marked (new) in the SDK plan are not built yet. |
