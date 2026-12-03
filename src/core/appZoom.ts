import { useSyncExternalStore } from 'react';
import { isTauri } from '../api/client/ipc';

/**
 * App-wide zoom: Ctrl/Cmd + "+" / "-" / "0" and Ctrl + mouse wheel, from 50% to 150% in 10% steps.
 * The desktop App turns off WebView2's own browser zoom (and its "80% - + Reset" bubble) in
 * app/src-tauri/src/lib.rs, so this is the only zoom. ZoomPopup shows the level after each change
 * and Settings > Theme shows and changes it. The level is a per-device convenience kept in
 * localStorage; a missing or unreadable value means 100%.
 */
const KEY = 'cluaiz_app_zoom';
export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 1.5;
export const ZOOM_STEP = 0.1;

const clamp = (value: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 10) / 10));

function readSaved(): number {
    try {
        const saved = Number(localStorage.getItem(KEY));
        return Number.isFinite(saved) && saved > 0 ? clamp(saved) : 1;
    } catch {
        return 1;
    }
}

let level = 1;
/** Increments on every change made by the user, so the popup can show itself again. */
let changeCount = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

async function applyToPage(value: number) {
    if (isTauri()) {
        try {
            const { getCurrentWebview } = await import('@tauri-apps/api/webview');
            await getCurrentWebview().setZoom(value);
            return;
        } catch (error) {
            console.warn('[zoom] native zoom failed, using CSS zoom:', error);
        }
    }
    // Viewport units are not divided by CSS zoom, so a 100vh frame would end at half the window at 50% and
    // run past it at 150%; the frame sizes divide by --app-zoom (base.css, AppShell) to fill the window exactly
    const root = document.documentElement;
    (root.style as CSSStyleDeclaration & { zoom: string }).zoom = String(value);
    root.style.setProperty('--app-zoom', String(value));
}

export function getZoom(): number {
    return level;
}

export function setZoom(next: number) {
    const value = clamp(next);
    changeCount++;
    level = value;
    try { localStorage.setItem(KEY, String(value)); } catch { /* zoom still applies for this run */ }
    notify();
    void applyToPage(value);
}

export const zoomIn = () => setZoom(level + ZOOM_STEP);
export const zoomOut = () => setZoom(level - ZOOM_STEP);
export const resetZoom = () => setZoom(1);

function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

/** Current zoom level (1 = 100%) and a counter that changes on every user change. */
export function useAppZoom(): { zoom: number; changeCount: number } {
    const zoom = useSyncExternalStore(subscribe, () => level);
    const count = useSyncExternalStore(subscribe, () => changeCount);
    return { zoom, changeCount: count };
}

let started = false;

export function startAppZoom() {
    if (started) return;
    started = true;
    level = readSaved();
    if (level !== 1) void applyToPage(level);

    window.addEventListener('keydown', (event) => {
        if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
        if (event.key === '+' || event.key === '=' || event.code === 'NumpadAdd') {
            event.preventDefault();
            zoomIn();
        } else if (event.key === '-' || event.key === '_' || event.code === 'NumpadSubtract') {
            event.preventDefault();
            zoomOut();
        } else if (event.key === '0' || event.code === 'Numpad0') {
            event.preventDefault();
            resetZoom();
        }
    }, { capture: true });

    window.addEventListener('wheel', (event) => {
        if (!event.ctrlKey) return;
        event.preventDefault();
        if (event.deltaY < 0) zoomIn(); else zoomOut();
    }, { passive: false, capture: true });
}

/**
 * Converts a screen measurement (getBoundingClientRect, clientX, innerWidth) into the CSS pixels a `position: fixed`
 * element uses. Under the browser's CSS zoom on <html> the two differ by the zoom level, so a menu placed with raw
 * screen numbers lands off its button by that factor (at 120%, 20% too far right). In the desktop App the zoom is
 * native and this returns the number unchanged.
 */
export function toCssPx(screenPx: number): number {
    if (typeof document === 'undefined') return screenPx;
    const zoom = Number((document.documentElement.style as CSSStyleDeclaration & { zoom: string }).zoom) || 1;
    return screenPx / zoom;
}
