# Cluaiz design foundation

Every size, padding, border, radius, shadow, height, layer, duration and font in a Cluaiz component
comes from a CSS variable (a token) in `packages/ui/src/theme/tokens.css`. Global settings change the tokens, so a
change applies everywhere at once. Outside apps import the same tokens and look like part of the App.

## Rules

1. Components use only these tokens: no `px` values, no hex colours and no custom shadow in a
   component file.
2. A component has fixed size variants (`sm`, `md`, `lg`) that map to the control height and control
   padding tokens.
3. Cards, panels and dialogs pick one shadow from the shadow scale. Nobody writes a new shadow.
4. Changing a global setting changes tokens only. No component code changes.
5. `px` values, hex colours and `box-shadow:` written outside `theme/` are flagged by the design
   check script (added with the components step).
6. Custom UI reads tokens (`var(--space-4)`) or `useTheme()`. It never sets them; `ThemeRoot` and the
   App's settings do.

## How settings reach the tokens

| Setting (Settings > Theme) | What it sets | Tokens that follow |
|---|---|---|
| Text size | `--text-scale` (1 at the default 14px) | `--text-*` (control heights and icons stay fixed; only the text inside scales) |
| Compact mode | root font size 93.75% | every rem token: `--space-*`, `--control-h-*`, `--control-px-*`, `--control-gap`, `--text-*` |
| Radius (from the theme) | `--radius-*` | radius group |
| Border strength | `--border-color`, `--text-secondary`, `--text-muted` | colour of every border, secondary and muted text |
| Reduce motion | class `reduce-motion` on `<html>` | `--motion-*` become `0ms` |
| Theme and accent | colour variables, `--popup-shadow` | colour group, `--shadow-overlay`, `--focus-ring-color` |
| Panel shadow | `--panel-shadow` on the frame (`src/core/panelStyle.ts`) | panel shells only |

## Token groups

Defaults are the values the App already used most often when the tokens were added, so moving a
component onto tokens does not change how it looks.

| Group | Tokens | Default | Changed by | Use it for |
|---|---|---|---|---|
| Colour | `--bg-*`, `--text-*`, `--border-color`, `--accent-*` | from the theme | theme, accent, border strength | every colour |
| Typography | `--text-xs ... --text-6xl`, `--text-px-7 ... --text-px-17`, `--font-sans` | Tailwind sizes times `--text-scale` | text size, font, compact | all text |
| Spacing | `--space-unit`, `--space-0 ... --space-12` | unit 0.25rem; step N = N times the unit | compact | padding, margin, gap |
| Control height | `--control-h-xs`, `--control-h-sm`, `--control-h-md`, `--control-h-lg` | 1.75rem, 2rem, 2.25rem, 2.5rem | compact | buttons, inputs, selects, tabs |
| Control padding | `--control-px-sm`, `--control-px-md`, `--control-px-lg` | 0.75rem, 1rem, 1.5rem | compact | side padding of a control of that size |
| Control gap | `--control-gap` | 0.5rem | compact | space between icon and label in a control |
| Radius | `--radius-none`, `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-xl`, `--radius-full` | 0, 4px, 8px, 12px, 16px, 9999px | theme radius base: sm = max(2px, base x 0.5), md = base, lg = base x 1.5, xl = base x 2 | see Radius rules |
| Border width | `--border-w-hair`, `--border-w-1`, `--border-w-2` | 0.5px, 1px, 2px | none | hair: dense tables; 1: default border; 2: selected or strong edge |
| Shadow | `--shadow-none`, `--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-inset` | Tailwind shadow-sm, -md, -lg, -inner | none | sm: small raised items; md: cards; lg: floating cards; inset: pressed wells |
| Shadow overlay | `--shadow-overlay` | `--popup-shadow` (strong on dark themes, soft on light) | theme | menus, popups, dropdowns (dialogs use `--shadow-lg`) |
| Icon size | `--icon-xs`, `--icon-sm`, `--icon-md`, `--icon-lg` | 12px, 14px, 16px, 20px | fixed | xs: inside badges; sm: in sm controls and lists; md: default; lg: headers |
| Layers | `--z-base`, `--z-dropdown`, `--z-overlay`, `--z-modal`, `--z-toast`, `--z-tooltip` | 0, 50, 100, 200, 9999, 99999 | fixed | stacking order; never write a raw z-index |
| Motion | `--motion-fast`, `--motion-normal`, `--motion-slow` | 150ms, 200ms, 300ms | reduce motion (0ms) | fast: hover and press; normal: open and close; slow: large panels |
| Easing | `--ease-standard` | cubic-bezier(0, 0, 0.2, 1) | none | every transition |
| Focus | `--focus-ring-w`, `--focus-ring-color` | 1px, `--accent-color` | theme, accent | keyboard focus outline of every control |
| Sidebar | `--sidebar-w`, `--sidebar-w-collapsed`, `--sidebar-mark-w` | 352px, 52px, 3px | fixed | Sidebar width open and collapsed (the App's default sidebar width and icon rail); width of the active edge mark |
| Title bar | `--titlebar-h`, `--window-close-bg`, `--window-close-text` | 2rem, Tailwind red-500, white | fixed | TitleBar height; hover colours of the window Close button |
| Divider | `--divider-line-w` | 1.5px | fixed | Line of the ResizableDivider between split panes |
| App frame | `--right-panel-w` | 20rem | fixed | Width of the AppFrame right panel (the App's right panel) |

## Radius rules

One scale, derived from the theme's `--radius-base` by `deriveRadii()`: `--radius-none` 0, `--radius-sm` max(2px, base x 0.5),
`--radius-md` base, `--radius-lg` base x 1.5, `--radius-xl` base x 2, `--radius-full` 9999px. A base of 0 sets every step to 0.
In Tailwind write `rounded-[var(--radius-md)]`; `npm run check:ui` rule 8 flags any other `rounded*` class in `src/`
(only `rounded-[inherit]` and `rounded-none` are allowed) and rule 9 flags the removed names (`--radius-btn`, `-badge`, `-card`, `-modal`, `-pill`).

| Step | Default for |
|---|---|
| `--radius-md` | Button, IconButton, Input, TextArea, Select trigger, tab and segment items |
| `--radius-sm` | Badge, Tag, Tooltip, Chip, ContextChip, inline code |
| `--radius-lg` | Dialog, Card, panels, Sidebar rows, SelectableCard, Accordion, CodeBlock |
| `--radius-xl` | Drawer, menus and dropdowns, popovers, toasts |
| `--radius-full` | Toggle track and thumb, pill counters, avatars, dots |

Nested radius rule: outer radius = inner radius + padding, never the same radius inside and out. A container sets
`--nest-r` (its radius) and `--nest-p` (its padding) and takes `.nest-outer`; a rounded child takes `.nest-inner`, which
computes `max(0px, calc(var(--nest-r) - var(--nest-p)))` (`packages/ui/src/theme/tokens.css`). Used by the Filter, MultiLevel and Custom dropdown
menus. The Tabs segment and track rows use `--radius-lg`, which equals `--radius-md` (one radius, owner 2026-12-13).

## Using the tokens

In CSS:

```css
.my-toolbar-button {
  height: var(--control-h-sm);
  padding: 0 var(--control-px-sm);
  gap: var(--control-gap);
  border: var(--border-w-1) solid var(--border-color);
  border-radius: var(--radius-md);
  transition: background-color var(--motion-fast) var(--ease-standard);
}
.my-toolbar-button:focus-visible {
  outline: var(--focus-ring-w) solid var(--focus-ring-color);
}
```

In Tailwind classes, wrap the token: `h-[var(--control-h-md)]`, `gap-[var(--space-2)]`,
`shadow-[var(--shadow-overlay)]`, `z-[var(--z-modal)]`.

## Icons

Static icons go through one component, `Icon`, from `@cluaiz/ui/icon` (`src/icon/Icon.tsx`):

```tsx
import { Icon, Lucide } from '@cluaiz/ui/icon';

<Icon icon={Lucide.Sun} />                         // decorative, md size
<Icon icon={Lucide.Star} size="sm" label="Starred" /> // has a meaning of its own
```

- `icon` takes the icon component itself. Any component that draws one SVG and accepts `className`
  and `style` works: a lucide icon or a local SVG component.
- `size` is `xs`, `sm`, `md` (default) or `lg` and maps to `--icon-xs` ... `--icon-lg`. There is no
  number size; a Tailwind `w-4 h-4` in `className` does not change the size.
- Colour is the parent's text colour (`currentColor`). Set the colour on the parent or with a text
  colour class.
- Without `label` the icon is decorative (`aria-hidden="true"`). With `label` it gets `role="img"`
  and `aria-label`. Give a label only when no text next to the icon already says the same thing.
- Lucide icons come from `@cluaiz/ui/icon` under the `Lucide` namespace (`src/icon/lucide.ts`, also
  `@cluaiz/ui/icon/lucide`), not from
  `lucide-react` directly. The list there is named one by one so the build keeps only those icons;
  add a name to use another one.
- Animated icons (hover and tap animations) live in `src/icon/animated`. A single frame icon file is
  `@cluaiz/ui/icon/animated/<name>` (for example `@cluaiz/ui/icon/animated/x`).
- Features import animated icons as named imports from `@cluaiz/ui/icon` (`src/icon/animated/named.tsx`):
  `import { Search, Trash2 } from '@cluaiz/ui/icon'`. There is no look-up by a name string; an icon
  picker that saves names draws them with `PickedIcon` from `@cluaiz/ui/picker`. Each export draws what
  `Icons.<Name>` draws. The `Icons` Proxy pulls every lucide and animated icon into the bundle, so new
  code does not use it; add a missing name to `named.tsx` in the group the Proxy would pick.
- `npm run check:ui` rule 7 counts direct `lucide-react` imports in `src/features` and
  `src/components`, so the move to `Icon` can be measured.

## Sidebar

`Sidebar` (`packages/ui/src/layout/Sidebar.tsx`) is a navigation column drawn only from props. The caller
passes the data and keeps the state; the component reads no store.

```tsx
import { Sidebar } from '@cluaiz/ui/layout';
import { Lucide } from '@cluaiz/ui/icon';

<Sidebar
  sections={[{ id: 'main', title: 'Pages', items: [{ id: 'home', label: 'Home', icon: Lucide.Star, badge: 3 }] }]}
  activeId={active}
  onSelect={setActive}
  collapsed={collapsed}
  onCollapsedChange={setCollapsed}
  header={<Logo />}
  footer={<SettingsButton />}
/>
```

- Items are data: `{ id, label, icon?, badge?, children? }`. Expanded, sections show their title and
  children are indented under their parent. Collapsed, it is a rail of square icon buttons with the label
  in a tooltip; sections are split by a line and only top-level items show.
- Every item is a button. Arrow Up and Arrow Down move focus between items, Home and End go to the first
  and last. The active item has `aria-current="page"`.
- `onCollapsedChange` shows the collapse button; leave it out to hide it. `side="right"` moves the border,
  the active mark and the toggle icon to the right side.
- The look is the `ui-sidebar` rules in `packages/ui/src/theme/tokens.css`, copied from the App's sidebar
  (`src/components/layout/SidebarIconRail.tsx`, `SidebarButtons.tsx`, `SwipeableChatCard.tsx`,
  `SidebarContent.tsx`). The App's own sidebar does not use this component yet.
- A section may carry an `action` (such as an add button) shown at the end of its heading.
- `SidebarNav` is the same rows without the column (no width, border, header or collapse): for a view whose
  list sits inside a panel that already has a frame, such as the App sidebar's Agents list. It takes
  `sections`, `activeId`, `onSelect`, a required `aria-label` and an optional `footer` kept at the bottom.

## TitleBar

`TitleBar` (`packages/ui/src/layout/TitleBar.tsx`) is the window title bar drawn only from props.

```tsx
import { TitleBar } from '@cluaiz/ui/layout';

<TitleBar
  icon={<Logo />}
  title="Cluaiz"
  left={<MenuButton />}
  onMinimize={minimize}
  onMaximize={toggleMaximize}
  onClose={close}
  maximized={isMaximized}
  controlsSide={isMac ? 'left' : 'right'}
/>
```

- Each window button shows only when its callback is given; leave all three out in a browser. The caller
  decides the side (`controlsSide`) and whether the bar shows at all; the component does not detect the
  platform.
- The title group and the empty center area carry `data-tauri-drag-region`, the attribute the App uses, so
  pressing there moves a Tauri window. Buttons inside the slots stay clickable. `dragRegion={false}` drops it.
- `bordered={false}` removes the line under the bar (the App does this in the floating panel style).
- The look is the `ui-titlebar` rules in `packages/ui/src/theme/tokens.css`, copied from the App's title bar
  (`src/components/layout/TitleBar.tsx`). The App's own title bar does not use this component yet.

## SplitView

`SplitView` (`packages/ui/src/layout/SplitView.tsx`) shows two panes with the SDK `ResizableDivider`
between them.

```tsx
import { SplitView } from '@cluaiz/ui/layout';

<SplitView
  primary={<Chat />}
  secondary={<Editor />}
  size={share}            // primary pane share in percent; or defaultSize={50} without size
  onSizeChange={setShare}
  minSize={20}
  maxSize={80}
  secondaryCollapsed={!editorOpen}
/>
```

- `direction="horizontal"` (default) puts the panes side by side, `vertical` stacks them. `reversed` puts
  the secondary pane first, like the App's swap layout button; `dividerAction` shows such a button on the
  divider on hover.
- Sizes are percent shares of the primary pane, kept between `minSize` and `maxSize`.
- The divider is a focusable `role="separator"` with `aria-valuenow`. Arrow keys move it by `keyboardStep`
  percent (default 2), Home and End go to `minSize` and `maxSize`. Drag works with the mouse.
- `ResizableDivider` takes `orientation` (`vertical` default, `horizontal` for stacked panes) and passes
  other div attributes to the handle.
- The look is the `ui-split` rules in `packages/ui/src/theme/tokens.css`, copied from the App's chat split
  (`src/features/chat/components/ChatWorkspace.tsx`, `ChatSplitSidePane.tsx`). The App's splits do not use
  this component yet.

## AppFrame

`AppFrame` (`packages/ui/src/layout/AppFrame.tsx`) is the window layout made of slots only: the title bar on
top, then one row with the sidebar, the main content and an optional right panel.

```tsx
import { AppFrame, TitleBar, Sidebar, SplitView } from '@cluaiz/ui/layout';

<AppFrame
  titleBar={<TitleBar title="Cluaiz" />}
  sidebar={<Sidebar sections={sections} onSelect={open} collapsed={collapsed} />}
  main={<SplitView primary={<Chat />} secondary={<Editor />} />}
  rightPanel={showInfo ? <Info /> : undefined}
/>
```

- Every slot except `main` can be left out. The main content is a `<main>` element; the right panel is an
  `<aside>` named by `rightPanelLabel`.
- `sidebarSide="right"` mirrors the row like the App: sidebar on the right edge, right panel on the left.
- `overlay` is drawn over the whole frame, for a window-wide tint or a modal host.
- The look is the `ui-frame` rules in `packages/ui/src/theme/tokens.css`, copied from the App's shell
  (`src/components/layout/AppShell.tsx`). The App's shell does not use this component yet.

## Chat (`@cluaiz/ui/chat`)

The chat parts are the ones the App's chat renders, moved out of `src/features/chat/components` so the
App and the SDK use the same code. Each takes props only; the App keeps the stores and Engine calls.

- `ChatWindow`: the whole chat window the App renders (`ChatWorkspace.tsx`). Header (`ChatWindowHeader`): model
  top-left (`modelPlacement` 'header'), or in the composer toolbar ('composer'), or hidden ('none'); Search this chat
  (`ChatSearchField`) with its filter menu; the "..." menu (`menuItems`); close. Messages (`ChatWindowMessageView`):
  files, thinking, tool calls, Markdown, sources, speed line, reactions, Read aloud. Composer (`ChatWindowComposer`)
  and the Context line (`ChatContextMeter`). Every part has a show* prop, on by default; `background` takes any CSS
  background; `header`, `messageList`, `composer`, `contextMeter`, `bottomBar` replace a part with your own node.
- `ComposerFrame`: one row (no left toolbar parts: [+] [field] [voice] [Send]) is a pill (--composer-r = 0.75 x --control-h); split eases back to
  --radius-lg over --motion-normal. The input box around the prompt content (--radius-lg box, glow border on hover and during voice input, file drop zone, dashed border for a
  private chat). Used by `ChatWindowComposer`.
- `ComposerSendButton`: the round button at the right end. `composerSlot` is its one rule: Stop while an answer
  streams, Send with text or an attachment, Call when there is nothing to send and the host passes `call`. Size and
  place never change, only the icon. A click within 400 ms after it became Call is dropped, so a double click on Stop
  or Send starts no call.
- `ChatCallStrip`: a voice call on top of the box, on the `ComposerAttachment` card: state, time, Pause, End, or why a
  call cannot start. In an empty chat it lies over the gap above the box (the greeting moves up), so the centred box
  stays in place. The state is always in words, also in a polite status region. While somebody is heard, bars in front of the
  time follow the real loudness (`voiceWave`, shared with `VoicePill`): text colour for the user, accent for the answer, none
  with Reduce motion.
- `ChatCallTalkButton`: takes the round button's place in a running call, with the same right edge and height. Hold it, or press once
  to start and once to send (Enter and Space too). It takes the keyboard focus over from Call, and a closing strip gives it back.
  Text in the strip has a contrast of 4.5:1 or more in all eight themes. With text in the field it is a round, quiet microphone beside Send.
- `CollapsibleUserMessage`: the user message text; past 180px it folds to 170px with Show more / Show less.
- `MessageTelemetry`: the speed line under an answer (TPS, time, TTFT, tokens).
- `WaitingIndicator`: the dots `Spinner` and a status label until the first token. The last three are used by
  `ChatMessageBubble`.

`ContextChip` (`@cluaiz/ui/display`), `MarkdownRenderer` (`@cluaiz/ui/markdown`)
(`@cluaiz/ui/feedback`) are the App's own look: the App renders them through the wrappers in
`src/components/connected/`, which add its workspace actions and store data. There is no second copy.

## Adding or changing a token

A new token goes into `packages/ui/src/theme/tokens.css` with a comment that says where its default comes from,
and into the table above. A token is never renamed in one place only: every component and this file
change in the same commit.

## Button variant="bare"

`<Button variant="bare">` renders only the class `ui-btn-bare` (tokens.css): a native button reset plus the
focus ring (`--focus-ring-w`, `--focus-ring-color`) and the disabled look. The rule sits in
`@layer components`, so the caller's Tailwind classes (padding, background, border, text) win over it. `size` is ignored. Use it when a
caller styles a custom button itself; the other variants sit on `.ui-btn` in `src/styles/components.css`,
whose colour rules use `!important` (so callers needed `!` classes to change them). Their look is unchanged.
Note: `.ui-btn:focus-visible` there sets `ring:`, which is not a CSS property, so the old variants show no
focus ring of their own beyond the browser default.

## Input and TextArea variant="bare"

`<Input variant="bare">` and `<TextArea variant="bare">` render `ui-input-bare` / `ui-textarea-bare`
(tokens.css) instead of the field box (`ui-field-box`): no background, padding or height, only the focus
ring and the disabled look. `label`, `sizeVariant`, icons and `clearable` are ignored; TextArea `autoResize`
still works. The rule sits in `@layer components`, so the caller's Tailwind classes win. Use it only for a field
inside another control (the chat composer, a hidden colour input); every form field uses the default box.

## IconButton iconSize

The size rules size the direct child svg from `var(--ui-icon-btn-icon, var(--icon-sm|md|lg))`.
`<IconButton iconSize="1.125rem">` (or a number of px) sets `--ui-icon-btn-icon` on the button, so a custom
icon size needs no `!` classes. Without `iconSize` the variable is unset and the look is unchanged.
`size="xs"` is 28px (`--control-h-xs`, the old `w-7 h-7` close buttons) with the `--icon-sm` icon.

## Slider

`ElasticSlider` is the only slider (owner, 2026-12-13; RangeSlider and WakeSlider were removed). It has the box
of Input and Button md (`--control-h`, `--radius-md`, `--space-md`, `--text-base`), a filled background and no
border: label at the left, tick dots in the middle, the value or percent at the right, and a native range
input over the track for keys and screen readers. CSS: `ui-elastic*` in tokens.css.

## Dropdown in forms

`Dropdown` (single select) takes `value` (controlled) or `defaultValue` (uncontrolled; it keeps its own state). With `name`
or `required` it renders a visually hidden text input that holds the current value, so the value posts
with the form and `required` blocks submit while it is empty (a `type="hidden"` input would skip browser
validation). Focus on that input moves to the trigger. The trigger gets `aria-required`.

## Tabs

`Tabs` (`@cluaiz/ui/navigation`) is the one tab component: rows of tabs, one-of-many switches (the old
SegmentedControl), vertical section lists and editor file tabs. Props: `items` (`id`, `label`, `icon?`,
`badge?`, `disabled?`, `title?`, `panel?`, `onClose?`), `value`, `onChange`, `variant` (`underline | pill |
segment | sidebar | attached | track`), `size` (`sm | md | lg`, height and padding from `--control-h-*` and
`--control-px-*`), `fullWidth`, `overflow` (default on: tabs that do not fit move into a "More" Dropdown at
the end; the selected tab stays shown), `moreLabel`. `track` is a bordered track whose selected item is a solid chip
in the text colour; `.ui-track` is the same track for a group of icon buttons. It is an ARIA tablist: only the selected tab is a Tab stop, Arrow keys (Up and
Down in the sidebar variant), Home and End move the selection and skip disabled tabs. Look: `ui-tabs` in
tokens.css; the rules are FOUNDATION.md section 11.

## SelectableCard

`SelectableCard` is a card button with a selected state, copied from the port preset cards in
`src/features/settings/components/ConfigurePortModal.tsx`. Slots: `title`, `description`, `icon`; children
go under them. `selected` shows the accent border, the 10% accent fill and a check mark. Alone it is a
toggle button (`aria-pressed`); inside a `role="radiogroup"` pass `role="radio"` and it uses
`aria-checked`. `monoTitle` gives the port presets' monospace title. Look: `ui-selcard` in tokens.css.
