/**
 * Shadows. Light themes: a soft dark shade made from --text-primary. Dark themes: soft black drop shadows;
 * surfaces separate by their own step (--bg-primary, --bg-secondary, --bg-tertiary) and 1px --border-color
 * without painting an extra inset colour wash over the surface.
 */
const shade = (percent: number) => `color-mix(in srgb, var(--text-primary) ${percent}%, transparent)`;
const black = (alpha: number) => `rgb(0 0 0 / ${alpha})`;
export const SHADOW_VALUES: Record<'light' | 'dark', Record<string, string>> = {
    light: {
        '--shadow-sm': `0 1px 2px ${shade(8)}, 0 1px 3px ${shade(6)}`,
        '--shadow-md': `0 4px 12px ${shade(10)}, 0 1px 3px ${shade(6)}`,
        '--shadow-lg': `0 12px 32px ${shade(14)}, 0 2px 6px ${shade(6)}`,
        '--shadow-overlay': `0 16px 48px ${shade(18)}, 0 0 0 1px ${shade(6)}`,
    },
    dark: {
        '--shadow-sm': `0 1px 3px ${black(0.6)}, 0 1px 2px ${black(0.4)}`,
        '--shadow-md': `0 4px 12px ${black(0.6)}, 0 1px 3px ${black(0.4)}`,
        '--shadow-lg': `0 12px 32px ${black(0.7)}, 0 2px 6px ${black(0.4)}`,
        '--shadow-overlay': `0 16px 48px ${black(0.75)}, 0 2px 8px ${black(0.4)}`,
    },
};
