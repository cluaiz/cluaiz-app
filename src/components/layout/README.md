# App layout

`AppShell.tsx` owns the sidebar, main panel, and global keyboard shortcuts.
It reads the current bindings from `useShortcutStore` during capture.
Modified shortcuts can run while an editor has focus. Escape and keys with
no Ctrl, Alt, or Meta stay with the focused editor. Other unbound keys reach
the browser and focused control as usual.

The focused shortcut recorder handles key events while assigning a binding.
The shell dispatches each action through one handler table. The close action
uses the App's current launcher, preview, dialog, and Settings state, then
the sidebar drawer or phone list.

## Read-only chat cards

`SwipeableChatCard` accepts `readOnly` for callers that display viewer-owned chats.
It removes pin, archive and delete controls and disables drag/context actions.
Selection stays available. The caller owns role lookup; the card does not add a
second identity store. Run `node --test test/swipe_permissions.test.cjs`: two
controlled React/Motion boundary tests cover viewer selection and member actions.
This does not certify browser gestures or supply the caller permission wiring.
