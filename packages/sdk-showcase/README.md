# sdk-showcase

The documentation pages for `@cluaiz/ui` components (import lines name the `@cluaiz/ui/<category>` subpath), built once as a browser bundle so the App and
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
  `Badge`, `Button`, `ToggleSwitch`). Every tab row on the page (Preview | Code, Install | Import, the
  example picker) is the SDK `Tabs` with `variant="pill"`; the showcase has no tab CSS of its own.
- Customize panel: a docs file may set `controls` (`fields` of kind `select`, `boolean` or `text`, plus
  `render(values)` and `code(values)`). The page then shows a live preview, one SDK control per field
  and the matching code. Helpers in `src/controls.ts` drop select and boolean values at their default
  and empty text, so the code shows only what was changed. Button, Input, Spinner, Badge and
  IconButton have controls; the rest show examples only. Checked in headless Chrome against the
  built bundle: picking `destructive` on the Button page put `variant="destructive"` in the code.
- The App's Toolkit, UI SDK screen (`src/components/ComponentShowcase.tsx`) renders `Showcase`
  from this source with the App's theme variables; `src/styles/index.css` adds this folder as a
  Tailwind source.
- `Showcase` can also be driven by a host: `activeId` sets the open page, `onSelect` reports a pick
  from the built-in sidebar, and `hideSidebar` leaves the sidebar out. `buildSections(docs)`,
  `filterDocs(query)`, `COMPONENT_DOCS` and `GROUP_ORDER` let the host draw the list itself. The App
  does this: its main left sidebar lists the components (`src/features/extensions/SdkShowcaseNav.tsx`)
  and the page shows `<Showcase hideSidebar activeId=... />`, so there is one sidebar, like the
  App's other sections. `mountShowcase` keeps the built-in sidebar.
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
animated icon set that `Dropdown` imports.

The CodeEditor and MarkdownRenderer pages load their SDK module with `React.lazy`, so Monaco,
react-markdown and mermaid are separate chunk files in `dist/` and the page must serve the whole folder.
Measured on 2026-12-12 with 61 pages: `sdk-showcase.js` 568,212 bytes (166 KB gzip), 104 files in
`dist/`. Monaco itself comes from the jsDelivr CDN in the standalone page unless the host calls
`loader.config`. Since 2026-12-13 `CodeEditor` (`@cluaiz/ui/code`) imports `packages/ui/src/code/monacoLoader.ts`
itself, so Monaco and its workers are bundled chunks in `dist/` and no CDN request is made. The DiffEditor page
was folded into the CodeEditor page (the `diff` control and the Diff example).

The overview page's quick start (`SdkOverviewPage.tsx`) shows `extensionCreateSteps` from
`packages/extension-devkit/src/createSteps.ts`, the same create steps as App Studio, so the shown command
scaffolds a project (checked by `test/extension_create_steps.test.ts`).

Manual check used: serve `dist/` with any static server, load a page that imports
`sdk-showcase.js`, links `sdk-showcase.css` and calls `mountShowcase(document.getElementById('root'))`,
then open it in a browser.

## Pending

| Item | Why open |
|---|---|
| Docs for LottieEmoji, the emoji and icon pickers and animated icons | not written yet |
| Customize controls for the other pages | only 5 pages have `controls` so far |
| Props table generated from TypeScript | plan 4a, later piece |
| cluaiz.com route mounts this bundle | later piece |
| Remove the old App showcase in `src/components/showcase` | no App screen imports it now; tests (`test/component_reference.test.tsx`, `test/build_extension_runtime_artifact.mjs`) still import it |
| Static-site build | plan 4a, later piece |
| Bundle size (animated icons via `Dropdown`) | needs an SDK change |
