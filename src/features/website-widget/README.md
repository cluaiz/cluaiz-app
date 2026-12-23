<!-- name: src/features/website-widget
description: Shows how the App's bundled Website Chat Widget controls appearance, installation and the linked Work project. -->

# Website Chat Widget

Open Apps → App Store → Website Chat Widget. The workspace uses `@cluaiz/ui/layout`
`Sidebar` (`resizable={false}` to avoid a detached inner drag bar inside the
floating layout) and `PageBar` organized as a 4-step flat flow: `Setup`
(`Overview & setup`), `Design` (`Launcher & icon` with horizontal `Tabs` for
`Identity`, `Colors`, `Position`, `Motion`, `Behavior`, plus `Chat window` with
its live `ChatWindowPreview`), `Deploy` (`Install & embed`), and `Operations`
(`Chats`). The workspace follows `usePanelStyle()` rounded card tokens. Setup
selects a Work project and links straight to the design and install steps.
All designer panels (`Identity`, `Colors`, `Position`, `Motion`, `Behavior`, `Window`)
and `WidgetInstall` use `@cluaiz/ui` components (`Card`, `Button`, `Tabs`, `ToggleSwitch`,
`ElasticSlider`, `Input`) and theme tokens from `packages/ui/FOUNDATION.md`. Chats opens
the linked project's existing App chat workspace. Team access opens the organization's
existing Profile tools.

The original designer lived in `CustomizeTab.tsx` and `WindowDesigner.tsx`.
Each visible designer section keeps those controls with the same configuration
keys. A single edit draft owns Save and Cancel, including Window settings.
`WidgetDesigner` accepts `scope?: 'all' | 'launcher' | 'window'` (default `'all'`
keeps `test/fixtures/website-widget-package/main.tsx` compatible). In `window`
scope, `ChatWindowPreview` matches light, dark, or auto surface and assistant
bubble colors to the chosen visitor theme.
The bundled App SDK stores settings per Engine connection, user and organization.
Saving returns any local storage error to the workspace.

`WidgetLauncherPreview.tsx` runs the supplied `widget.js` in a sandboxed
document. The document has temporary storage and blocks network and embedded
pages. It keeps a transparent body over the themed `bg-[var(--bg-tertiary)]`
frame and syncs the App's computed theme CSS variables (`--bg-primary`,
`--bg-secondary`, `--bg-tertiary`, `--text-primary`, `--text-secondary`,
`--border-color`, `--accent-color`, `--accent-contrast`) and `colorScheme` via
`postMessage` and a `MutationObserver` on `document.documentElement`. Edits send
the widget's existing configuration update event to the preview. The App shell
and Engine credentials stay outside.

Install reproduces the original `script` and `data-org-id` embed shape for
an already hosted script. The configuration JSON can be copied separately.
The deployment must supply its own public connection to chat.

Chrome checked the bundled App Store route, project selection, the original
launcher moving after a Position edit, embed script generation, and opening
Work chats against an isolated Engine.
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
