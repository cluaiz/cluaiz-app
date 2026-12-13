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
| `/display` | `Card`, `Accordion`, `Badge`, `Tag`, `DateDivider` |
| `/code` | `CodeEditor` (plain and `diff` mode), `useEditorTheme`, `LIGHT_THEME_KEYS`, `normalizeLanguage` and the language list |
| `/feedback` | `EmptyState`, `Spinner`, `TypingDots`, `Tooltip`, `ErrorDiagnosticsPopover`, `toast`, `Toast`, `ToastContainer`, `useToastStore`, `useToastWhen` |
| `/overlay` | `Dialog` (with `DialogAction`, `closeTopDialog`, `useDialogStack`, `useModalFocus`), `Drawer`, `PickerPopover` |
| `/menu` | `ActionListMenu` |
| `/layout` | `AppFrame`, `Sidebar`, `SplitView`, `ResizableDivider`, `TitleBar`, `StatusBar` |
| `/chat` | `ComposerFrame`, `CollapsibleUserMessage`, `MessageTelemetry`, `WaitingIndicator` (the App chat's own parts; the App keeps stores and Engine calls) |
| `/navigation` | `Tabs` (variants underline, pill, segment, sidebar, attached; the only tab component) |

The root entry (`@cluaiz/ui`) and `@cluaiz/ui/styles.css` are the built extension entry from
`npm run build:extensions`; they are unchanged by the subpath layout.

## Decisions

- **One CodeEditor.** `CodeEditor` (`/code`) is the editor of every App screen, the SDK and the showcase. `diff`
  with `original` turns it into the diff view (original left, `value` right, the diff toolbar; right-side edits
  come back through `onChange`). Before 2026-12-13 there were a `CodeEditor` and a `DiffEditor` in
  `packages/sdk/src/ui/code-editor/` plus an App wrapper (`src/components/connected/CodeEditor.tsx`) that passed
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
- **Exports point at source.** In this workspace each subpath export is the `.ts` source, so the
  App, the showcase and TypeScript use it without a build step (the workspace link
  `node_modules/@cluaiz/ui` points at this folder). The alternative, a Vite and tsconfig alias per
  subpath, would add a second place that maps names to folders. Publishing needs built `dist`
  files per subpath; that build is not written yet (see Pending).
- **No old paths.** Files moved with `git mv`; the old `packages/sdk/src` paths and the App's
  re-export files (`src/components/ui/Button.tsx` and similar) were deleted, and every importer
  now names the subpath.
- **Inside the package, imports are relative** to the file, never through a subpath barrel, so
  no barrel imports itself.

## Checks

From the App root:

- `npx tsc --noEmit -p app/tsconfig.json`
- `npx vite build` in `app/`, and `npm run build:showcase`
- `npm run check:sdk` (rule 11 lists imports that leave this package)
- `node --test test/*.test.cjs test/*.test.mjs test/*.test.ts`

## Pending

| Item | Why it is open |
|---|---|
| Icons used by the controls | 16 files import icons from `packages/sdk/src/icons` (rule 11, 21 lines; ThemePreviewCard added one), and `DateDivider` opens `Calendar` in a `Dropdown`. Until that is solved, `npm i @cluaiz/ui` alone would miss them. |
| Per-subpath `dist` build and publish exports | `scripts/build-extension-packages.mjs` builds only the root entry. |
| App-only items planned for this package | `HoldButton`, `InlinePromptInput`, `LabelModal`, `ActionMenu`, `ResizableSidebar` and the others marked (App) in the SDK plan still live in `src/`. |
| New components | The items marked (new) in the SDK plan are not built yet. |
