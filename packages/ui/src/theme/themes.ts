/** Every theme name the App knows (cyberpunk, matrix and pixel stay in the code but are not offered in Settings) */
export type AppTheme = 'dark' | 'oled' | 'midnight' | 'graphite' | 'light' | 'classic' | 'mint' | 'rose' | 'cyberpunk' | 'matrix' | 'pixel';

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

export const THEMES: Record<string, ThemeVariables> = {
    dark: {
        name: 'Dark Modern',
        class: 'theme-dark',
        properties: {
            '--bg-primary': '#09090b',
            '--bg-secondary': '#121214',
            '--bg-tertiary': '#18181b',
            '--border-color': '#27272a',
            '--accent-color': '#4f46e5',
            '--accent-glow': 'rgba(79, 70, 229, 0.25)',
            '--text-primary': '#f4f4f5',
            '--text-secondary': '#d4d4d8',
            '--text-muted': '#9ca3af',
            '--radius-base': '8px',
            '--font-family': 'system-ui, -apple-system, sans-serif',
            '--border-style': 'solid',
            '--glow-effect': '0 0 10px rgba(79, 70, 229, 0.15)',
        },
    },
    oled: {
        name: 'OLED Black',
        class: 'theme-oled',
        properties: {
            '--bg-primary': '#000000',
            '--bg-secondary': '#080808',
            '--bg-tertiary': '#101010',
            '--border-color': '#1f1f1f',
            '--accent-color': '#ffffff',
            '--accent-glow': 'rgba(255, 255, 255, 0.15)',
            '--text-primary': '#ffffff',
            '--text-secondary': '#d4d4d4',
            '--text-muted': '#858585',
            '--radius-base': '8px',
            '--font-family': 'system-ui, -apple-system, sans-serif',
            '--border-style': 'solid',
            '--glow-effect': 'none',
        },
    },
    light: {
        name: 'Light Modern',
        class: 'theme-light',
        properties: {
            '--bg-primary': '#f8fafc',
            '--bg-secondary': '#f1f5f9',
            '--bg-tertiary': '#e2e8f0',
            '--border-color': '#cbd5e1',
            '--accent-color': '#2563eb',
            '--accent-glow': 'rgba(37, 99, 235, 0.15)',
            '--text-primary': '#0f172a',
            '--text-secondary': '#334155',
            '--text-muted': '#64748b',
            '--radius-base': '8px',
            '--font-family': 'system-ui, -apple-system, sans-serif',
            '--border-style': 'solid',
            '--glow-effect': 'none',
        },
    },
    classic: {
        name: 'Light Classic',
        class: 'theme-classic',
        // Warm paper tones (cream background, brown-grey text), so it is clearly different from the cool
        // blue-grey Light Modern; before 2026-11-29 the two were near-identical whites.
        properties: {
            '--bg-primary': '#fbf8f1',
            '--bg-secondary': '#f4eee2',
            '--bg-tertiary': '#ebe2d0',
            '--border-color': '#dccfb8',
            '--accent-color': '#b45309',
            '--accent-glow': 'rgba(180, 83, 9, 0.15)',
            '--text-primary': '#2b2420',
            '--text-secondary': '#4a3f36',
            '--text-muted': '#85776a',
            '--radius-base': '8px',
            '--font-family': 'system-ui, -apple-system, sans-serif',
            '--border-style': 'solid',
            '--glow-effect': 'none',
        },
    },
    midnight: {
        name: 'Midnight Blue',
        class: 'theme-midnight',
        properties: {
            '--bg-primary': '#0b1120',
            '--bg-secondary': '#111a2e',
            '--bg-tertiary': '#17223a',
            '--border-color': '#243149',
            '--accent-color': '#3b82f6',
            '--accent-glow': 'rgba(59, 130, 246, 0.25)',
            '--text-primary': '#e6edf7',
            '--text-secondary': '#c3cede',
            '--text-muted': '#8693a8',
            '--radius-base': '8px',
            '--font-family': 'system-ui, -apple-system, sans-serif',
            '--border-style': 'solid',
            '--glow-effect': 'none',
        },
    },
    graphite: {
        name: 'Graphite',
        class: 'theme-graphite',
        properties: {
            '--bg-primary': '#1c1c1e',
            '--bg-secondary': '#232325',
            '--bg-tertiary': '#2c2c2f',
            '--border-color': '#3a3a3d',
            '--accent-color': '#a1a1aa',
            '--accent-glow': 'rgba(161, 161, 170, 0.2)',
            '--text-primary': '#ececee',
            '--text-secondary': '#cfcfd3',
            '--text-muted': '#97979d',
            '--radius-base': '8px',
            '--font-family': 'system-ui, -apple-system, sans-serif',
            '--border-style': 'solid',
            '--glow-effect': 'none',
        },
    },
    mint: {
        name: 'Soft Mint',
        class: 'theme-mint',
        properties: {
            '--bg-primary': '#f4faf7',
            '--bg-secondary': '#e9f4ee',
            '--bg-tertiary': '#dcede4',
            '--border-color': '#c3dccf',
            '--accent-color': '#0f766e',
            '--accent-glow': 'rgba(15, 118, 110, 0.15)',
            '--text-primary': '#12302a',
            '--text-secondary': '#2e4a43',
            '--text-muted': '#5f7a72',
            '--radius-base': '8px',
            '--font-family': 'system-ui, -apple-system, sans-serif',
            '--border-style': 'solid',
            '--glow-effect': 'none',
        },
    },
    rose: {
        name: 'Soft Rose',
        class: 'theme-rose',
        properties: {
            '--bg-primary': '#fdf6f7',
            '--bg-secondary': '#f8ecee',
            '--bg-tertiary': '#f1dfe3',
            '--border-color': '#e6cbd1',
            '--accent-color': '#be185d',
            '--accent-glow': 'rgba(190, 24, 93, 0.15)',
            '--text-primary': '#33191f',
            '--text-secondary': '#53333b',
            '--text-muted': '#8a6a71',
            '--radius-base': '8px',
            '--font-family': 'system-ui, -apple-system, sans-serif',
            '--border-style': 'solid',
            '--glow-effect': 'none',
        },
    },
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

/** Themes offered in Settings, dark ones first (cyberpunk, matrix and pixel stay in the code but are not offered) */
export const THEME_CHOICES: AppTheme[] = ['dark', 'oled', 'midnight', 'graphite', 'light', 'classic', 'mint', 'rose'];

/**
 * Accents offered on each theme's card (first = its default, unchanged). Each set stays in the theme's own colour
 * family, so every dot suits that background: no red, yellow or green that reads as an error, warning or success.
 * dark: cool jewel tones on neutral grey; oled: bright on pure black; midnight: blues and violets on navy;
 * graphite: greys and one muted amber; light: deep blues and teal; classic: warm browns on cream; mint: greens and
 * teals; rose: pinks and wines.
 */
export const THEME_ACCENTS: Record<string, string[]> = {
    dark: ['#4f46e5', '#7c3aed', '#0284c7', '#0d9488', '#64748b', '#ffffff'],
    oled: ['#ffffff', '#d4d4d8', '#22d3ee', '#3b82f6', '#a855f7', '#10b981'],
    midnight: ['#3b82f6', '#60a5fa', '#6366f1', '#8b5cf6', '#06b6d4', '#e2e8f0'],
    graphite: ['#a1a1aa', '#fafafa', '#d4d4d8', '#94a3b8', '#a8a29e', '#d97706'],
    light: ['#2563eb', '#1d4ed8', '#4f46e5', '#0369a1', '#0f766e', '#000000'],
    classic: ['#b45309', '#92400e', '#78350f', '#a16207', '#9a3412', '#292524'],
    mint: ['#0f766e', '#047857', '#15803d', '#0e7490', '#4d7c0f', '#111827'],
    rose: ['#be185d', '#9f1239', '#db2777', '#a21caf', '#e11d48', '#1f2937'],
};
