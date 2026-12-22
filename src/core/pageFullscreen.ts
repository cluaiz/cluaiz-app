import { isTauri } from '../api/client/ipc';

/**
 * Desktop App only: a page element in fullscreen (a video's fullscreen button) covers the whole
 * screen, taskbar included. Tauri puts the window in fullscreen by itself when the page asks for it,
 * but the App window has no frame (`decorations: false`), and for a frameless window that is
 * maximized tao keeps the client area inside the screen's work area even in fullscreen
 * (tao 0.35.3 `platform_impl/windows/event_loop.rs`, WM_NCCALCSIZE), which leaves a black strip the
 * height of the taskbar at the bottom. So when the page enters fullscreen from a maximized window, the
 * window leaves fullscreen, un-maximizes and enters fullscreen again; on leaving, it is maximized
 * again. A window that was not maximized is left to Tauri.
 */
export function startPageFullscreen() {
    if (!isTauri()) return;
    let restoreMaximized = false;
    let queue = Promise.resolve();
    const run = (step: () => Promise<void>) => {
        queue = queue.then(step).catch(error => console.warn('[fullscreen] window change failed:', error));
    };
    document.addEventListener('fullscreenchange', () => {
        const entering = Boolean(document.fullscreenElement);
        run(async () => {
            const { getCurrentWindow } = await import('@tauri-apps/api/window');
            const win = getCurrentWindow();
            if (entering) {
                if (!(await win.isMaximized())) return;
                restoreMaximized = true;
                await win.setFullscreen(false);
                await win.unmaximize();
                await win.setFullscreen(true);
            } else if (restoreMaximized) {
                restoreMaximized = false;
                await win.setFullscreen(false);
                await win.maximize();
            }
        });
    });
}
