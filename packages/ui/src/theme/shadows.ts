/**
 * Shadows. Light themes: a soft dark shade made from --text-primary. Dark themes: a black shadow plus a lighter
 * face. The inset part fills the item with 5-11% of --text-primary (higher lift, lighter face), the elevation
 * overlay Material Design uses on dark themes, because a black shadow cannot show on a pure black (OLED) page.
 * No border, edge or glow. The inset part paints over the item's own background, under its content.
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
        '--shadow-sm': `inset 0 0 0 100vmax ${shade(5)}, 0 1px 3px ${black(0.6)}, 0 1px 2px ${black(0.4)}`,
        '--shadow-md': `inset 0 0 0 100vmax ${shade(7)}, 0 4px 12px ${black(0.6)}, 0 1px 3px ${black(0.4)}`,
        '--shadow-lg': `inset 0 0 0 100vmax ${shade(9)}, 0 12px 32px ${black(0.7)}, 0 2px 6px ${black(0.4)}`,
        '--shadow-overlay': `inset 0 0 0 100vmax ${shade(11)}, 0 16px 48px ${black(0.75)}, 0 2px 8px ${black(0.4)}`,
    },
};
