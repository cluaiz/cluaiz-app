# App layout

`AppShell.tsx` owns the sidebar, main panel, and global keyboard shortcuts.
It reads the current bindings from `useShortcutStore` during capture.
Modified shortcuts can run while an editor has focus. Escape and keys with
no Ctrl, Alt, or Meta stay with the focused editor. Other unbound keys reach
the browser and focused control as usual.
Dictate activates the visible chat composer's microphone button on keydown.
Key repeats are ignored.
While the composer is focused, Ctrl+D starts dictation even if an older
shortcut assignment uses Ctrl+D for another action.
Work uses the animated Layers icon on the rail.

`SidebarToggleIcon.tsx` shares the animated open and close icons across
sidebar controls and mirrors them for right-side panels.
The rail logo opens the sidebar when the panel is closed. In the Store and the Library there is no panel, so the logo opens nothing;
in the Library the rail's Search puts the cursor in the search of the page. The expanded rail
shows the logo with the default cursor.
Work project chats reuse the Chats directory and its card actions. The Work
route scopes the shared filters and keeps chat selection in the project view.

The tabs over the Chats list (`chatTabs` in `sidebarChatGrouping.ts`) are All, Pinned (with pinned chats), Old, Archive and Project, then
one for each place chats were started in (Automation, then the apps by their own names), then the user's labels. The
places of the App itself (`ownOrigins` in `features/chat/origins`: Automation, Website Widget) always have their tab, and an empty one says when
a chat appears there. The tab of an installed app exists while a chat that is not archived has that origin, and when the last one goes the
list returns to All. Automation begins with the automations that have run (`features/automation/chat/HistoryRows.tsx`). A long row scrolls sideways and the arrow keys reach every tab. A click on a chat opens it where it belongs (`openChat`).
A chat whose length is unknown is listed; only one that is known to be empty is not. The App used to save 0 for a chat it had never
opened, which hid the chats that automations write, so a saved 0 beside written lines is not believed (`EngineChatStorageDriver.ts`).
`SidebarMenuChat.tsx` is the Menu and Chat switch of a section's sidebar (Agents, Website Widget). Tests: `test/chat_origins.test.ts`.

The focused shortcut recorder handles key events while assigning a binding.
The shell dispatches each action through one handler table. The close action
uses the App's current launcher, preview, dialog, and Settings state, then
the sidebar drawer or phone list.

On a phone only the list or the page is there. The Agents page is the exception: it draws its menu into the list, so it stays
in the page, unseen, while the list is open. Without that the list of Agents was empty.

The rail has one button for the Cluaiz Store (`/app-store`) and one for Developer (`src/features/developer/README.md`) in the lower group, above Settings: it is for building,
not for daily use.
`RailApps.tsx` puts the apps above that group: those of the App itself, then the installed ones that are on, by name. An app's picture is `icon`
in its contract (`src/extensions/CONTRACT.md`), else the first letter of its name. The free height decides how many are shown (`railFit.ts`); the others are
behind the dots. The list is read again with every package change. An app that is off cannot be opened, so it has no button; the Store shows it.
In a window too low for the fixed buttons the rail scrolls. Tests: `test/rail_fit.test.ts`, `test/developer.test.cjs`.
`AppsDirectory.tsx` reads installed package receipts from the existing package
store and shows them in the sidebar of the Store. It subscribes to package
changes, so install, enable, disable and uninstall update the same sidebar.
Opening a package uses the installed workspace route, which rechecks the
receipt and enabled state before navigation. Disabled apps stay visible but
cannot be opened. The package name comes from its validated installed record.
The Chrome widget acceptance check uploads a package, finds its sidebar row,
opens it there, and confirms the workspace heading. Rerun with
`python test/website_widget_acceptance.py` after building the App preview and
widget fixture as described in the widget folder README.
The Apps button, popup tiles, and sidebar rows animate their icons once when
the pointer enters the control. They follow the App's Reduce motion setting.

The Profile button sits below Settings and opens `/profile`. Its sidebar and
compact page tabs show the same sections. Team and Activity appear when the
active non-Personal organization has another member. The chat list hides edit
actions for chats where the signed-in user is a Viewer.
See [Profile](../../features/profile/README.md).

## Read-only chat cards

`SwipeableChatCard` is `ChatSwipeRow` of `@cluaiz/ui/chat` with the App's actions; the Inbox of the website widget uses the same row.
What comes on hover goes away while a row is slid. The text of a row with a ribbon stands 6px lower, so the ribbon does not cover the name.
It accepts `readOnly` for callers that display viewer-owned chats.
It removes pin, archive and delete controls and disables drag/context actions.
Selection stays available. The caller owns role lookup; the card does not add a
second identity store. Run `node --test test/swipe_permissions.test.cjs`: three
controlled React/Motion boundary tests cover viewer selection, member actions and what is hidden during a slide.
This does not certify browser gestures or supply the caller permission wiring.
