# Foundation

The values every screen of the App, the SDK showcase and extensions is built from. Each one is a CSS
variable in [src/theme/tokens.css](src/theme/tokens.css) or is set by `deriveThemeVars`
([src/theme/deriveThemeVars.ts](src/theme/deriveThemeVars.ts)) from the theme and Settings > Theme. Each
group has a page in the SDK showcase under Foundations with a live preview, a Customize panel, the code and
the variable table.

The rule: **code writes `var(--name)`, never a raw value.** No hex, `rgb()`, Tailwind palette colour
(`red-500`, `white/10`), radius number, shadow or duration.

## 1. Colour: 8 variables

| Group | Variable | Used for |
|---|---|---|
| Surface | `--bg-primary` | page background, chat area |
| Surface | `--bg-secondary` | sidebar, title bar, cards, panels, chat input |
| Surface | `--bg-tertiary` | hovered and active rows, wells inside a card |
| Text | `--text-primary` | headings, body text, active items |
| Text | `--text-secondary` | labels, descriptions, idle rows |
| Text | `--text-muted` | hints, placeholders, times, disabled text |
| Border | `--border-color` | every border and divider line |
| Accent | `--accent-color` | primary buttons, the selected chip of a track (tabs or icons), switches, the underline tab bar, focus ring |

How they are set:

- `themePalette(id, accent, background)` in `themes.ts` gives all 8. Surfaces, border and text come from the
  background, and the accent stands alone. Text is light or dark by the background, not by the theme's family: at least
  7:1 (primary) and 4.5:1 (muted) on all three surfaces. On greys from `#5a5a5a` to `#949494` no colour reaches 7:1;
  there primary text is pure black or white, never below 4.58:1.
- Each theme keeps its own background and accent; `THEME_VARIANTS` lists the pairs offered as dots on its card
  (`ThemePreviewCard`, the card Settings > Theme shows), and the last dot picks each of the two alone.
- Settings > Theme adds Background glow (a little accent mixed into the surfaces and the border; on a background chosen
  apart from the accent only above the default, `ThemeKnobs.backgroundTint`) and Borders
  and contrast (fades or strengthens the border and the secondary and muted text).
- `deriveThemeVars()` turns theme plus settings into the variables; `ThemeProvider` sets them on `<html>`.

Rules:

- The accent is used as it is: no glow, tint, or lighter or darker copy.
- Hover moves to the next surface (`--bg-secondary` to `--bg-tertiary`) and `--text-primary`. It never lowers
  opacity and never adds a colour.
- Where the accent goes (owner, 2026-12-14), and nowhere else: primary buttons, the selected chip of a `track`
  (Tabs and icon tracks: accent fill, `--accent-contrast` text), switches that are on, the `underline` tab bar,
  the focus ring and accent badges. A selected row in a list, menu or dropdown is not one of them: it keeps the
  hover background (`--state-selected` equals `--state-hover`) and shows its state with the check or mark only.
- Disabled is `--text-muted` with no hover. It does not lower opacity.
- Text on an accent fill is black or white, picked by `deriveThemeVars` from the accent's brightness
  (`--accent-contrast`).

## 2. Typography

Six named sizes, each one fixed rem value. A screen writes the name, never a number. There is no ratio or
multiplier a developer can change: a bigger or smaller UI is a user setting (Settings > Theme), not a choice a
screen makes. The font is `--font-family` (Settings > Theme > Font).

| Name | Value | Use | Replaces |
|---|---|---|---|
| `--text-xl` | 1.125rem | page and dialog titles | `text-lg` |
| `--text-lg` | 1rem | card and section titles | `text-base` |
| `--text-base` | 0.875rem | reading text, chat, inputs | `text-sm` |
| `--text-sm` | 0.75rem | lists, menus, settings rows, buttons | `text-xs` |
| `--text-xs` | 0.6875rem | meta text, times, field help | `text-px-11` |
| `--text-2xs` | 0.625rem | badges, counters, keyboard hints | `text-px-10` |

Code writes the class with the name: `text-base`, `text-sm`, `text-2xs`. On 2026-12-12 every size class in the
App moved up one name (`text-sm` became `text-base`, `text-xs` became `text-sm`, `text-px-11` became `text-xs`,
`text-px-10` became `text-2xs`; display sizes too, `text-xl` became `text-2xl`), 1,939 changes in 282 files. The
`@theme` block in `tokens.css` keeps each name's old size and line height, and a check of the built CSS showed
every renamed class with the same size and line height as before. Two small changes came with it: the old
`text-px-10` and `text-px-11` (562 uses) were px and are now rem, so they shrink with Compact mode like the rest;
`text-px-12`, `-14` and `-16` (16 uses) now follow Text size and take the line height of their new name. Sizes
off the scale stay `text-px-13` and so on (121 uses, listed in Pending). A ratio formula was tried and dropped: at
a ratio of 1.35 the smallest step is 0.36rem, too small to read.

## 3. Spacing

`--space-xs` 0.25rem, `--space-sm` 0.5rem, `--space-md` 0.75rem, `--space-lg` 1rem, `--space-xl` 1.5rem,
`--space-2xl` 2rem. Label to its own field is closer than field to field; space between cards is at least the
space inside them. Space between children is one gap on the parent, not a margin on each child (a margin on
every row adds extra space after the last one). Compact mode shrinks the whole App to 93.75%. Code writes
`gap-sm`, `p-lg`, `-mt-xs` (Tailwind reads `--spacing-*`, set to these names in `tokens.css`) or `var(--space-sm)`
in CSS. On 2026-12-12 the App's `gap-1`, `-2`, `-3`, `-4`, `-6` and `-8` (and the same steps of p, m and
space-x/y) moved to the names, 3,509 changes in 296 files, same values; a check of the built CSS found no other
rule changed. `max-w-*`, `w-*`, `min-w-*` and `basis-*` are pinned to Tailwind's container sizes so `max-w-md` stays
28rem. Steps between the names (`gap-1.5`, `p-2.5`, `py-0.5`, `gap-5`; 1,515 uses) are listed in Pending.

## 4. Sizing

Control heights: `--control-h-xs` 28px (toolbars, icon buttons), `--control-h-sm` 32px (inside cards and menus),
`--control-h-md` 40px (default inputs and buttons), `--control-h-lg` 44px (the main action, touch). Controls on one
line take the same step. Icons: `--icon-xs` 12px, `--icon-sm` 14px, `--icon-md` 16px, `--icon-lg` 20px, each with
one text size. An icon button's click area is at least 24px (WCAG 2.2, 2.5.8 Target Size, level AA); the App uses
28px. Dialog widths (one per `size` of `Dialog`): `--dialog-w-sm` 24rem (confirms, one-field edits), `--dialog-w-md`
32rem (short forms), `--dialog-w-lg` 42rem (panels with lists or tabs), `--dialog-w-xl` 56rem (inspectors), `--dialog-w-full`
(window minus `--space-xl` on each side); height stops at `--dialog-max-h` and the body scrolls. Text stops at `--reading-w` 70ch (new; replaces max-w-2xl, -3xl and -4xl in the chat code). Sidebar
`--sidebar-w` 352px, closed `--sidebar-w-collapsed` 52px. The `Sidebar` is resizable by default like the App's sidebar: 260px minimum, 30% of the window maximum, an 8px handle on its border that shows a `--divider-line-w` accent line on hover and drag (owner, 2026-12-13).

## 5. Border

Widths `--border-w-hair` 0.5px (dense tables; drawn as 1px on a 1x screen), `--border-w-1` 1px (almost
everything), `--border-w-2` 2px (rare). One colour per theme, `--border-color` (moved by Settings > Theme >
Borders), with `--border-subtle` (50% of it) and `--border-strong` (30% text colour mixed in) around it, and
`--border-error` (`--status-error`). Text fields (Input, PasswordInput, TextArea: `.ui-field-box` in `tokens.css`) and `.motion-border` wrappers carry a dim hairline edge (`--border-w-hair` `0.5px`, `--border-subtle`) at rest, move to `--border-color` on hover, and show `--accent-color` on focus (`--border-error` while `error` is set), with zero layout jump. `ElasticSlider` carries no border in any state. WCAG 2.2 level AA (2.4.7 Focus Visible) is kept for controls. A border goes only where space or a surface colour cannot
separate things: cards on the same colour, panel edges, table rows, and text fields. List rows, filled buttons, sliders, and items
inside a bordered card get no border. The classes live in `tokens.css`. The chat composer keeps its hairline (`0.5px`) dim border (`--border-subtle`), moving to accent on focus.

## 6. Border radius

One control radius (owner, 2026-12-13): `--radius-md` 10px is the corner of every control: buttons, inputs,
select and dropdown triggers, tab items (pill included), Customize tiles, slider, HoldButton. `--radius-lg`
equals `--radius-md` so a trigger and its panel share one corner; the rows inside a panel take
`--radius-surface-inner` (panel radius minus its padding). Any other box that holds controls with padding takes
`calc(--radius-md + padding)`: the segment track is `--radius-md + --space-1`, the showcase Customize card is
`--radius-md + 12px`. `--radius-sm` 4px stays for badges and chips, `--radius-full` for switches,
avatars and dots. `--radius-xl` is not for new work. Inside a rounded, padded box the two radii differ by exactly
the padding step: outer set first, inner = `calc(outer - padding)`; inner set first, outer = `calc(inner +
padding)`. Controls carry no shadow and no glow (the primary button glow was removed), so the corner is drawn by
the fill alone and reads the same on every control.

Floating surfaces (owner, 2026-12-13): every popup has one radius, `--radius-surface` (= `--radius-lg`), and one
look, the Dropdown panel: `--bg-secondary`, a solid 1px `--border-color` border (never dashed, whatever the Borders
setting), `--shadow-md`. That covers Dropdown and select panels, popovers, context and action menus, Dialog, Drawer,
the date picker (it sits in a Dropdown panel), Toast and Tooltip (one fill step up, `--bg-tertiary`). Use the
`.ui-surface` class: it clips its children (`overflow: clip`), so a header, a sticky search box, a highlighted
first or last row or a scrollbar never pokes out of the rounded corner. A row inside a surface takes
`--radius-surface-inner` (surface radius minus the `--surface-p` padding).

## 7. Shadow

`--shadow-overlay` for anything that floats above the page (menus, dropdowns, drawers, toasts). Dialogs take
`--shadow-lg`: a centred window over a scrim needs less lift, and the overlay shadow looked too heavy there (owner,
2026-12-13). The Dialog look is fixed: `--radius-lg`, `--bg-secondary`, a 1px `--border-color` border, `--shadow-lg`,
`--space-lg` padding in the header, body and footer.
`--shadow-sm`, `--shadow-md`, `--shadow-lg` only for a small lift. Things on the page have no shadow. Every
shadow on a light theme is a soft dark shade mixed from `--text-primary`. On a dark theme it is a soft black shadow;
floating surfaces keep only the 3 surface variables plus a `1px` `--border-color` edge, with no extra inset wash over the fill.
The values are `SHADOW_VALUES` in `src/theme/shadows.ts`; `deriveThemeVars` sets them per theme, so ThemeProvider puts them on the App and the showcase uses the same set. Code writes
`shadow-[var(--shadow-sm)]` and so on; Tailwind's black `shadow-sm` ... `shadow-2xl` and `--popup-shadow` were
replaced on 2026-12-12 (212 changes: xl and 2xl became the overlay shadow). Which floating thing sits above which
is the Layers section.

## 8. States

One class, `state-layer`, gives a row, menu item or icon button its four states. Hover is `--state-hover` (6%
`--text-primary`), pressed is `--state-pressed` (10%), both laid over whatever surface the item is on. Selected
(`aria-selected`, `aria-current="page"`, `aria-pressed`, `data-selected`) is `--state-selected`, the same 6%
`--text-primary` as hover (owner, 2026-12-14: no accent tint behind a selected row; the check marks it), with
the full text colour. Disabled (`:disabled`, `aria-disabled`) is `--opacity-disabled` (0.5), the not-allowed
pointer and no hover. They are made from theme colours, never from white or black: `hover:bg-white/5` (27 uses in
`src/` on 2026-12-12) is white on white on the light themes. Faint text is `--text-secondary` or `--text-muted`,
not an opacity class; opacity is only for disabled. `motion-hover` uses the same `--state-hover`.

## 9. Layers

Everything that floats uses one z-index name, bottom to top: `--z-base` 0, `--z-sticky` 10 (new: bars that stay
while the page scrolls), `--z-dropdown` 50, `--z-overlay` 100, `--z-modal` 200, `--z-toast` 9999, `--z-tooltip`
99999. The App picks its own numbers today (`z-10` 63 uses, `z-50` 53, `z-[9999]` 5, `z-[300]` 3), so a menu can
open under a bar. Code writes `z-sticky`, `z-dropdown`, `z-modal` and so on. On 2026-12-12 the uses whose number
already equals a name moved to it (`z-0`, `z-10`, `z-50`, `z-[100]`, `z-[200]`, `z-[9999]`; 137 changes, same
values). Blur only over moving content: `layer-bar` (`--blur-bar` 8px, a sticky bar) and `layer-scrim` (`--scrim`,
`--bg-primary` at 60%, with `--blur-backdrop` 4px, behind a dialog); `.ui-modal-overlay` uses the same two variables.
Until 2026-12-13 `--scrim` was black 55%, which turned the light themes grey and hid the page.

## 10. Motion

`--motion-fast` 150ms (hover, press, switches), `--motion-normal` 200ms (menus opening and closing),
`--motion-slow` 300ms (drawers, panel width, expand). Three curves: `--ease-standard` (appearing and moving),
`--ease-exit` (leaving, speeds up) and `--ease-spring` (ToggleSwitch's spring in `linear()`, for press). framer-motion
reads the same durations from `motionDuration` and `motionEase` (`@cluaiz/ui/motion`); scroll reveal is `<Reveal>`.
Each motion has one short class built on these tokens. Appear: `animate-fade`, `animate-pop`, `animate-blur`,
`animate-slide-right` / `-left` / `-up` / `-down`, with `stagger-1` ... `stagger-5` for lists. Leave:
`animate-fade-out`, `animate-pop-out` (remove the element on animationend). React: `motion-hover`, `motion-press`,
`motion-rotate`, `motion-focus`, `motion-expand`, `motion-width`, `animate-shake`. Wait: `animate-shimmer` next to
Tailwind's spin, pulse, bounce and ping. `duration-fast` / `-normal` / `-slow` and `ease-standard` / `-exit` /
`-spring` time any other transition; `duration-150`, `-200` and `-300` moved to the names on 2026-12-12 (90 uses), so
they now stop with Reduce motion. The motion, border, state and layer classes live at the end of `tokens.css`
(moved from the showcase on 2026-12-12). Radius uses Tailwind's own `rounded-sm` ... `rounded-full`, which read the
`--radius-*` tokens; `rounded-[var(--radius-lg)]` became `rounded-lg` and bare `rounded` (a fixed 0.25rem that
ignored the theme) became `rounded-sm` (299 changes).
Press: a real button (`button`, `role="button"`, `Button`, `IconButton`) gets a little smaller while held, `--press-scale` (98.5%, the same in
both directions), and goes back with `--ease-spring`. Wide triggers of a dropdown and `data-press="sm"` take `--press-scale-sm` (99.5%). Nothing
else moves: tabs, links, menu, list and sidebar rows, cards, checkboxes, radios and full-screen layers answer with their colour
only. Until 2026-12-26 everything that can be clicked got 3% narrower and 8% lower; a row of a list looked squashed and the page restless.
A button with `text-left` counts as a row. `data-press` gives the press to another element, `data-no-press` takes it away. One rule at the end of
`tokens.css` does it, in `@layer base` inside `:where()`, so any class on the element wins; it uses the `scale` property, so it adds
to translate, rotate, framer-motion and drag transforms. Switches have their own spring. The 16px Checkbox shrinks to 90%, because the press of a button cannot be seen on 16px. `transition-colors`, `-opacity` and
`-shadow` get `scale` added to their list, and the component classes (`.ui-btn`, `.ui-icon-btn`, sidebar rows, tabs,
segmented items, `state-layer`, `motion-hover`) list it too, so the press eases instead of jumping. The old presses
(`.ui-btn`, the send button, `motion-press`) use the same value. Fixed durations
moved to the names the same day: the CSS files (`0.15s`, `0.2s`, `0.3s`, `120ms` to `240ms`), Tailwind
`duration-75` to `-700` and `ease-in` / `-out` / `-in-out` (50 uses), and framer-motion menus, dialogs and tooltips
(`motionDuration` / `motionEase`, 22 uses). Hover on a row with no fill of its own moved from
`hover:bg-[var(--bg-tertiary)]` / `--bg-secondary` to `--state-hover` (152 uses; 43 that sit on a filled surface
kept theirs).
When a motion stops for Reduce motion is decided by the system, not by each screen (open).

## 11. Tabs

One component, `Tabs` (`@cluaiz/ui/navigation`), for every row of tabs, every one-of-many switch and every vertical
section list (owner, 2026-12-13). It replaced `SegmentedControl`, `AttachedTab`, the showcase's own pill tabs and the
hand-built tab rows in the App. Only `variant` changes the look; the item is the same in all six.

| Part | Value |
|---|---|
| Item height and side padding | `sm` `--control-h-sm` / `--control-px-sm`, `md` `--control-h` / `--control-px-md`, `lg` `--control-h-lg` / `--control-px-lg` |
| Item text | `--text-sm` (sm, md), `--text-base` (lg); `--text-secondary` at rest |
| Item radius | `--radius-md`, the pill variant included (one control radius, section 6) |
| Track radius | segment: `--radius-md`, the radius of the buttons beside it, and its items `--radius-md - --space-1` (inner = outer - padding, section 6); its items' side padding is the size's padding minus `--space-1`, so a label is as far from the track's edge as a button's label (owner, 2026-12-22: a 14px outer corner and 12px item padding looked too round and too loose next to 10px buttons); track: `--radius-full` with full-pill items |
| Height | the md size is `--control-h-md`, the height of every other md control; a segment or track row is that height including its track |
| Hover | `--state-hover` background and `--text-primary` text (underline and segment: text only). Never a white fill |
| Pressed | `--state-pressed`; no press animation (section 10) |
| Disabled | `--opacity-disabled`, not-allowed pointer, no hover; arrow keys skip it |
| Shadow | none |
| Motion | colours over `--motion-fast` / `--ease-standard` |

Selected, per variant:

- `underline` (page and dialog sections): `--text-primary` and a `--border-w-2` `--accent-color` bar on the row's line.
- `pill` (filters, example pickers): `--bg-tertiary` fill with a 1px `--border-color` edge and `--text-primary`, the
  App's raised chip (models sidebar Local / Cloud). No track.
- `segment` (a short one-of-many choice, such as GGUF or ONNX): the App's own switch (model picker Local / Cloud): a
  `--bg-tertiary` track padded by `--space-1`, the selected item lifted to `--bg-primary` with a 1px `--border-color`
  edge and `--text-primary`, the others `--text-secondary` (`--text-muted` had 3.7:1 on this track in the light theme); the whole track is the size's control height. The selected
  tab's badge takes the accent (owner, 2026-12-13: the accent-filled segment was replaced).
- `track` (view switches such as Preview / Code, Install / Import, example pickers): a 1px `--border-color` track
  on `--bg-primary`, padded by `--space-1`, the whole track the size's control height; the selected item is a solid
  chip in the theme's accent (`--accent-color` fill, `--accent-contrast` text; owner, 2026-12-14: it was the
  text colour, white on dark themes, and did not follow the accent the user picked). It was the showcase's own `.sc-tabs` CSS
  and moved into the component (owner, 2026-12-13), so every Tabs user gets it. It is a new variant and not the new
  `pill` look, because `pill` is the App's filter chip (chat filters, models sidebar) and changing it would change
  those screens. `.ui-track` (with `.ui-track-sm`) is the same track for a group of icon buttons, such as the
  showcase's viewport and copy buttons.
- Selected text is weight 600 in every variant. `underline` tabs change only their text on hover (no fill), and the
  accent bar sits on the row's line, inset by `--space-xs`.
- `sidebar` (vertical section lists such as Settings): `--state-selected` fill and `--text-primary`. With `className="ui-tabs-menu"` it is the menu of a section, with the 32px rows, 13px text of weight 500 and 16px icons of `.ui-sidebar-row`.
- `attached` (open files over the editor): the tab takes the panel's surface (`--tabs-panel-bg`, default `--bg-primary`)
  and a border on three sides, and covers the row's line so it opens into the panel. Items may be closable.

Behaviour: an ARIA tablist. Only the selected tab is in the Tab order; Arrow keys (Up and Down in the sidebar
variant), Home and End move and select, skipping disabled tabs. Items may carry an icon (`--icon-sm`), a badge and a
panel; with panels the selected one is drawn as the tabpanel. The CSS is the `ui-tabs` block in `tokens.css`.

Overflow (every horizontal variant, `overflow` prop, default on): tabs that do not fit the width move into a "More"
item at the end (label and a chevron-down). Hover, click, Enter, Space or Arrow Down on More opens the SDK Dropdown
panel (the `.ui-dd-panel` look, flips above or below by room) with the hidden tabs; picking one selects it. A
ResizeObserver on the row, its parent and the parent's other children recomputes it; the selected tab always stays
in the row. Arrow Right from the last shown tab reaches More. Hidden tabs stay mounted out of the flow so their
width can be measured. `overflow={false}` keeps the old sideways scroll; `fullWidth` rows do not overflow.

The cards on top of the chat input (queued prompt, edit, reply, a call waiting for approval) were called tabs but have
no selection, so they are not a tablist; they are one `ComposerAttachment` card in `src/features/chat/components`.

## 12. Badge and Tag

Two components, split by what the user does with them (owner, 2026-12-13: the old badges and tags could not be told
apart). `Badge` is read, never clicked: a status, a count, a category. `Tag` is acted on: a filter that is turned on
and off, or a chosen value with a remove button. Both take one of six tones, each its own colour, so two tones never
look alike: `neutral` (`--text-secondary`), `accent` (`--accent-color`), `success`, `warning`, `danger`, `info` (the
`--status-*` colours).

| Part | Badge | Tag |
|---|---|---|
| Height | `sm` 16px (`--icon-md`), `md` 20px (`--icon-lg`) | `sm` 24px, `md` 28px (`--control-h-xs`) |
| Text | `--text-2xs` / `--text-xs`, weight 600, no uppercase | `--text-xs` / `--text-sm`, weight 500 |
| Radius | `--radius-sm` | `--radius-md` (a control, section 6) |
| Rest | `soft`: 14% tint of the tone; `solid`: the tone as fill with `--bg-primary` text, black on the `--status-*` colours; `outline`: a 45% tone edge | `--bg-secondary`, 1px `--border-color`, `--text-secondary` |
| Hover | none | `--state-hover`, `--text-primary` |
| Selected | none | 14% tint of the tone over `--bg-secondary`, 55% tone edge, `--text-primary` (neutral selects in the accent) |
| Extras | `icon` (`--icon-xs`), `dot` | `icon` (`--icon-sm`, tone colour), `dot`, `onRemove` (remove button; Backspace / Delete), `disabled` |

Tone text on a tint is the tone mixed 45% into `--text-primary`, which keeps at least 4.5:1 on light and dark themes. The CSS is the
`ui-badge` and `ui-tag` block in `tokens.css` (moved from `src/styles/components.css`, where the cyber and pixel
badges were removed). The old variants map as: `default` to `variant="solid" tone="accent"`, `secondary` to the
default soft neutral, `destructive` to `tone="danger"`; Tag `active` became `selected`.

## 13. Card

`Card` (`@cluaiz/ui/display`) frames one thing (owner, 2026-12-13: the old card had a blurred 75% fill, a glow on
hover and an uppercase 10px description). Corner `--radius-lg`, fill `--bg-secondary`, no glow, no blur, no uppercase.

| Part | Value |
|---|---|
| `variant` | `outlined` (default, 1px `--border-color`), `plain` (fill only), `elevated` (fill plus `--shadow-sm`, only over other content) |
| `padding` | `none` 0, `sm` `--space-md`, `md` `--space-lg` (default), `lg` `--space-xl`; one variable, `--card-p`, read by every part |
| Space between parts | `--space-md`, a gap on the card |
| `interactive` | hover `--bg-tertiary` with `--border-strong`, focus ring, Enter / Space click, `role="button"` when it has onClick |
| `selected` | `--accent-color` border |
| Title / description / content | `--text-lg` 600 `--text-primary` / `--text-sm` `--text-secondary` / `--text-base` `--text-secondary` |
| Parts | `CardHeader` (`actions` on the right), `CardFooter` (right-aligned, `divided` draws an edge-to-edge line), `CardMedia` (bleeds to the edge, top corners follow the card), `CardStat` (label, `--text-3xl` value, delta coloured by `trend`) |

The CSS is the `ui-card` block in `tokens.css` (moved from `src/styles/components.css`). `hover` became `interactive`.

## 14. Chat window parts

A ChatWindow part is drawn when its show prop is not false and its data or callback is given (`chatPart` in
`src/chat/chatItems.ts`); Send and the model selector are disabled instead of hidden. Every chat menu is a
`ChatMenuItem` list a host can filter, reorder and extend. In the chat only the composer box has a border; other
parts are separated by `--bg-secondary` / `--bg-tertiary`, and in-flow parts carry no shadow (floating menus keep
`--shadow-overlay`). Details and the reason are in the README's Decisions.

## 15. Page bar and back button

Every bar at the top of a page, a detail page or a pane is `PageBar` (`/layout`): 40px high (`--control-h-md`),
`--space-md` (12px) padding left and right, `--space-md` between its parts, `--space-sm` (8px) from an icon to its
title, a bottom border. In a 40px bar a 16px arrow has 12px above and below, so the arrow's gap to the left edge,
the top, the bottom and the next part is the same 12px. A bar that cannot use `PageBar` (a toolbar with its own
controls) keeps `h-10 px-md gap-md`. Every back action is `BackButton` (`/button`): a bare arrow, no box and no
tooltip, `--text-muted` turning `--text-primary` on hover, and the arrow pulses on hover. Controls inside a bar
take one height (`--control-h-sm`, 32px), and a count goes inside the search box's placeholder, not beside it.
A view switch in a bar (Preview / Code) is the bar's own `IconButton` `xs` toggles with `active`, no track
behind them; the last icon's drawn edge is as far from the bar's right edge as the back arrow from the left.
A popup that shows one thing (the code block's full view) uses a `PageBar` as its only header, with Copy,
Maximize / Restore and Close as `xs` icon buttons, in place of the Dialog's 16px-padded title header.

## Pending

| Item | Why it is open |
|---|---|
| Spacing between the names | 1,515 uses sit between two steps: `gap-1.5` / `p-1.5` (670), `py-0.5` (313), `p-2.5` (283), `gap-5` (140), `3.5` (67), and 18 `py-0.2`, which Tailwind does not generate, so they add nothing today. Moving each to the nearer name changes the look by 2px; the owner decides snap or a new step. |
| Text sizes off the scale | 121 `text-px-*` (`-9` 57, `-13` 26, `-10.5` 18, others) and 14 `text-[Npx]`. |
| Colours left | 410 palette classes not tied to a meaning (purple, violet, indigo, pink, cyan, teal, orange, greys), 191 solid or strong `white` / `black` (text on fixed dark parts such as the editor menus, `bg-zinc-950`), and hex values in components. Each needs a look at its screen. Status colours (red, rose, green, emerald, amber, yellow, 568 uses) now read `--status-error`, `--status-success`, `--status-warning`; hard blue (74) reads `--accent-color`. |
| Layers left | 69 z values that equal no name (`z-20`, `z-30`, `z-40`, `z-[300]`, `z-[1000]`, `z-[2147483647]` and others), and dialogs still on `--z-dropdown` (50) through `.ui-modal-overlay`. Moving them changes what covers what, so each needs a test of its screen. |
| Opacity and the rest | 120 opacity classes used to fade text or icons (should be `--text-secondary` / `--text-muted`), 18 durations off the scale (`duration-500` and others), 16 corners in px, 48 custom shadows (glows and side panels). |
| `--status-*` per theme | The four status colours are Tailwind's red-500, emerald-500, amber-500 and sky-500 (`--status-info`, added 2026-12-13 for info and loading toasts) for every theme; a theme may set its own. |
