import { isTauri } from '../api/client/ipc';

/**
 * Desktop App only: ask for notification permission once at start. The Rust side
 * (allow_microphone in app/src-tauri/src/lib.rs) grants every permission the App's own pages ask
 * for, so this shows no prompt and the Settings page no longer reports "blocked". The microphone
 * is asked for when the mic button is pressed, so the Windows mic indicator does not light up at
 * start.
 */
export function startDesktopPermissions() {
    if (!isTauri() || typeof Notification === 'undefined') return;
    if (Notification.permission !== 'granted') {
        void Notification.requestPermission().catch(() => {});
    }
}
