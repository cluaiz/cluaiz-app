<!-- name: src/features/website-widget
description: Shows how the App's bundled Website Widget controls appearance, installation and the linked Work project. -->

# Website Widget

Open Apps → App Store → Website Widget. The workspace was redesigned
from scratch on `@cluaiz/ui` (`FOUNDATION.md` tokens and `usePanelStyle()`
rounded card frame). There is **no second sidebar**: `WidgetSidebarNav.tsx`
plugs directly into the App's own `AppsSidebarBody`
(`src/components/layout/AppsDirectory.tsx`) with flat destinations synced
via `widgetNavStore.ts`:

- The order is Overview, Inbox, Leads, Analytics, Reports, Widget Studio, Settings. `Overview` opens first.
- `Widget Studio`: a fixed `PageBar` holds the `Tabs` `Launcher`, `Chat window`, `Knowledge`, `Behavior` and `Installation`, in this order
  (`WIDGET_STUDIO_TABS` in `widgetNavStore.ts`). Old addresses with `?wpage=knowledge` or `?wpage=ai-behavior` open the tab.
  **`Installation`** (`pages/InstallPage.tsx`, flat SDK-showcase rhythm matching
  `packages/sdk-showcase/src/Showcase.tsx`: rounded `Tabs variant="track"` with
  colorful `MaterialIcon` brand icons switching `HTML` / `React` / `Next.js` /
  `Vue` / `Angular` / `WordPress` snippets with the widget id and the address of the server; below the code sit the widget id, the
  server address that visitors use, the allowed websites and a checklist. There is no code until the widget is on the server.) stands above `pages/setup/WidgetSetup.tsx`.
  `Knowledge` is `pages/KnowledgePage.tsx`, `Behavior` is `pages/AiBehaviourPage.tsx`.
  **`Launcher`** (`studio/LauncherEditor.tsx` + `studio/launcherMotion.css`:
  strict `var(--control-h-md)` `40px` alignment across every row, dot-grid live
  stage, uniform `lucide-react` 6-icon strip sized via `--icon-md`/`--icon-lg`,
  `Bubble size` `36–72px` slider, `Circle`/`Rounded`/`Square`/`Pill` shapes,
  `Brand color` `Theme`/`Custom` `ColorField`, 4-mode `Icon animation` Dropdown
  [`Off`, `On hover only`, `Always (infinite loop)`, `On click only`], live
  `Icon scale` slider `70–130%`, unified `Notifications & auto-trigger` with
  AI vs Fixed timing, Trigger situation Dropdown, budget/cooldown sliders, and
  live `Trigger now` fold-to-unread-count simulation, `Motion & interactions`
  icon-equipped Dropdowns, and interactive 4-corner viewport picker mirrored
  live onto `studio/LiveWidgetPreview.tsx`) and `Chat window` are drawn by
  `studio/StudioEditor.tsx`. Every change saves by itself to `widget.json` on this
  computer; **Save** in the bar sends it to the server, and only then the website shows it (see `server/README.md`).
- `Overview` (`pages/overview/README.md`): cards that the user chooses and orders. `Reports` (`pages/reports/README.md`): own reports from blocks.
  `Analytics` (`pages/analytics/README.md`): visits, pages and attention, with a level that says how much is counted. What the former
  Overview held for setup (on or paused, project, team, checklist) is `pages/setup/WidgetSetup.tsx` on `Installation`.
- `Inbox` (`pages/inbox/InboxPage.tsx`, see `pages/inbox/README.md`): the chats of the website, on the App's own chat window. It reads from `data/`
- `WidgetSidebarChat.tsx`: the sidebar's Chat tab. It shows the list of chats first (`All chats`, or `This widget` for the ones started here), then the App's own chat window. The list is `SideChats` of `features/chat/components`, the same one the automation editor uses. Menu and back keeps the open chat; a reload shows the list.
  (see `data/README.md`). Overview, Inbox, Leads, Analytics, Reports and Settings have their own bar and scroll inside; the Studio is a readable column.
- `Settings` (`pages/settings/README.md`): pause, time zone, alerts, saved replies, labels, how long things stay, data of one visitor, limits, delete. The look, the office hours and the code stay in the Studio, and Settings links there.
- `alerts/` (`alerts/README.md`): tells a person on every page of the App that a visitor waits, wrote or left a lead.
- `Leads` (`pages/leads/LeadsPage.tsx`, see `pages/leads/README.md`): people who left a contact or sent a form, as a table or a board. It reads from `data/`.

Former pages that the App no longer opens: `pages/{InboxPage,OverviewPage,ReportsPage,LeadsRepliesPage}.tsx` with `inboxLogic.ts` and `leadsLogic.ts`.
`test/website_widget_board.test.ts` still reads several of them, so they go together with those tests. `pages/LeadsPage.tsx` is live: it passes on
`pages/leads/LeadsPage.tsx`.

`Chat window > Pages` is `PageBuilder` of `@cluaiz/page-builder` (`packages/page-builder`), read from its source through an alias in
`app/vite.config.ts`. `studio/window/pageBuilderHost.tsx` turns the widget's settings into its props and is the only place that knows both.
`LiveWidgetPreview` and `PreviewViews` draw pages with the same package. Its pictures come from `studio/widgetAssets.ts` through
`PageAssetsProvider` in `WebsiteWidgetWorkspace.tsx`. The saved pages in `widget.json` are the package's `BuilderPage[]`.
`shared/` holds what the pages use together: `problemText.ts`, `serverProblem.ts` (what is wrong with the server, and what to do), `NotConnected.tsx`, `room.ts` (from which width a page has two panes), `AskAi.tsx` (the button that opens the AI chat in the sidebar; the last thing at the right end of every page bar: `<PageBar actions={<>{others}<AskAi /></>} />`). `virtualRows.ts` is no
longer used by the App; the rows come from `useVirtualRows` of `@cluaiz/ui/table`.

`studio/LiveWidgetPreview.tsx` floats directly over the Widget Studio content
viewport below `PageBar` (never trapped inside a narrow side card). Drag the
launcher button or the open chat window header anywhere in the studio to snap
it to Top Left, Top Right, Bottom Left, or Bottom Right with synced `offsetX`
and `offsetY` sliders. Click the launcher to open the interactive chat window
with **Home**, **Chat**, **FAQ**, and **Form** views (`studio/PreviewViews.tsx`).
Two chat layouts are supported via `window.layout`:
- `floating`: classic popup window anchored to the chosen screen corner
- `footer`: mobile-app style bottom-docked sheet with drag handle and bottom nav bar
Matching `auto` inherits live App theme CSS variables; explicit `light` or
`dark` previews apply `@cluaiz/ui/theme`'s `THEMES` (`contrastColor` for custom
brand accents) with zero hardcoded hex palettes. All controls use `@cluaiz/ui`
components (`Button`, `IconButton`, `Input`, `TextArea`, `ColorField`,
`AccordionGroup`, `Tabs`, `Card`, `Tag`, `Badge`, `Dropdown`, `ToggleSwitch`,
`ElasticSlider`, `SelectableCard`) and `state-layer` / `z-overlay` tokens with
surface separation instead of nested borders inside bordered cards. Chat
replies inside the preview match configured FAQs or show an honest local
preview message. Inbox and Leads show sample records only in a development build
with `?widget-sample=1` or after "Show sample data" on the page without a server, and the bar says so.

`studio/types.ts` defines `WidgetStudioConfig`, `SavedReply`, defaults, safe merge, origin normalization and the embed snippet. Saved replies are kept in
`widget.json` and are edited from the Inbox and from Settings. Default texts name no product and no company, because a visitor sees them until they are changed.

Legacy files (`design.ts`, `WidgetDesigner.tsx`, `WidgetInstall.tsx`, and the
per-section designers) remain only because
`test/fixtures/website-widget-package/main.tsx` still imports `WidgetDesigner`,
`WidgetInstall`, `defaultConfig`, and `WidgetConfig`. The App workspace itself
no longer renders them.

The App TypeScript check uses `node node_modules/typescript/bin/tsc -p app/tsconfig.json --noEmit`.

## App Store upload and website check

The package fixture uses the shared Customize and Install panels with the
guest SDK. The guest sandbox blocks nested preview frames, native form
submission and clipboard access. Use the Save buttons or Enter in the
fields, and select the embed script or configuration JSON to copy them.
The package has its own extension ID so it can be installed alongside the
bundled widget.

Run from the App repository root with its dependencies installed.
The final command requires Python Playwright and Chrome.

```powershell
npm --prefix test/fixtures/website-widget-package run build
npm --prefix test/fixtures/website-widget-package run pack
Push-Location app
node ../node_modules/vite/bin/vite.js build --outDir ../test/fixtures/website-widget-package/artifacts/app-preview
Pop-Location
python test/website_widget_acceptance.py
```

The test uses ports 1421 and 1433 and checks the Browse upload before
embedding the original launcher with the package's saved settings. The
test writes its screenshots under the fixture's ignored `artifacts/`
directory. Chrome blocks outgoing requests to the legacy service.
Chrome accepted v0.1.3, reopened its saved organization ID, script URL and
position after reload, and opened the chat frame on the test website. The
launcher rendered 20 px from the top and 20 px from the left. The uploaded
package's designer had at least two identity card columns and a nonblack
heading. `src/styles/extension.css` includes the widget TSX utility classes
and applies the host theme colors to the guest page body. Rerun the CSS part
of `scripts/build-extension-packages.mjs` before packaging; its full build
currently stops at declaration emission and needs a separate repair.

| Pending | Dependency |
| --- | --- |
| Work and Profile from the uploaded package | An SDK bridge for Work and Profile |
| The save against a real server | A joint run with `cluaiz-widget-server` |
