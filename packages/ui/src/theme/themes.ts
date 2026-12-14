/** Every theme name the App knows (cyberpunk, matrix and pixel stay in the code but are not offered in Settings) */
export type AppTheme = 'dark' | 'jade' | 'ocean' | 'aubergine' | 'light' | 'jade-light' | 'ocean-light' | 'aubergine-light' | 'cyberpunk' | 'matrix' | 'pixel';

export interface ThemeVariables {
    name: string;
    class: string;
    properties: {
        '--bg-primary': string;
        '--bg-secondary': string;
        '--bg-tertiary': string;
        '--border-color': string;
        '--accent-color': string;
        '--accent-glow': string;
        '--text-primary': string;
        '--text-secondary': string;
        '--text-muted': string;
        '--radius-base': string;
        '--font-family': string;
        '--border-style': string;
        '--glow-effect': string;
    };
}

/**
 * Settings themes (owner, 2026-12-14): four dark and four light families. Each family is one colour (black, jade,
 * ocean, aubergine), and each of its six dots is a full variant: the dot sets the background, the accent and the
 * text together, all shades of that colour. Only the background and the accent are written here; every other
 * surface and text colour is mixed from them (themePalette), so a variant never has a stray colour.
 */
export const THEME_CHOICES: AppTheme[] = ['dark', 'jade', 'ocean', 'aubergine', 'light', 'jade-light', 'ocean-light', 'aubergine-light'];

/** Themes with a light background; every other theme is dark. */
export const LIGHT_THEMES: readonly AppTheme[] = ['light', 'jade-light', 'ocean-light', 'aubergine-light'];

/** Themes saved by an older App and the theme that replaced each (2026-12-14). */
export const RENAMED_THEMES: Record<string, AppTheme> = {
    oled: 'dark', graphite: 'dark', midnight: 'ocean', classic: 'light', mint: 'jade-light', rose: 'aubergine-light',
};

/** One dot of a theme card: the background and the accent of that variant. */
export interface ThemeVariant { bg: string; accent: string }

const FAMILY_NAMES: Record<string, string> = {
    dark: 'Black', jade: 'Jade', ocean: 'Ocean', aubergine: 'Aubergine',
    light: 'White', 'jade-light': 'Jade Light', 'ocean-light': 'Ocean Light', 'aubergine-light': 'Aubergine Light',
};

/** The six variants of each family, first = the default. Black: OLED black, then deeper to lighter greys. Accents
 * are muted shades of the family colour, never a bright or glowing one (owner, 2026-12-14). */
export const THEME_VARIANTS: Record<string, ThemeVariant[]> = {
    dark: [
        { bg: '#000000', accent: '#fafafa' }, { bg: '#0c0c0d', accent: '#e4e4e7' }, { bg: '#141416', accent: '#d4d4d8' },
        { bg: '#1b1b1e', accent: '#a1a1aa' }, { bg: '#222226', accent: '#f4f4f5' }, { bg: '#0b0d11', accent: '#cbd5e1' },
    ],
    jade: [
        { bg: '#021411', accent: '#6fa898' }, { bg: '#04201a', accent: '#8fbfb0' }, { bg: '#051f20', accent: '#8eb69b' },
        { bg: '#08261e', accent: '#a9cfc2' }, { bg: '#0b2b26', accent: '#c9e3d4' }, { bg: '#062a23', accent: '#5b9c8a' },
    ],
    ocean: [
        { bg: '#01131a', accent: '#6b98ad' }, { bg: '#021d24', accent: '#8fb3c4' }, { bg: '#042933', accent: '#b7d3df' },
        { bg: '#0a1a24', accent: '#7aa3b5' }, { bg: '#063442', accent: '#a9c8d6' }, { bg: '#03222a', accent: '#5c8aa0' },
    ],
    aubergine: [
        { bg: '#0f0914', accent: '#9d88b5' }, { bg: '#150d1b', accent: '#b6a5cb' }, { bg: '#1c1324', accent: '#a893c0' },
        { bg: '#1a1020', accent: '#8a77a3' }, { bg: '#22162b', accent: '#cbbfdb' }, { bg: '#120c18', accent: '#9481ad' },
    ],
    light: [
        { bg: '#ffffff', accent: '#18181b' }, { bg: '#fafafa', accent: '#27272a' }, { bg: '#f5f5f4', accent: '#3f3f46' },
        { bg: '#f4f4f5', accent: '#52525b' }, { bg: '#f8fafc', accent: '#334155' }, { bg: '#f0f0f0', accent: '#000000' },
    ],
    'jade-light': [
        { bg: '#f4fbf8', accent: '#0c6b5b' }, { bg: '#ddf4ed', accent: '#08453a' }, { bg: '#daf1de', accent: '#235347' },
        { bg: '#eef7f2', accent: '#2f6f60' }, { bg: '#e8f5f0', accent: '#05261f' }, { bg: '#f7fcfa', accent: '#0b2b26' },
    ],
    'ocean-light': [
        { bg: '#f3f9fc', accent: '#216a85' }, { bg: '#e6f2f8', accent: '#093f52' }, { bg: '#e0eff6', accent: '#063442' },
        { bg: '#f7fbfd', accent: '#2c6680' }, { bg: '#eaf4f9', accent: '#021d24' }, { bg: '#edf6fa', accent: '#1b5670' },
    ],
    'aubergine-light': [
        { bg: '#faf7fc', accent: '#6b4a8c' }, { bg: '#f2ecf7', accent: '#553872' }, { bg: '#f7f2fa', accent: '#75598f' },
        { bg: '#efe7f5', accent: '#3e2754' }, { bg: '#fcfafd', accent: '#1d1325' }, { bg: '#f4eef8', accent: '#5f4a78' },
    ],
};

/** The accents of each card's dots (first = the default). */
export const THEME_ACCENTS: Record<string, string[]> = Object.fromEntries(
    Object.entries(THEME_VARIANTS).map(([id, variants]) => [id, variants.map(variant => variant.accent)]),
);

/** a and b as '#rrggbb', `amount` of b (0..1) mixed into a. */
function mixHex(a: string, b: string, amount: number): string {
    const ca = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
    const cb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
    return `#${ca.map((c, i) => Math.round(c + (cb[i] - c) * amount).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * The full theme for a family and an accent. A dot's accent gives that dot's background; any other accent (from
 * the colour picker) gets a background mixed from it, so the picked colour also tints the background.
 */
export function themePalette(id: string, accent?: string): ThemeVariables {
    const variants = THEME_VARIANTS[id] ?? THEME_VARIANTS.dark;
    const dark = !LIGHT_THEMES.includes(id as AppTheme);
    const hex = /^#[0-9a-f]{6}$/i.test(accent ?? '') ? accent!.toLowerCase() : variants[0].accent;
    const bg = variants.find(variant => variant.accent === hex)?.bg ?? (dark ? mixHex('#050505', hex, 0.08) : mixHex('#ffffff', hex, 0.05));
    // Surfaces step from the background toward the accent; text is the accent's own tint near white or black.
    const text = dark ? mixHex('#fafafa', hex, 0.12) : mixHex('#0a0a0a', hex, 0.25);
    const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return {
        name: FAMILY_NAMES[id] ?? id,
        class: `theme-${id}`,
        properties: {
            '--bg-primary': bg,
            '--bg-secondary': mixHex(bg, hex, dark ? 0.04 : 0.035),
            '--bg-tertiary': mixHex(bg, hex, dark ? 0.08 : 0.07),
            '--border-color': mixHex(bg, hex, dark ? 0.16 : 0.15),
            '--accent-color': hex,
            '--accent-glow': `rgba(${r}, ${g}, ${b}, ${dark ? 0.25 : 0.15})`,
            '--text-primary': text,
            '--text-secondary': mixHex(bg, text, 0.8),
            '--text-muted': mixHex(bg, text, 0.55),
            '--radius-base': '8px',
            '--font-family': 'system-ui, -apple-system, sans-serif',
            '--border-style': 'solid',
            '--glow-effect': 'none',
        },
    };
}

/** Every theme with its default variant (the cards and the App apply themePalette with the chosen accent). */
export const THEMES: Record<string, ThemeVariables> = {
    ...Object.fromEntries(THEME_CHOICES.map(id => [id, themePalette(id)])),
    cyberpunk: {
        name: 'Cyberpunk Neon',
        class: 'theme-cyberpunk',
        properties: {
            '--bg-primary': '#000000',
            '--bg-secondary': '#030303',
            '--bg-tertiary': '#080808',
            '--border-color': '#111111',
            '--accent-color': '#00f0ff',
            '--accent-glow': 'rgba(0, 240, 255, 0.45)',
            '--text-primary': '#ffffff',
            '--text-secondary': '#cbd5e1',
            '--text-muted': '#a0a5c0',
            '--radius-base': '0px',
            '--font-family': 'ui-monospace, Consolas, Monaco, monospace',
            '--border-style': 'solid',
            '--glow-effect': '0 0 12px rgba(0, 240, 255, 0.35), 0 0 4px rgba(255, 0, 127, 0.2)',
        },
    },
    matrix: {
        name: 'Matrix Console',
        class: 'theme-matrix',
        properties: {
            '--bg-primary': '#000000',
            '--bg-secondary': '#050c05',
            '--bg-tertiary': '#0d1a0d',
            '--border-color': '#00ff00',
            '--accent-color': '#00ff00',
            '--accent-glow': 'rgba(0, 255, 0, 0.6)',
            '--text-primary': '#00ff00',
            '--text-secondary': '#33ff33',
            '--text-muted': '#004400',
            '--radius-base': '0px',
            '--font-family': 'Courier New, Courier, monospace',
            '--border-style': 'solid',
            '--glow-effect': '0 0 8px rgba(0, 255, 0, 0.4)',
        },
    },
    pixel: {
        name: 'Pixel Retro',
        class: 'theme-pixel',
        properties: {
            '--bg-primary': '#1c120c',
            '--bg-secondary': '#2e1c12',
            '--bg-tertiary': '#3d2518',
            '--border-color': '#f2a65a',
            '--accent-color': '#f2a65a',
            '--accent-glow': 'rgba(242, 166, 90, 0.2)',
            '--text-primary': '#fce3b8',
            '--text-secondary': '#ecc082',
            '--text-muted': '#7a5135',
            '--radius-base': '0px',
            '--font-family': '"Courier New", Courier, monospace',
            '--border-style': 'double',
            '--glow-effect': 'none',
        },
    },
};
