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
  with the context ring (`ChatContextRing`); a host's own composer gets the context line (`ChatContextMeter`) under it. Every part has a show* prop, on by default; `background` takes any CSS
  background; `header`, `messageList`, `composer`, `contextMeter`, `bottomBar` replace a part with your own node.
- Messages between people (a website visitor, the AI, a team) go through the same `ChatWindow`: a message with `from`, `form` or `system` is a bubble
  (`ChatPersonMessage`), one without them is drawn as before. Visitor left on `--bg-tertiary`; AI right on `--bg-secondary` with a border, its whole text as
  Markdown, never folded; team right in `--chat-bubble-bg-my`. What people write is drawn as typed, never as Markdown: a visitor cannot put pictures or
  dressed-up links in front of the team. The name stands over the first message of a writer. A `privateNote` has a dashed border and says so on each one.
  `delivery` is a clock, one tick, two ticks, and two ticks with the word "Read"; a `failed` message says "Not sent" with Try again. `typing` puts three dots
  behind the last message. The search and Copy take in the rows of a `form`. An answer of the AI does not scroll a team member down who reads further up.
- `Avatar` (`/display`): a person, 18 / 24 / 32 / 36 / 64 / 88px; `tone="accent"` for the one person a page is about. Picture, else the first letter, else the ghost of an unknown person. The online dot has its gap cut
  out by a mask. Agents have `ChatAgentAvatar`.
- `ChatSwipeRow`: one chat in a list of chats, the row of the App's chat list. It slides with the mouse or a finger: `startActions` lie behind the left end (42px
  each), `endActions` behind the right end (40px each); an action with `tone="danger"` is a `HoldButton`. `leading`, `titleStart`, `marks`, `footer` and `corner` (on hover,
  hidden during a slide) are the places for more. With `height` it is fixed and has no margin, for a list that draws only the rows on the screen; `focusable` puts it in the Tab order. One row is open at a time: opening another closes it.
- `ChatListRow`: `ChatSwipeRow` for a chat with a person, always 59px with its gap (`CHAT_LIST_ROW_HEIGHT`). It adds the dot for online, ticks, who wrote last, how long the person waits
  and what is unread. The menu button comes on hover; a right click, a long press and the menu key call the same `onMenu`. Parts the search found are marked with `hits`.
  `id` puts `data-chat-row` on the row, so a page can give the focus back to it. A tag is a `ChatRibbon`: `--text-2xs`, no capitals, `PLAIN_RIBBON` token colours unless the
  tag names a colour; then its text is black or white by real contrast. Of several tags the first is drawn, with "+1".
- `ChatSelectionBar`: under a list while chats are selected: the number, "Select all", and up to four actions as icon over word in equal columns, so it holds at
  a width of 260px. `note` says why an action is off; `busy` replaces the actions while the work goes on.
- Red words and red fills with words take `DANGER_TEXT` and `DANGER_FILL` (`button/dangerColours.ts`), used by `HoldButton` and `ChatSelectionBar`: at least
  4.5:1 in every theme. `--status-error` as the colour of words has 2.6:1 on the red face of a light theme.
- `useChatRowKeys`: one Tab stop for a list of `ChatListRow` of any length (`tabStop` on the row); arrows, Page Up and Down, Home and End move the focus, also
  to rows that are not drawn yet. A slid row closes when selecting starts.
- `LabelModal` (`/overlay`): the label dialog. Its words say "label"; a label without a colour has the colour its ribbon has in the list (`ribbonColorOf`).
  With `editing` it changes one label: the same name field and colours, without the list.
- `ChatPersonLabel`: avatar, name and one quiet line. `sm` stands in the bar of a chat, `lg` in the middle on top of a details pane.
- `ComposerFrame`: one row (no left toolbar parts: [+] [field] [voice] [Send]) is a pill (--composer-r = 0.75 x --control-h); split eases back to
  --radius-lg over --motion-normal. The input box around the prompt content (--radius-lg box, glow border on hover and during voice input, file drop zone, dashed border for a
  private chat). Used by `ChatWindowComposer`.
- `AttachmentCard`: a file card in the input and in a sent message. With `seconds` it is a short recording: the
  picture card with the clip in a loop (`RecordingPreview`), playing without sound, only while it is seen, and still with
  Reduce motion. `note` is a short line under the size; in the input the host gives it with `recordingNote`, so it
  follows the chosen model.
- + menu rows (`ChatMenuItem`): `hint` is a sentence under a row, for example why it is disabled.
- `ComposerSendButton`: the round button at the right end. `composerSlot` is its one rule: Stop while an answer
  streams, Send with text or an attachment, Call when there is nothing to send and the host passes `call`. Size and
  place never change, only the icon. A click within 400 ms after it became Call is dropped, so a double click on Stop
  or Send starts no call.
- A voice call: the top row of the box has the time, the short line and the settings icon (`ChatCallTop`, 1.25rem high); the text and the
  tools stay under it, with one border and no divider. Right end of the tool row: microphone and End, which is Send while there is something
  to send (`ChatCallButtons`). What the user must know (a note, no connection) stands in the same top row,
  the title left and the hint or a button right, cut with an ellipsis when it is long, so the box never changes its height for it. A call that
  ended or could not start is a pill that floats over the box.
- The line bends to an arrow under the pointer, with the keyboard on it and while it is held: up, or down in the large form. That bend is its
  focus sign. There are two forms, small (76px) and large (up to the middle of the free height, 40% in an empty chat); a click or a pull goes from one to the other, and a pull
  that ends on the way goes to the nearer one.
- The voice (`ChatCallStage`, `voice/`) stands on the box from its left end to its right one, never past them, in both forms, without box, border
  or background. Its light also falls on the top of the box and, soft and in the same colours, around it. The border stays thin and
  plain; with the keyboard in the box it takes the colours of the voice. In a call the box has no glow under the pointer.
- The messages keep their usual distance to the box. The voice lies over their end, which grows dim towards the box; above it they stay in sight and in
  use, also in the large form. A card on the box and the greeting of an empty chat are never covered: there the voice has room of its own.
- Every state has its own movement (`voice/wave.ts`): the user's sound runs from both ends to the middle, the answer's from the middle to the
  ends; connecting, two lights meet; writing down, pulses run to the right; thinking, one light wanders; preparing the voice, a light opens in
  the middle. In silence the voice is dim and nearly still. A new note makes the voice shiver once. With Reduce motion the busy states
  stand still and nothing shivers.
- Styles: Orb, Silk, Aurora, Bars, Halo, Sphere, Dots, Line, Liquid, Plasma, Sparks, Voice, Mascot (from the App's logo), Pulse, Cloud, Glow. Colour "Theme" is the accent between its two neighbours on the
  colour wheel; a grey accent gives three steps between it and the background with a breath of cold and warm light, because one grey is a flat
  shape. "My mix" is 1 to 16 colours, 8 in a row, drawn a little softer than picked: strong colours that glow side by side hurt the eyes.
  The settings hold only the style and the colours; eight ready mixes are a start for a mix of one's own.
- Lengths over the box are in the box's own px. The App zooms what is inside a narrow chat (`src/styles/components.css`), so the chat and the
  box count differently: `zoomOf` in `callLayout.ts` gives the factor. Without it a gap opens between voice and box under 640px.
- `ChatCallTalkButton`: takes the round button's place in a call that is not hands-free, with the same right edge and height. Hold it, or press once
  to start and once to send (Enter and Space too). It takes the keyboard focus over from Call, and a closing strip gives it back.
  With text in the field it is a round, quiet microphone beside Send.
- The composer's tool row (`data-composer-tools`): 26px high, 28px on touch, `--text-xs` words. The words stay in a narrow chat; under 290px of
  chat width only the icons are left.
- `ChatContextRing`: the context as a ring in that row. Text colour up to 50%, then slowly `--status-warning` (75%), then `--status-error` (100%).
- `ChatAgentAvatar`: a small face made from the agent's name, 18 / 24 / 32 / 40 / 64px. 12 colours, 4 heads, 4 tops, 3 eyes, 3 mouths. Only agents
  have faces, never the voice. An accent ring turns while the agent works; done, waiting, failed and stopped are a sign in the corner.
  `quiet` (in a stack, or beside the word of the state): no sign on the face, and a slow ring in the face's light colour. `over` ("+2"): the face lies
  blurred (0.6px) under a layer of its own dark colour, a bit stronger behind the text. The text has at least 4.5:1 on each of the 12 colours, in each theme.
- `ToolCallAccordion`: the row of a tool call. `link` is a button beside the name; `card` is what the call made, drawn by the host and always in sight under the row,
  also while the row is closed.
- `ChatAgentsMenu`: the agents of the chat, at work or finished, as an item of the tool row, and the list it opens: name, state, time, task, what it does now,
  its steps. The item is a stack without words: 24px faces, each 6px over the one before with a 2px gap cut out of the lower one (a mask, so it has the
  colour of what lies behind), three clear faces and the next one under "+N". Who works comes first. A red dot says that something failed; when nobody works the
  faces are less saturated. The pointer or keyboard focus shows a card with the counts and up to five names and states; not while the list is open. There is no progress bar, because no progress is known. The agent whose question stands on the box is first and has the answer buttons here too.
- `ChatJobCards`: the question of an agent on top of the box, seen without a click. `useOneQuestion` keeps it until it is answered; a newer one waits behind it.
- `ChatJobResultCard`: an agent in the chat: face and name on top, its task under them, then the text over the whole width.
- `ChatAgentProfile`: `w-md` (28rem) panel with a left border, or a Drawer.
- `ChatVisual` (`chat/visual/`): a `chart`, `stats` or `mermaid` block of an answer. `blockKind` says which blocks are one. A chart is a figure
  with `--radius-lg`, a thin border and the page colour; title left, table and copy buttons right. Eight hues in a fixed order, a ninth series is grey;
  text, lines and ground come from the theme. Under 440px the legend goes below a ring, and long names are cut. Number cards share the row, 9rem at least.
- `ChatArtifactCard`: a page, drawing or document of an answer as a 64px card: icon, name, kind and number of lines. While it is written it says
  "Writing" with a turning mark. The open one has the accent border; a second click closes it.
- `ChatArtifactView`: the same artifact in the side pane or a `Dialog`: `PageBar` with `Tabs` (Preview, Code), Copy, Download (`download={false}` leaves it out, for a file that is on this computer already), Maximize, Close. The
  preview is a closed frame on white (`chat/visual/README.md` says what it stops and what not); a line above it names the hosts a page wants files from, another
  one says when the page could send out what is in it. A page whose protected frame does not answer is not started; its line has **Try again** and **Open anyway**.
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

## Input and TextArea variant="underline"

`<Input variant="underline">` and `<TextArea variant="underline">` are text on a line (`ui-field-line` in tokens.css), for a heading or a
paragraph that is edited where it stands. Font, size, weight, line height and colour are inherited, and the line hangs below the text without
taking room, so nothing moves when the text becomes a field. A TextArea is always as tall as its text, or its placeholder (`minRows` and
`maxRows` still hold); the text beside it on the page needs `white-space: pre-wrap` and `overflow-wrap: anywhere` to break at the same places.
The line is thin and `--text-muted`, `--text-primary` with the focus, and `--status-error` with `error`. A label stands above.
`sizeVariant` and `labelPosition` do nothing. A form of several fields uses the default box.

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

## DataTable

`DataTable` (`@cluaiz/ui/table`) is the one table for lists of any length. Only the rows on the screen (and 12 beside them) are in the page.
It knows nothing about the records: columns are data (`id`, `label`, `width`, `minWidth?`, `maxWidth?`, `align?`, `sortable?`, `resizable?`,
`title?`, `render(row)`), rows come from `rowCount`, `getRow(index)` and `rowKey(row)`. A row that is not loaded is drawn as grey bars, and
`onNeedRows(start, end)` asks the host for it. Sorting, searching and paging are the host's: `sort` with `onSortChange`, and `listKey`, whose
new value scrolls to the first row.

- Rows are `--control-h-md` high (`size="sm"`: `--control-h-sm`), one line of `--text-sm` each; the header has `--bg-secondary`. The header and
  the first column stay in place. When the first column would cover more than half of the table it scrolls with the others.
- Columns share the room that is left until the user sets a width: drag the edge of a header, double click it to reset, or Shift with the left
  and right arrow keys on the header. A resize changes CSS variables of the root, so no row draws again.
- It is an ARIA grid with one Tab stop. Arrow keys, Home, End, Page Up and Page Down move the active cell (with Ctrl: first and last row), Enter opens the
  row or sorts, Space selects, Shift with Space or a click selects a range, Ctrl+A selects the loaded rows.
- `selection` is `{ mode: 'rows', keys }` or `{ mode: 'matching', except }`. The second means everything the search matches, rows that are not
  loaded included, so the keys are never listed. `TableSelectionBar` says which of the two it is. Draw it in place of the row of tools and at
  the same height: if it pushed the table down, the next click would hit another row.
- `layout="list"` is for a narrow screen: rows of one and a half `--control-h-md` with room for two lines, and no header in sight.
- `error` wins over `loading` (grey rows), which wins over `empty`. Look: `ui-table*` in tokens.css.

`PeriodFilter` chooses a time (recent, a month, own dates); `periodRange` turns it into two moments for a server. `TablePlace` is the line under a long table: which rows are
seen, of how many, and the way to both ends. `DataTable` tells it with `onSeen`.
`TableExportDialog` asks for the format (Excel, CSV, JSON), the rows and the columns, reads page by page with progress and Cancel, and shows the check only at the end. `tableFile` writes the
file without a dependency: text that a table program would run as a formula gets a leading `'` in CSV and is plain text in Excel. `askFilePlace` opens the save window of the system, else it hands a download over.

`useVirtualRows` is the same row window for a list that is not a table. A browser cuts elements at about 33 million px, which is 800,000 rows.

## DataBoard

`DataBoard` (`@cluaiz/ui/table`) shows cards in columns, for example leads by stage. Each column is a list of its own (`count`, `getItem`,
`onNeedItems`, `total`, `loading`, `error`) with its own scroll, and only the cards in sight are in the page. All cards are `--board-card-h` high, room for three
lines; `renderItem` draws the inside. A card moves by dragging, or with the keys: Space lifts it, left and right choose the column, Space puts
it down, Escape cancels; a line at the bottom says so while a card is lifted. The host moves the card in `onMove(item, to, from)`; without
`onMove` nothing can be moved. Each column is a listbox and the board is one Tab stop. A touch screen has no dragging, so the page that opens
a card also needs another way to choose the column, such as a Dropdown. Look: `ui-board*` in tokens.css.

## FactList and TimeLine

Labels and times are `--text-secondary`: they are read, not hints.

`FactList` (`@cluaiz/ui/display`) is label and value, one pair in a row, for the facts of a person, a lead or a file. Long values wrap; a value
that is not there says `emptyText` ("Not given"). `TimeLine` (`@cluaiz/ui/display`) is what happened, one after the other: `text`, `time`, `detail?`
and `tone?` for the point. It draws the items in the order it gets them. A tone is never the only sign; the text says it too.

## BarList and BarChart

One measure in `--accent-color`. `BarList` (`@cluaiz/ui/display`) is lying bars on a `--bg-tertiary` track, each with its label and number; `max` is a
full bar. `BarChart` (`@cluaiz/ui/display`) is standing bars over time: the line above names the highest bar, the others are at 45%, and the pointer
or the arrow keys choose another. `labels="all"` is for few bars (12 at most): each has its label, and the last bar stands out. The number is always in words too, so nobody has to read a height.

`placeholderOnFocus` of `ChatWindowComposer` and `InlinePromptInput` keeps the hint until something is typed, for a hint about a key such as `/`.

## EventCalendar

`EventCalendar` (`@cluaiz/ui/display`) shows events in a month, a week or a day; to pick a date there is `Calendar`. It only shows and moves: on which
days something falls is known by the caller. `filled` is what a person planned, `dashed` is what runs by itself, and red text is late or failed; the
label says each of these in words too. A click on a day or an hour chooses it and `detail` opens there in place, under the week or over the hours.
A month shows three lines a day, then two and "+ n more". Below 560px a day of the month has marks in place of titles, and a week shows the hours
of one day. Events are dragged with the mouse or a pen; with the keyboard Alt and an arrow key move the event in focus. The arrow keys walk over the
days of a month, Page Up and Page Down turn it.

## CardGrid, AreaStrip and NumberTable

`CardGrid` (`@cluaiz/ui/display`) is a dashboard that the user puts in order. Four columns with room, two on a phone; a card is `small` (one), `half` (two) or
`full`. With `editing` every card shows a grip, its sizes and remove, and what is inside does not answer. The grip is dragged, or moved with the arrow keys, Home and End.
The host keeps the list it gets in `onItemsChange`. While editing, one new card is scrolled into sight and marked with an accent edge for 2.5 seconds. `AreaStrip` is the areas of a page one under the other: the stronger the colour of an area, the more attention it had; the
value stands beside it in words. `NumberTable` is the numbers of a chart as a small table; for long or sorted lists use `DataTable`.

`BarList` rows with `onOpen` are buttons. `ChatChart` has `frame={false}` for a chart that already stands in a card.
