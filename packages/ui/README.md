# `@cluaiz/ui`

Shared design system, semantic CSS theme tokens, and accessible UI components for the Cluaiz App and Cluaiz extensions.

**Live interactive docs:** https://cluaiz.com/docs/cluaiz-app/sdk/foundations-colors

## What it is

`@cluaiz/ui` gives you the core visual building blocks used across the Cluaiz App: semantic CSS variables, dark and light theme helpers, buttons, inputs, forms, choice controls, dropdowns, dialogs, drawers, tabs, feedback banners, toasts, and page skeletons.

## Why use it

- **Automatic theme matching:** every component reads semantic CSS variables (`--bg-primary`, `--bg-secondary`, `--text-primary`, `--border-color`, `--accent-color`). When a user switches themes, accent colors, fonts, or compact density, your UI updates automatically.
- **Consistent sizing and spacing:** one control scale (40px default controls, 28px compact toolbar buttons, matched radii) keeps custom views aligned with the host App.
- **Lightweight base install:** heavy optional peers (Monaco, Lottie, Mermaid, highlight.js) are marked optional, so installing `@cluaiz/ui` alone stays fast.

## How it works

```text
Active Theme / Settings
  -> @cluaiz/ui/theme/tokens.css  (semantic CSS variables)
  -> @cluaiz/ui/*                 (Button, Card, Input, Dialog, Tabs, Skeleton)
  -> Theme-matched UI
```

## What it can and cannot do

| Can do | Cannot do |
| --- | --- |
| Render accessible controls that follow host themes | Talk to the Cluaiz Engine on its own (use `@cluaiz/cep` or `@cluaiz/connect`) |
| Provide dialogs, drawers, dropdowns, tabs, toasts, and page skeletons | Bundle React for you (`react` and `react-dom` are peer dependencies) |

## Install

```bash
npm i @cluaiz/ui@alpha react react-dom
# or install all 11 SDK packages together:
npm i @cluaiz/sdk@alpha react react-dom
```

## Quick start

```tsx
import '@cluaiz/ui/styles.css';
import { Button } from '@cluaiz/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { PageSkeleton } from '@cluaiz/ui/feedback';

export function SettingsCard({ loading }: { loading?: boolean }) {
  if (loading) return <PageSkeleton variant="cards" count={4} label="Loading" />;
  return (
    <Card>
      <CardHeader><CardTitle>Connection</CardTitle></CardHeader>
      <CardContent>
        <Input placeholder="https://example.com" />
        <Button>Save</Button>
      </CardContent>
    </Card>
  );
}
```

## Subpaths

One subpath per category. Each subpath is `src/<subpath>/index.ts`, which re-exports the files in
that folder only.

| Subpath | Exports |
|---|---|
| `/theme` | `THEMES`, `THEME_CHOICES`, `THEME_ACCENTS`, `THEME_VARIANTS`, `themePalette` (a background and a brand colour, each chosen alone), `ThemePreviewCard`, `themeTokens`, `deriveThemeVars`, `deriveRadii`, `contrastColor`, `contrastRatio`, `SHADOW_VALUES`; CSS: `/theme/tokens.css` |
| `/utils` | `cn`, `toCssPx` |
| `/hooks` | `useIsInView`, `useScrollReveal`, `useZoom`, `useContextMenu`, `useCloseOnOutsideScroll` |
| `/motion` | `useReducedMotion`, `Slot`, `Reveal`, `motionDuration`, `motionEase`, `motionSpring` |
| `/effects` | `Backlight`, `BorderGlow`, `ClickSpark` |
| `/button` | `Button`, `IconButton`, `HoldButton`, `BackButton` |
| `/input` | `Input`, `PasswordInput`, `TextArea`: a box, or with `variant="underline"` text on a line that is edited where it stands |
| `/choice` | `Checkbox`, `ToggleSwitch`, `SelectableCard`, `ElasticSlider` |
| `/select` | `Dropdown` (selects, filters, action and multi-level menus, any panel content), `DropdownItem`, `Calendar` and `MonthGrid` (Dropdown content), `filterEntries` |
| `/form` | `Field`, `SchemaForm` |
| `/display` | `Card` (+ `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `CardMedia`, `CardStat`), `StepChain` (steps joined in a row or an agent over its own agents, for a card preview), `Accordion`, `Avatar` (picture, letter or unknown person, online dot), `Badge`, `Tag`, `DateDivider`, `ContextChip`, `ChatRibbon`, `TAG_COLORS`, `PLAIN_RIBBON` (a tag without a colour), `FactList`, `TimeLine`, `BarList`, `BarChart`, `CardGrid`, `AreaStrip`, `NumberTable`, `EventCalendar` (month, week and day of events) |
| `/code` | `CodeEditor` (plain and `diff` mode, plus `editorOptions`), `useEditorTheme`, `LIGHT_THEME_KEYS`, `normalizeLanguage` and the language list |
| `/feedback` | `EmptyState`, `EditorLoadingSkeleton`, `Skeleton`, `PageSkeleton` (variants `cards`, `docs`, `chat`, `list`, `workspace`, `media`, `document`), `Spinner`, `Tooltip`, `ErrorDiagnosticsPopover`, `toast`, `Toast`, `ToastContainer`, `useToastStore`, `useToastWhen` |
| `/file` | `flattenVisibleTree`, `visibleWindow`, `TREE_ROW_HEIGHT`, `TREE_OVERSCAN`, `TreeNodeLike`, `VisibleTreeRow` |
| `/overlay` | `Dialog` (with `DialogAction`, `closeTopDialog`, `useDialogStack`, `useModalFocus`), `Drawer`, `PickerPopover`, `RichHoverCard`, `stripMarkdown`, `LabelModal` |
| `/icon` | `Icon`, the `Lucide` namespace, every animated icon as a named export (`Folder`, `Search`...), `createAnimateIconsIcon`, `useIconHover`, `useSectionHover`, `ToolIcon`, `LogoMark`, `useOneColourLogo`, `isOneColourSvg`; `/icon/lucide` (static lucide icons), `/icon/animated/<name>` (one frame icon file) |
| `/emoji` | `EmojiPicker`, `AnimatedEmoji`, `LottieEmoji`, `EmojiMeta` |
| `/picker` | `IconPicker` (one icon, or several with `multiple`), `IconEmojiPicker`, `IconPickerButton`, `EmojiPickerButton`, `IconEmojiPickerButton`, `ChoiceGlyph`, `PickedIcon`, `ICON_NAMES`, `ColorPicker` and `ColorField` (the one colour picker; never `<input type="color">`), `THEME_SWATCHES`, `normaliseHex` |
| `/markdown` | `MarkdownRenderer` (text from elsewhere: `renderImage` in place of loading pictures, `baseUrl` for its relative links), `parseMarkdownWithFrontmatter`, `CodeBlock`, `MermaidDiagram` |
| `/menu` | `ActionListMenu` |
| `/layout` | `AppFrame`, `PageBar`, `Sidebar`, `SidebarNav`, `ResizableSidebar`, `SplitView`, `ResizableDivider`, `TitleBar`, `StatusBar` |
| `/chat` | `ChatWindow` (the App's whole chat window: header with model, search, filters, menu and close; messages; composer; context line), and its parts: `ChatWindowHeader`, `ChatSearchField`, `ChatWindowMessageView`, `ChatWindowComposer`, `ChatContextMeter`, `ChatScrollToBottomButton`, `ChatAudioDeck` (the Read aloud sound bar), `ChatSelectionBar`, `useChatRowKeys`, `ComposerFrame`, `ChatComposerContent`, `CollapsibleUserMessage`, `MessageTelemetry`, `WaitingIndicator` and the pickers. The App renders `ChatWindow` and keeps stores and Engine calls |
| `/navigation` | `Tabs` (variants underline, pill, segment, sidebar, attached; the only tab component) |
| `/table` | `DataTable`, `TableSelectionBar`, `DataBoard`, `TablePlace`, `PeriodFilter`, `TableExportDialog`, `useVirtualRows` for lists of any length. The App and the showcase read it, like `/chat` and `/display`, from the source through an alias |

The root entry (`@cluaiz/ui`), `@cluaiz/ui/styles.css`, and every subpath export (`dist/<name>.js`
with shared chunks) are built by `npm run build:extensions`.

The split packages `@cluaiz/icon`, `@cluaiz/emoji`, `@cluaiz/picker`, `@cluaiz/editor`, `@cluaiz/content`,
`@cluaiz/file` and `@cluaiz/chat` re-export the matching subpath of this package (`/icon`, `/emoji`,
`/picker`, `/code`, `/markdown` with `ContextChip`, `RichHoverCard` and `stripMarkdown`, `/file`, `/chat`). Either import path gives the same
component.

## Decisions

- **ChatWindow: one show rule and item-list menus.** Every ChatWindow part is drawn when its show prop
  is not false and the data or callback it needs is given; the rule is `chatPart(show, ...needs)` in
  `src/chat/chatItems.ts`, and every part calls it instead of its own check. So a host hides a part by leaving its
  data out: no `tools.skills` hides that + menu section, no `context` hides the context ring, no `onVoiceStart`
  hides voice, no `onApprovalChange` / `onEffortChange` / `onThinkModeChange` hides those pickers, no `onClose` hides
  close, no `onMessageAction` hides Edit, Reply, Pin, Bookmark and Delete. Two parts are disabled, not hidden, because
  they still say something: Send without `onSend`, and the model selector when `models` has no local and no cloud
  model. An empty list counts as given (the part shows its empty line). The alternative, show flags that default to
  true, drew pickers that changed nothing in a host that had not wired them. Every menu is a `ChatMenuItem` list
  (`id`, `label`, `icon`, `onSelect`, `disabled`, `danger`, `divider`): `messageMenuItems`, `userMessageMenuItems`,
  `assistantMessageMenuItems`, `chatMenuItems`, `selectionMenuItems`, `attachMenuItems` and the header's
  `menuItems` take a list or a function of the built-in rows, so a host hides, reorders or adds rows; the built-in
  rows are the same as before. Your own messages get no reactions row and are the only ones with Edit; answers get
  Read aloud and Retry. Only the composer box has a border in the chat; every other chat part
  is told apart by `--bg-*` and the chat's menu panels take `!border-0`. Checked in the showcase Chat window page
  (customMenus and the with* switches).
- **A voice call lives in the composer.** `ChatWindow` takes `call` (`ChatCall`: phase, note, times, callbacks) and draws
  the Call button, the top row of the box, the microphone and End; it opens no microphone and calls no Engine. The voice stands over the box
  (`ChatCallStage`) and shows who has the word; words come only for what the user must know: a note, no connection, no call. The voice and
  the light around the box move with `level()`, the host's own loudness of the microphone and the answer. It is a function, so a frame draws the voice only,
  not the composer. A screen reader finds each state as hidden text; it is not announced while somebody talks, because the
  announcement would go into the recording or over the answer. `muted` shows the microphone as off while the answer goes on. Without `call` the composer is unchanged.
- **The large form of the voice takes half of the chat.** It ends at the middle of the free height, so the messages above it are read and used as
  before. A form over the whole chat was tried and taken out: the messages were gone. There is no modal and no focus trap. Escape makes it small
  only while the keyboard is in this chat.
- **The voice is one shader on one canvas** (`src/chat/voice/`). `VoiceDrawing` owns the canvas, its time and its loudness, and the canvas goes from the
  small to the large form, so nothing jumps. A slow computer gets fewer pixels, then less detail, and keeps its style; only a
  computer without WebGL2 gets one simple light (`plain.ts`). Swapping the drawing after some slow frames was tried and taken out: it
  took the styles away on a computer that draws them well. It draws 60 pictures a second while somebody talks and 30 in silence, only inside the width of the box, and nothing
  while the window or the chat is hidden. The light in and around the box is the opacity of the elements marked `data-voice-light`: as CSS variables on the box
  it made the browser work out the style of the whole box for each picture.
  `writeWave` (`wave.ts`) turns the state of the call and the loudness of the last two seconds into 64 heights from the left end of the box to
  the right one; every style draws the same heights, so a new state needs no change in the shader.
  Each style is a program of its own, made in the background when it is first shown; until it is ready the style before stays. All styles in one
  program made the first call wait for seconds. A theme can write a colour as `color-mix()`,
  which a canvas gives back in another notation, so `readTheme` paints one pixel and reads that. Tests: `test/voice_drawing.test.ts`.
  `mascot.ts` turns the outline of the logo into distances to its edge and heights of a round body, so the shader draws it sharp at every size
  and with light on it; it is worked out in the browser, so no picture file is loaded (`test/voice_mascot.test.ts`).
- **The host keeps the look of the voice.** `call.look` and `call.onLookChange` carry it (`ChatVoiceLook`: style, theme or mix, up to 16 colours of
  a mix); without `onLookChange` there is no settings icon. `voiceLook()` makes a whole look from anything that was saved.
- **Agents are drawn like the members of a group chat.** Each has a name and a face made from that name (`ChatAgentAvatar`), the same in the list, in
  the chat and in its profile. `ChatAgentPictures` gives each agent of a chat a colour and a head that no other one has (48 pairs); the host saves the choice, so a reload changes nothing. What an agent does now stands in the list of the tool row (`ChatAgentsMenu`),
  which reads the steps of an open row with `loadJobSteps` and stays when the work is over, so what an agent did can be read later; a question also stands on the box; the chat has its start and its result.
  A card for every agent on the box was taken out: it took the room of the messages. `ChatAgentProfile` holds its task,
  steps, result and a box for more work, beside the chat from 880 px on, else in a Drawer.
- **A step and an approval are said in plain words** (`agentTools.ts`): "Reading example.com" while it runs, "Read example.com" after it.
  An approval gets a sentence only when the sentence is sure: a known tool, with its argument present, short and without hidden
  characters, and no argument that changes what is done (method, body, command and the like). Else the tool's name and all arguments are shown. What the
  sentence leaves out is counted beside Details ("and 1 more setting"). Text written by the model is never used as the description
  of what will run. Tested in `test/agent_view.test.tsx`.
- **One CodeEditor.** `CodeEditor` (`/code`) is the editor of every App screen, the SDK and the showcase. `diff`
  with `original` turns it into the diff view (original left, `value` right, the diff toolbar; right-side edits
  come back through `onChange`); the diff mode is drawn inside `CodeEditor.tsx`, with no separate diff
  component. A host needs no theme wrapper: unless `theme` / `accentColor` are passed, the editor reads the theme
  class on `<body>` or `<html>` and `--accent-color` and follows changes with a `MutationObserver` (Monaco themes take hex values, not
  CSS variables). Light themes are the keys whose `--bg-primary` is light. The frame is `--radius-lg` with no
  shadow; toolbar controls are `--control-h-sm` high with `--radius-md`. `monacoLoader.ts` bundles Monaco and its
  workers, so no editor loads from a CDN. Checked in the showcase page: it drew the plain editor and,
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
  `--shadow-overlay` over a 55% black backdrop; they were deleted. Escape closes only the newest
  open layer: `overlay/closeStack.ts` keeps one stack of dialogs, drawers, dropdowns, pickers and action menus. It lives on
  `globalThis`, because the App can load two copies of the SDK (source and `dist`). A handler in each part alone was not
  enough: the App's own Escape shortcut ran first and closed the dialog with what was typed in it. `useEscape(open, onClose)`
  is the hook for a new layer. Test: `test/close_stack_browser.py`.
  Dialogs stay on `--z-dropdown`, so a menu portalled from inside one (also `--z-dropdown`, later in the DOM)
  still draws over it.
- **One package for every UI part.** Icons, pickers, markdown, `ContextChip` and
  `RichHoverCard` used to live in a second package (the SDK package), which also held the
  extension client. Two packages meant two import styles for one UI and a base package that imported
  icons from outside itself. They moved here with `git mv` under the subpaths above; the client moved to
  `@cluaiz/extension-sdk/guest`. The App's look won where both existed: the pure component here is
  what the App renders, and App data enters only through wrappers on the App side, never through this package.
- **Split packages wrap this one.** Seven split packages (`icon`, `emoji`, `picker`, `editor`,
  `content`, `file`, `chat`) re-export a subpath of this package, `connect` re-exports
  `@cluaiz/extension-sdk/guest`, and `preview` holds its own viewers built on this package.
  `scripts/build-extension-packages.mjs` builds them with `@cluaiz/ui` and `@cluaiz/extension-sdk` marked
  external, so a component exists once, here. The alternative, copying the sources into each package, would let
  two copies of one component drift apart. `@cluaiz/sdk` depends on all eleven packages for a one-line install.
- **One icon picker.** `IconPicker` (with the App's project icon look) is the only
  picker. `multiple` turns on several icons with removable chips and a count; `IconPickerButton multiple`
  wraps it in a popover with Cancel and Done. The later multi icon picker (a second component with its
  own "Choose icons" modal) was deleted. Picked icons are saved as names, so `PickedIcon` draws a saved
  name; code that knows its icon imports it directly (`import { Folder } from '@cluaiz/ui/icon'`) and
  there is no function that looks an icon up by a name string.
- **A tool's icon comes from the tool.** `ToolIcon` draws a skill, plugin or connector from its own
  `icon_svg`, else its `icon_url` (the App passes the published package's logo), else the first letter of
  its name. Fixed icons per kind were ruled out (Layers, Box, Server, Zap, Blocks, Cpu were removed
  from the + menu, the @ list, Settings > Tools and the tool inspector). The SVG is drawn as a
  `data:` image, never inserted as markup, so a tool file cannot run script; the App's `DynamicToolIcon`,
  which inserted it as markup, was deleted. `LogoMark` draws a one-colour logo in the theme's text colour.
- **Compiled subpath `dist` exports.** `scripts/build-extension-packages.mjs`
  bundles every `@cluaiz/ui/*` subpath into `dist/<name>.js` with shared chunks (`dist/chunks/*.js`)
  so extensions and external consumers can import any subpath without a workspace source checkout.
  `types` also point at compiled `dist/types/packages/ui/src/<subpath>/index.d.ts` declarations
  (and non-React peer dependencies are marked `optional: true` in `peerDependenciesMeta`), so external
  consumers pass `tsc --noEmit --skipLibCheck false` without installing unused heavy peers. `sideEffects`
  preserves `./src/code/monacoLoader.ts` and `./dist/chunks/*.js`.
- **No old paths.** Files moved with `git mv`; the old SDK package paths and the App's
  re-export files were deleted, and every importer
  now names the subpath.
- **Inside the package, imports are relative** to the file, never through a subpath barrel, so
  no barrel imports itself.
- **Chat logic lives with ChatWindow.** `useChatSession` (local turns and a responder),
  `useAppChat` (stream through an App connection), `useSavedChat` (a chat the App saves), `useDictation`
  (microphone to text) and `chatExport` (Markdown and JSON export) are in `src/chat/`. The App's own
  dictation and export code only passes the App's audio API and store
  types to them, so the App and an extension run the same code. The alternative, one copy in the App and one
  in the SDK, had already drifted once (dictation timing).
- **`/chat` inlines Lottie assets.** `scripts/build-extension-packages.mjs` bundles `src/chat/index.ts` to
  `dist/chat.js` with the greeting and quick-reaction Lottie files inlined (`__CLUAIZ_GREETINGS__`), because a
  consumer has no `/emojis` folder. The App's build aliases `@cluaiz/ui/chat` back to the source, and also `/display`, `/table`, `/overlay`, `/select` and `/menu`.
- **The App sidebar column and ribbons are SDK parts.** `ResizableSidebar` (`/layout`) is the App's sidebar
  column from props: viewport (phone, tablet, desktop), collapsed rail, width with the drag border (260px to
  30% of the window), side, peek, floating and Islands. The App's side only reads
  its layout store and panel style and passes them as props. `LabelModal` (`/overlay`) and `ChatRibbon` with `TAG_COLORS` (`/display`)
  moved with `git mv` unchanged apart from imports. Since 2026-12-25 a ribbon without `:colour` is quiet (token colours), and a coloured one takes black or white text, whichever has more contrast. The nav `Sidebar` stays a separate component: it draws
  items from data, while `ResizableSidebar` holds the App's own sidebar content. Checked: the App web
  build before and after gave the same sidebar pixels at 1440px, 900px and 420px, and a drag moved the width
  352 to 412 and stopped at 432 (30% of 1440).
- **The App title bar is the SDK TitleBar.** The App's title bar code only passes the
  Tauri window calls, the logo and its two sidebar buttons to `TitleBar` from `/layout`.

## Checks

From the root of the repository that holds this package:

- `npm run build:extensions` bundles every subpath into `dist/` and emits its declarations with strict types;
  a type error fails the build.
- `npm run test:sdk-consumer` packs this package with the extension SDK and connect, installs them in a new
  project outside the repository and runs `tsc --noEmit --skipLibCheck false`, check, build and pack there.
  Run `npm run build:extensions` first: the packages are packed with `--ignore-scripts`, so they hold
  only the `dist/` that is already built, and their exports point into it.
- `npm run check:ui` (`scripts/check-boundaries.mjs` in this package; rule 11 lists imports that leave this
  package). It reports findings and exits 0.
- `npm run build:showcase` builds the component showcase from these components.

## Pending

| Item | Why it is open |
|---|---|
| Calendar inside DateDivider | `DateDivider` opens `Calendar` in a `Dropdown`, so `/display` depends on `/select`. |
| Swipe row | No component reveals a list row's actions on a swipe gesture; row actions open from `ActionListMenu` (`/menu`). |
