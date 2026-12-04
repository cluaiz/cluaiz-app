# App Settings

`ShortcutsSettings.tsx` records a shortcut on the focused binding button and
saves it through `useShortcutStore`. Browser-reserved combinations display
**Desktop App only** next to the action. Escape cancels recording. Reset
restores the action's default binding.

`SettingsOverlay.tsx` renders the settings panel. AppShell routes the user's
Close Overlay shortcut to the App's Settings close handler.
