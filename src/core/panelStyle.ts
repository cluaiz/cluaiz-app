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
 * into the window, with a shadow; "Bordered" is the same panel with a thin line instead of the shadow; "Islands"
 * makes the sidebar a rounded card as well, on a frame one step darker (--frame-bg). By default both keep the theme's own colours (body --bg-primary, frame and
 * sidebar --bg-secondary), as in Flat (owner, 2026-11-29: the floating colours must not differ unless chosen).
 * The Body shade and Sidebar shade sliders in Settings change them on purpose, in Flat and Floating alike.
 *
 * frameStyle goes on the element around sidebar and body (AppShell row, Settings window) and changes
 * --bg-secondary there; panelStyle goes on the body and changes --bg-primary and puts --bg-secondary back, so the
 * chat input and cards inside the body keep the theme colour. --theme-bg-* are set by ThemeProvider.
 * AppShell and SettingsOverlay both read this, so the two always look the same.
 */
export function usePanelStyle() {
    const style = useThemeStore(state => state.panelStyle);
    const body = useThemeStore(state => state.panelBodyShade);
    const sidebar = useThemeStore(state => state.panelSidebarShade);
    /** Every style except Flat draws the body as a rounded panel inside the frame */
    const floating = style !== 'flat';
    const islands = style === 'islands';
    const panelStyle: Record<string, string> = {};
    const frameStyle: Record<string, string> = {};
    // Both shades work in every panel style (owner, 2026-11-29)
    if (body !== 0) panelStyle['--bg-primary'] = shade('--theme-bg-primary', body);
    if (sidebar !== 0) {
        frameStyle['--bg-secondary'] = shade('--theme-bg-secondary', sidebar);
        panelStyle['--bg-secondary'] = 'var(--theme-bg-secondary)';
    }
    // Islands: the frame (title bar and the gaps) is a step darker than the sidebar card, so both cards stand out
    frameStyle['--frame-bg'] = islands
        ? 'color-mix(in srgb, var(--bg-secondary) 90%, var(--text-primary) 10%)'
        : 'var(--bg-secondary)';
    // Bordered uses its own line, not --border-color, so "Borders: None" cannot make the panel edge vanish
    const card = style === 'bordered'
        ? 'rounded-2xl border border-[color-mix(in_srgb,var(--text-primary)_16%,transparent)]'
        : 'rounded-2xl shadow-[0_1px_12px_rgba(0,0,0,0.25)]';
    return {
        style,
        floating,
        islands,
        /** Tailwind classes for the body panel */
        panelClass: floating ? card : '',
        /** Islands only: classes that make the sidebar (and the Settings menu) a card of the same shape */
        sidebarCardClass: islands ? card : '',
        /** Inline style for the body panel */
        panelStyle: Object.keys(panelStyle).length ? (panelStyle as CSSProperties) : undefined,
        /** Inline style for the frame around sidebar and body; always sets --frame-bg */
        frameStyle: frameStyle as CSSProperties,
    };
}
