import type { CSSProperties } from 'react';
import { useThemeStore } from '../store/ui/useThemeStore';

/**
 * A theme colour made lighter (value > 0, toward white) or darker (value < 0, toward black). 0.2% per step, so
 * -30 mixes 6% black, the same as -30 gave on the first -100..100 slider (owner, 2026-11-29).
 */
function shade(themeVar: string, value: number): string {
    const amount = Math.abs(value) * 0.2;
    return `color-mix(in srgb, var(${themeVar}) ${100 - amount}%, ${value > 0 ? '#ffffff' : '#000000'} ${amount}%)`;
}

/**
 * Settings > Theme > Panel style. "Floating" draws the main area (and the Settings body) as a rounded panel set
 * into the window, with a shadow. By default both keep the theme's own colours (body --bg-primary, frame and
 * sidebar --bg-secondary), as in Flat (owner, 2026-11-29: the floating colours must not differ unless chosen).
 * The Body shade and Sidebar shade sliders in Settings change them on purpose, in Flat and Floating alike.
 *
 * frameStyle goes on the element around sidebar and body (AppShell row, Settings window) and changes
 * --bg-secondary there; panelStyle goes on the body and changes --bg-primary and puts --bg-secondary back, so the
 * chat input and cards inside the body keep the theme colour. --theme-bg-* are set by ThemeProvider.
 * AppShell and SettingsOverlay both read this, so the two always look the same.
 */
export function usePanelStyle() {
    const floating = useThemeStore(state => state.panelStyle === 'floating');
    const body = useThemeStore(state => state.panelBodyShade);
    const sidebar = useThemeStore(state => state.panelSidebarShade);
    const panelStyle: Record<string, string> = {};
    const frameStyle: Record<string, string> = {};
    // Both shades work in Flat and Floating (owner, 2026-11-29)
    if (body !== 0) panelStyle['--bg-primary'] = shade('--theme-bg-primary', body);
    if (sidebar !== 0) {
        frameStyle['--bg-secondary'] = shade('--theme-bg-secondary', sidebar);
        panelStyle['--bg-secondary'] = 'var(--theme-bg-secondary)';
    }
    return {
        floating,
        /** Tailwind classes for the panel itself */
        panelClass: floating ? 'rounded-2xl shadow-[0_1px_12px_rgba(0,0,0,0.25)]' : '',
        /** Inline style for the body panel */
        panelStyle: Object.keys(panelStyle).length ? (panelStyle as CSSProperties) : undefined,
        /** Inline style for the frame around sidebar and body */
        frameStyle: Object.keys(frameStyle).length ? (frameStyle as CSSProperties) : undefined,
    };
}
