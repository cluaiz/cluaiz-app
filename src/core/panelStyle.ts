import type { CSSProperties } from 'react';
import { isThemeDark, useThemeStore } from '../store/ui/useThemeStore';
import { useViewport } from './viewport';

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
/**
 * Panel shadows, soft enough not to look black (owner, 2026-11-29: the old 25% black, 12px shadow looked dirty).
 * Inside draws the shadow within the panel's edge, so the panel looks pressed into the frame.
 */
const PANEL_SHADOWS = {
    outside: { light: '0 1px 2px rgba(0,0,0,0.04), 0 4px 14px rgba(0,0,0,0.06)', dark: '0 1px 2px rgba(0,0,0,0.3), 0 4px 16px rgba(0,0,0,0.22)' },
    inside: { light: 'inset 0 1px 4px rgba(0,0,0,0.09), inset 0 0 0 1px rgba(0,0,0,0.03)', dark: 'inset 0 2px 8px rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.03)' },
};

/*
 * An inside shadow is painted by an overlay (::after) above the panel's content: children with their own
 * background (the chat list paints --bg-primary) would otherwise cover an inset box-shadow.
 */
const INSIDE_SHADOW = "after:content-[''] after:absolute after:inset-0 after:rounded-[inherit] after:pointer-events-none after:z-40 after:shadow-[var(--panel-shadow)]";

/**
 * The Islands frame colour: the sidebar colour with a little of the text colour mixed in. Light themes take
 * 10%; dark themes only 4%, because 10% of a light text colour turned the dark frame visibly grey (owner,
 * 2026-11-29: "dark mode mein frame bahut grey"). Also used by the Islands preview tile.
 */
export function islandsFrame(dark: boolean): string {
    return `color-mix(in srgb, var(--bg-secondary) ${dark ? 96 : 90}%, var(--text-primary) ${dark ? 4 : 10}%)`;
}

export function usePanelStyle() {
    const chosen = useThemeStore(state => state.panelStyle);
    // Phones draw every style flat: one pane fills the screen, and 8px gaps on a 360px screen only waste room.
    // The chosen style is kept and comes back on a wider window.
    const style = useViewport() === 'phone' ? 'flat' : chosen;
    const body = useThemeStore(state => state.panelBodyShade);
    const sidebar = useThemeStore(state => state.panelSidebarShade);
    const shadow = useThemeStore(state => state.panelShadow);
    const dark = useThemeStore(state => isThemeDark(state.theme));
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
    // Islands: the frame (title bar and the gaps) is a step off the sidebar card, so the cards stand out
    frameStyle['--frame-bg'] = islands ? islandsFrame(dark) : 'var(--bg-secondary)';
    if (shadow !== 'none') frameStyle['--panel-shadow'] = PANEL_SHADOWS[shadow][dark ? 'dark' : 'light'];
    const shadowClass = shadow === 'inside' ? INSIDE_SHADOW : shadow === 'outside' ? 'shadow-[var(--panel-shadow)]' : '';
    // Bordered uses its own line, not --border-color, so "Borders: None" cannot make the panel edge vanish
    const card = style === 'bordered'
        ? 'rounded-[var(--radius-lg)] border border-[color-mix(in_srgb,var(--text-primary)_16%,transparent)]'
        : `rounded-[var(--radius-lg)] ${shadowClass}`;
    return {
        style,
        floating,
        islands,
        /** Tailwind classes for the body panel */
        panelClass: floating ? card : '',
        /** Islands only: classes that make the icon rail, the sidebar panel and the Settings menu cards of the same shape */
        sidebarCardClass: islands ? card : '',
        /** Inline style for the body panel */
        panelStyle: Object.keys(panelStyle).length ? (panelStyle as CSSProperties) : undefined,
        /** Inline style for the frame around sidebar and body; always sets --frame-bg */
        frameStyle: frameStyle as CSSProperties,
    };
}
