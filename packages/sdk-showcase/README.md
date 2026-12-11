# sdk-showcase

The documentation pages for `@cluaiz/sdk` components, built once as a browser bundle so the App and
cluaiz.com show the same pages.

## What it does

- `src/docs/<Name>.docs.ts` holds one component page: title, group, description, import line, props
  table rows and examples. Each example has a `code` string (shown under Code) and a `render()` function
  (drawn under Preview).
- `src/registry.ts` loads every `*.docs.ts` file with `import.meta.glob`, so adding a file adds a page.
  No list to edit.
- `src/Showcase.tsx` draws the page: an SDK `Sidebar` with one entry per component (grouped, with
  search), then title, main example with `Preview | Code` tabs, install and import lines, more examples
  and the props table. Controls come from the SDK (`Sidebar`, `Tabs`, `Input`, `IconButton`, `Card`,
  `Badge`).
- `src/mount.tsx` exports `mountShowcase(element, { theme?, initialId? })`. It returns an unmount
  function. With no `theme` it uses the host page's CSS variables, or the dark theme when the host sets
  none.

## Decisions

- Docs files are TypeScript data with `createElement`, not MDX: no extra build plugin, and the type
  checker checks the examples. Alternative not taken: MDX pages.
- Imports go to single SDK files, not the `ui` barrel, so Lottie and other unused parts stay out of the
  bundle.
- The bundle includes React. A host page does not need React of its own. Alternative not taken: React as
  a peer, which would make the website load its own copy at the right version.
- Props tables are written by hand in this first piece. The plan (`.agent/plans/2026-12-11-sdk-first-ui-plan.md`
  section 4a) wants them generated from the TypeScript props later.

## Build and check

```
npm run build:showcase
```

Writes `dist/sdk-showcase.js` (ES module) and `dist/sdk-showcase.css` (git-ignored). Measured on
2026-12-11 with 38 pages: JS 2,475,916 bytes (471 KB gzip), CSS 113,208 bytes (18.6 KB gzip). Most of the JS is the
animated icon set that `CustomDropdown` (used by `Select`) imports.

Manual check used: serve `dist/` with any static server, load a page that imports
`sdk-showcase.js`, links `sdk-showcase.css` and calls `mountShowcase(document.getElementById('root'))`,
then open it in a browser.

## Pending

| Item | Why open |
|---|---|
| Docs for SegmentedControl, SelectableCard, SwipeToast, LottieEmoji, WakeSlider, the dropdown family and animated icons | not written yet |
| Customize panel (every prop as a control) | plan 4a, later piece |
| Props table generated from TypeScript | plan 4a, later piece |
| App screen and cluaiz.com route mount this bundle | later piece; the App's current showcase in `src/components/showcase` stays until then |
| Static-site build | plan 4a, later piece |
| Bundle size (animated icons via `CustomDropdown`) | needs an SDK change |
