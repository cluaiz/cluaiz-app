<!-- name: src/features/website-widget
description: Shows how the App's bundled Website Chat Widget controls appearance, installation and the linked Work project. -->

# Website Chat Widget

Open Apps → App Store → Website Chat Widget. The workspace was redesigned
from scratch on `@cluaiz/ui` (`FOUNDATION.md` tokens and `usePanelStyle()`
rounded card frame). There is **no second sidebar**: `WidgetSidebarNav.tsx`
plugs directly into the App's own `AppsSidebarBody`
(`src/components/layout/AppsDirectory.tsx`) with flat destinations synced
via `widgetNavStore.ts`:

- `Widget Studio` (default): fixed `PageBar` header holds the underline `Tabs`
  starting with **`Installation`** (flat SDK-showcase rhythm matching
  `packages/sdk-showcase/src/Showcase.tsx`: rounded `Tabs variant="track"` with
  colorful `MaterialIcon` brand icons switching `HTML` / `React` / `Next.js` /
  `Vue` / `Angular` / `WordPress` snippets including a StrictMode-safe typed
  `CluaizWidget` React loader in `@cluaiz/ui/markdown` `CodeBlock`; below the
  code block sit interactive 2-column tiles for one-click `Organization ID` copy
  and expandable `Script endpoint` override drawer, a `Trusted domains` card
  with dev quick-add chips and HTTPS/Local origin rows, and an interactive
  3-step `Setup checklist` with progress bar and copyable DevTools console
  probe — zero nested borders or JSON dump), followed by `Content`,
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
  live onto `studio/LiveWidgetPreview.tsx`), `Chat window`, and `Behavior`
  (`studio/StudioEditor.tsx` + `studio/LiveWidgetPreview.tsx` +
  `pages/InstallPage.tsx`). Header `Discard` /
  `Save changes` buttons were removed from `PageBar` while their placement is
  decided; `Trusted domains` and custom script URL save immediately.
- `Overview` (`pages/OverviewPage.tsx`)
- `Inbox` (`pages/InboxPage.tsx`)
- `Leads & replies` (`pages/LeadsRepliesPage.tsx`, tabs inside `PageBar`)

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
preview message; no fake visitor conversations or leads are shown in Inbox or
Leads CRM.

`pages/LeadsRepliesPage.tsx` provides a 6-stage CRM pipeline layout (honestly
showing `0` until the closed `widgets.*` Engine extension is connected) and
working local CRUD for Saved Replies stored per Engine connection, user, and
organization in `sdk.storage`. `studio/types.ts` defines `WidgetStudioConfig`,
`SavedReply`, defaults, safe merge, origin normalization, and embed snippet
generation.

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
| Public visitor sessions, ticket queue, and human replies | An Engine-backed visitor and operator transport |
| Work and Profile from the uploaded package | An SDK bridge for Work and Profile |
| Self-hosted script and chat frame | A public deployment and visitor transport in place of the source widget's localhost iframe |
