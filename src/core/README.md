# App core and desktop lifetime

Native status and Show look up the main `Window`, because installing an extension
child WebView means Tauri no longer classifies main as a single `WebviewWindow`.
The main-only command/caller checks and close-to-tray policy stay unchanged.

- **Purpose:** shared App entry infrastructure: routes, theme, existing Engine
  connection helpers and desktop window lifetime. Domain APIs and extension jobs
  retain their existing owners.
- **Desktop lifetime owner:** desktopLifecycle.ts synchronizes the existing
  cluaiz_run_background preference with main-only native commands. Its native
  counterpart is features/desktop_lifecycle.rs in the Tauri backend.
- **Platform:** browser has no close-to-tray capability. Desktop is cfg guarded;
  Windows runtime acceptance is recorded in the existing foundation report.

```mermaid
flowchart TD
  P["Existing localStorage preference"] --> C["DesktopLifecycleController"]
  U["Existing General Settings switch"] --> C
  B["App-root DesktopLifecycleBootstrap"] --> C
  C --> A["Main-only native policy commands"]
  A --> T["Tray availability + enabled + not quitting"]
  T --> H["CloseRequested: hide same main window"]
  S["Tray Show or left click"] --> R["Restore same main window"]
  Q["Explicit Quit"] --> E["Owned surfaces/requests close; existing Exit cleanup"]
```

## Owners

| Module | Responsibility |
| --- | --- |
| router.ts | Top-level route mapping and view-specific URL cleanup, including Work deep links |
| ThemeProvider.tsx | Existing App variables/theme owner; not duplicated by tray |
| engine.ts, tauri-api.ts | Existing connection/window helpers; engine.ts holds each running chat request with the id of its answer, so one or all can be stopped; `stop` resolves when their turns are over too (1 s at most), so a chat can be deleted right after it; `skipThinking` takes the id of one answer, or skips in the newest; title-bar close reaches native CloseRequested |
| desktopLifecycle.ts | Four native operation adapters, observable effective state, existing preference synchronization, native acknowledgement and persistence rollback |
| DesktopLifecycleBootstrap.tsx | Once-per-mounted-root initialization and visible startup failure toast |
| viewport.ts | Screen class (phone / tablet / desktop) for the responsive layout; mobile device check |
| panelStyle.ts | Panel style hook (Flat, Floating, Islands, Bordered); phones always draw Flat |
| pageFullscreen.ts | Page fullscreen (a video's fullscreen button) covers the whole screen from a maximized window too |
| appZoom.ts | Zoom of the whole App from 50% to 150%, by keys and mouse wheel; kept on this device |
| desktopPermissions.ts | Asks once for notifications in the desktop App; the microphone is asked for when its button is pressed |
| engineBridge.ts | Runs an Engine command for the screens and lists disk items |
| releaseFeatures.ts | Switch for a whole area; `automation` is on |

## Page fullscreen (pageFullscreen.ts)

When a page element asks for fullscreen, Tauri makes the window fullscreen by itself
(`tauri-runtime-wry` 2.11.2 listens to WebView2's `ContainsFullScreenElementChanged`). The App window
has no frame, and for a frameless maximized window tao 0.35.3 keeps the client area inside the
screen's work area even in fullscreen (`event_loop.rs`, WM_NCCALCSIZE, `is_maximized` branch), so a
black strip the height of the taskbar stayed at the bottom (screenshot of 2026-12-22: about
46px). On `fullscreenchange` the module checks the window: if it is maximized, it leaves fullscreen,
un-maximizes and enters fullscreen again; on leaving it maximizes the window again. A window that was
not maximized is left to Tauri. Steps run one after another in a queue, so a quick enter and leave do
not cross. It needs `core:window:allow-set-fullscreen` in `capabilities/default.json`.

Not taken: patching tao (a vendored fork to keep up to date) or giving the window a frame (changes
the title bar). Tested by hand in the desktop App; a headless browser has no Tauri window.

## Screen sizes (viewport.ts)

The App works from 300px wide (the Tauri window's `minWidth`) up. The laptop and desktop layout is
unchanged; phones and tablets get their own flow.

| Class | Width | Layout |
| --- | --- | --- |
| phone | under 640px | One pane: the list (icon rail and sidebar panel, full width) or the page with a Back bar (MobilePageBar), which names the open page or extension. Settings covers the rail and shows its menu, then one page with Back. |
| tablet | 640px to 1023px | The rail stays; the sidebar panel opens over the page as a drawer (logo, Search or Developer opens it; a tap beside it closes it). |
| desktop | 1024px and up | As before. |

Decisions:

- The edges are Tailwind's `sm` (40rem) and `lg` (64rem), so `max-sm:` and `max-lg:` classes switch at the
  same width as `useViewport()`. CSS-only changes use those classes; layout changes that need state use the
  hook. Not taken: a separate mobile component tree, which would duplicate every view.
- The tablet drawer state (`drawerOpen`) and the phone pane (`mobilePane`) are separate from the saved
  `sidebarCollapsed`, so a narrow window never changes the desktop layout. `useSidebarPanel()`
  (components/layout) picks the right one.
- `showPage()` (useLayoutStore) is called by rows that open a page: chat rows, New chat, Library, API
  endpoints and SDK pages. The Store and the Library have no sidebar panel (`hasNoPanel`): only the icon rail stays, and the saved choice for other pages is not changed there. On a phone the Library is always the page, and Back leads to the chats. Phone: the page replaces the list. Tablet: the drawer closes.
- Back on a phone: the bar's arrow, the system Back gesture (popstate) and a swipe right from the left edge.
- Touch screens (`pointer: coarse`, base.css): no tap flash, no double-tap zoom delay. Mouse: unchanged.
- `index.html` sets `viewport-fit=cover`; AppShell and phone Settings pad by `env(safe-area-inset-*)`, which
  is 0 on desktops.
- `isMobileDevice()` (user agent) hides the desktop title bar on Android and iOS Tauri builds; Settings then
  does not leave room for it.

Tested (2026-11-29, headless Chrome over CDP, port 8000 blocked, test Engine on 8011 with its own
`CLUAIZ_HOME`): 300, 360 and 768px for the chat list and a chat, APIs (overview and an endpoint), Toolkit,
Library and every Settings tab; no page wider than the screen. Desktop at 1400px: chat, APIs and Toolkit
screenshots pixel-identical to before; `node test/e2e/theme_settings.e2e.mjs` 35/35.

| Pending | Why |
| --- | --- |
| No automated responsive test in test/e2e yet | The checks above were scratch scripts |
| Automation and Notebook on a physical phone | Check navigation from the rail to the page |
| Not run in a real Android or iOS build | No mobile build in this session |

General Settings uses DesktopBackgroundSetting, the existing SettingItem,
toasts and Button. There is no separate persisted native preference database.
Native defaults to ordinary close until initial synchronization succeeds. Browser
initialization performs no native call and the desktop-only switch is disabled.

## An Engine that ends while the App is open

`engineLaunch.ts` asks the launcher for the Engine (`app_launch_engine` in the desktop App, `/__cluaiz/engine` in the web
launcher). `EngineLaunchGate` uses it at the start of the App, and Retry in the message box and Resume Generating on a failed answer while the App is open (`isEngineThere` tells them that one ended a moment ago).
`store/engine/engineWatch.ts` notices the end: when the reader of `system.events` gets no answer twice in a row, the App shows
"Cluaiz Engine is off. Press to start it."; when an Engine answers again, whoever started it, the settings are read again.

| Decision | Why | Alternative not taken |
|---|---|---|
| The Engine is started by a press only | The App cannot tell an Engine that the user stopped from one that crashed, and one that ends at its start would be started again and again | Start it by itself |
| Two missed answers, not one | One lost request is no reason to close the message box | The first miss |
| Only the Engine on the launcher's own address and port is started (`isLaunchedEngine`) | One at another address is not the App's | Start the local one for any connection |

In development nothing is started; Retry only connects again. Tests: `test/engine_off.test.ts`.

## Preference and failure contract

The existing missing-preference default remains enabled, but takes effect only
after native acknowledgement. An unavailable tray cannot enable hide. Status,
storage and native failures remain errors; the control does not report saved or
flip effective state on a rejected operation. On native failure after preference
write the controller restores the previous raw preference; rollback failures are
also surfaced. Retry re-reads native status; tray setup failure may require restart.

The desktop App allows a single instance per App identifier. A second launch
restores the existing main window. The tray probes the selected HTTP Engine
with the existing bounded health check. In native mode it checks the owned
process and the configured local HTTP port. Before starting, it checks health
again. Stop is available for the owned process and leaves extension windows open.

Stop and Quit ask for App confirmation. If the App does not acknowledge Quit
within three seconds, the native confirmation takes over. Polling updates menu
items in place. The background apps submenu counts floating extension windows
and focuses the selected window.

Native Show/Quit actions are shared by tray callbacks and commands. Hiding main
retains its broker and SDK sessions. Closing a floating window remains its own
activity Close. Explicit Quit does not prevent exit; it reaches existing owned
Engine cleanup. This feature does not add OS startup registration, headless/native
workers, durable jobs/checkpoints, multi-instance leadership or after-Quit work.
Hidden windows/processes still consume resources; no power/RAM benchmark is claimed.

Tests: node test/extension_packages.mjs --desktop; App Rust library tests; actual
Windows two-phase test/extension_runtime_acceptance.mjs --background. See test
README for fixture isolation and the distinction from physical tray mouse review.
Work file panels subscribe to chat tool completion notifications through
`workFileChanges.ts`. The event carries the project ID when chat has one.
