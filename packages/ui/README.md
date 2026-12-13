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
| `/feedback` | `EmptyState`, `Spinner`, `TypingDots`, `Tooltip`, `ErrorDiagnosticsPopover`, `toast`, `Toast`, `ToastContainer`, `useToastStore`, `useToastWhen` |
| `/overlay` | `Dialog`, `ConfirmationModal`, `Drawer`, `PickerPopover` |
| `/menu` | `ActionListMenu` |
| `/layout` | `AppFrame`, `Sidebar`, `SplitView`, `ResizableDivider`, `TitleBar`, `StatusBar` |
| `/navigation` | `Tabs` (variants underline, pill, segment, sidebar, attached; the only tab component) |

The root entry (`@cluaiz/ui`) and `@cluaiz/ui/styles.css` are the built extension entry from
`npm run build:extensions`; they are unchanged by the subpath layout.

## Decisions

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
