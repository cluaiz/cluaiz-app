import type { ThemeVariables } from './themes';
import { SHADOW_VALUES } from './shadows';

/** The background glow of a fresh App. A background chosen apart from the brand colour stays as it is up to this value. */
export const DEFAULT_BACKGROUND_GLOW = 15;

/** The Settings > Theme values that change the theme tokens. */
export interface ThemeKnobs {
    /** The background is dark (dark and light backgrounds have separate shadows). */
    dark: boolean;
    /** Accent colour as #rrggbb. */
    accent: string;
    /** Background glow, 0 to 100: how much accent is mixed into the backgrounds and the border. */
    bgGlowOpacity: number;
    /**
     * Whose colour the glow takes up to DEFAULT_BACKGROUND_GLOW, for a background that does not belong to `accent`
     * (ThemePalette.tint): the accent of the background's own ready dot, or null for no glow at all, so a chosen
     * background is shown exactly. Above the default, `accent` is mixed in as always. Left out: `accent`.
     */
    backgroundTint?: string | null;
    /** Borders and contrast, 0 to 100. 50 keeps the theme; below fades the border; above moves border and text toward the text colour. */
    borderStrength: number;
    /** Text size in px; 14 is the default. */
    fontSize: number;
    /** Chat text scale (stays 1.0 in the App). */
    textScale: number;
    /** Resolved font stack for --font-family. */
    fontFamily: string;
    /** Compact density: root font size 93.75%. */
    compactMode: boolean;
}

/** The result: CSS variables to set on the theme root, plus the root font size. */
export interface DerivedTheme {
    vars: Record<string, string>;
    rootFontSize: string;
}

/** Black or white text for an accent background (YIQ brightness). */
export function contrastColor(hexColor: string): string {
    if (!hexColor || hexColor === 'none') return 'var(--text-primary)';
    const hex = hexColor.replace('#', '');
    if (hex.length < 6) return '#ffffff';
    const r = parseInt(hex.substr(0, 2), 16) || 0;
    const g = parseInt(hex.substr(2, 2), 16) || 0;
    const b = parseInt(hex.substr(4, 2), 16) || 0;
    return (r * 299 + g * 587 + b * 114) / 1000 >= 128 ? '#000000' : '#ffffff';
}

/** The radius scale from a theme's --radius-base. A base of 0 (or not a number) is a sharp theme: every step 0px. */
export function deriveRadii(radiusBase: string | undefined): Record<string, string> {
    const base = parseInt(radiusBase || '8px', 10);
    if (isNaN(base) || base === 0) {
        return { '--radius-none': '0px', '--radius-sm': '0px', '--radius-md': '0px', '--radius-lg': '0px', '--radius-xl': '0px', '--radius-full': '0px' };
    }
    return {
        '--radius-none': '0px',
        '--radius-sm': `${Math.max(2, Math.round(base * 0.5))}px`,
        '--radius-md': `${base}px`,
        // One radius for controls and surfaces (owner, 2026-12-13): a dropdown panel, a card and a dialog
        // use the same radius as the trigger or button that sits next to them.
        '--radius-lg': `${base}px`,
        '--radius-xl': `${base * 2}px`,
        '--radius-full': '9999px',
    };
}

/**
 * Every CSS variable the App sets from a theme and the Settings knobs. ThemeProvider applies it to <html>;
 * the SDK showcase applies it to a sandbox element. Pure: no DOM access.
 */
export function deriveThemeVars(theme: ThemeVariables, knobs: ThemeKnobs): DerivedTheme {
    const vars: Record<string, string> = {};
    const accent = knobs.accent;
    const r = parseInt(accent.slice(1, 3), 16) || 0;
    const g = parseInt(accent.slice(3, 5), 16) || 0;
    const b = parseInt(accent.slice(5, 7), 16) || 0;
    vars['--accent-color-rgb'] = `${r}, ${g}, ${b}`;
    const accentContrast = contrastColor(accent);
    vars['--accent-contrast'] = accentContrast;

    const tint = knobs.backgroundTint === undefined ? accent : knobs.backgroundTint;
    const percent = (share: number, glow: number) => `${Number((share * glow / 100).toFixed(3))}%`;
    /** `value` with the background glow; `share` is the percentage at full glow. */
    const glowing = (value: string, share: number) => {
        if (tint?.toLowerCase() === accent.toLowerCase()) return `color-mix(in srgb, ${accent} calc(var(--bg-glow-opacity) * ${share}%), ${value})`;
        const own = Math.min(knobs.bgGlowOpacity, DEFAULT_BACKGROUND_GLOW);
        const more = (knobs.bgGlowOpacity - own) / (100 - DEFAULT_BACKGROUND_GLOW) * 100;
        const base = tint ? `color-mix(in srgb, ${tint} ${percent(share, own)}, ${value})` : value;
        return more ? `color-mix(in srgb, ${accent} ${percent(share, more)}, ${base})` : base;
    };

    for (const [name, value] of Object.entries(theme.properties)) {
        if (name === '--accent-color') vars[name] = accent;
        else if (name === '--accent-glow') vars[name] = `rgba(${r}, ${g}, ${b}, 0.25)`;
        else if (name === '--bg-primary' || name === '--bg-secondary' || name === '--bg-tertiary') {
            vars[name] = glowing(value, 10);
            // Same colour under a second name, for the Floating panel shades (core/panelStyle.ts)
            vars[name.replace('--bg-', '--theme-bg-')] = `var(${name})`;
        } else if (name === '--border-color') {
            vars[name] = glowing(value, 15);
        } else vars[name] = value;
    }

    // Borders and contrast: below 50 the border fades (0 = none); above 50 border and secondary text move toward the text colour.
    const p = theme.properties;
    const base = vars['--border-color'] || p['--border-color'];
    if (knobs.borderStrength < 50) {
        vars['--border-color'] = `color-mix(in srgb, ${base} ${knobs.borderStrength * 2}%, transparent)`;
    } else if (knobs.borderStrength > 50) {
        const extra = (knobs.borderStrength - 50) / 50;
        vars['--border-color'] = `color-mix(in srgb, ${p['--text-primary']} ${Math.round(extra * 35)}%, ${base})`;
        vars['--text-muted'] = `color-mix(in srgb, ${p['--text-secondary']} ${Math.round(extra * 100)}%, ${p['--text-muted']})`;
        vars['--text-secondary'] = `color-mix(in srgb, ${p['--text-primary']} ${Math.round(extra * 100)}%, ${p['--text-secondary']})`;
    }

    const textSizeScale = knobs.fontSize / 14;
    vars['--text-scale'] = String(textSizeScale);
    vars['--font-family'] = knobs.fontFamily;
    vars['--chat-bubble-bg-my'] = 'var(--accent-color)';
    vars['--chat-bubble-fg-my'] = accentContrast;
    vars['--chat-bubble-font-size'] = `${14.5 * textSizeScale * knobs.textScale}px`;
    vars['--bg-glow-opacity'] = (knobs.bgGlowOpacity / 100).toString();
    // The foundation shadows (FOUNDATION.md section 7): theme-made, one set for light and one for dark backgrounds.
    Object.assign(vars, SHADOW_VALUES[knobs.dark ? 'dark' : 'light']);
    vars['--scrollbar-bg'] = p['--bg-secondary'];
    vars['--scrollbar-thumb'] = p['--border-color'];
    Object.assign(vars, deriveRadii(p['--radius-base']));
    return { vars, rootFontSize: knobs.compactMode ? '93.75%' : '100%' };
}
