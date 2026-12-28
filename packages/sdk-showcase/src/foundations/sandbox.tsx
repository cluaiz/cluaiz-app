import React from 'react';
import { LIGHT_THEMES, SHADOW_VALUES, THEMES, THEME_ACCENTS, deriveThemeVars, themePalette } from '@cluaiz/ui/theme';

/** Light themes come from the SDK (the App's theme store uses the same list). */
export const isDarkTheme = (theme: string) => !(LIGHT_THEMES as readonly string[]).includes(theme);

/**
 * The foundation scale, as it will be. Every step is a name with one fixed rem value; a developer writes only the
 * name (var(--text-sm), var(--space-md)), never a number. There is no ratio or multiplier to change: a bigger or
 * smaller UI is a user setting, not something a screen decides. The showcase sets these on the sandbox element
 * only; the App keeps its current tokens until the owner signs the foundation off. `uses` counts the class each
 * step replaces in src/ and packages/{ui,sdk}/src .tsx files on 2026-12-12.
 */
export const TYPE_STEPS: { name: string; size: string; use: string; replaces: string; uses: number }[] = [
    { name: '--text-xl', size: '1.125rem', use: 'page and dialog titles', replaces: 'text-lg', uses: 31 },
    { name: '--text-lg', size: '1rem', use: 'card and section titles', replaces: 'text-base', uses: 34 },
    { name: '--text-base', size: '0.875rem', use: 'reading text, chat, inputs', replaces: 'text-sm', uses: 368 },
    { name: '--text-sm', size: '0.75rem', use: 'lists, menus, settings rows, buttons', replaces: 'text-xs', uses: 829 },
    { name: '--text-xs', size: '0.6875rem', use: 'meta text, times, field help', replaces: 'text-px-11', uses: 303 },
    { name: '--text-2xs', size: '0.625rem', use: 'badges, counters, keyboard hints', replaces: 'text-px-10', uses: 259 },
];

/** Spacing steps. `uses` counts the matching gap-N / p-N / m-N classes. */
export const SPACE_STEPS: { name: string; size: string; use: string; uses: number }[] = [
    { name: '--space-xs', size: '0.25rem', use: 'inside small things: badge padding, icon to dot', uses: 731 },
    { name: '--space-sm', size: '0.5rem', use: 'icon to label, label to its field, buttons in a row', uses: 1057 },
    { name: '--space-md', size: '0.75rem', use: 'list rows and menu items, between form fields', uses: 733 },
    { name: '--space-lg', size: '1rem', use: 'inside cards and panels, between cards', uses: 519 },
    { name: '--space-xl', size: '1.5rem', use: 'inside dialogs, between page sections', uses: 231 },
    { name: '--space-2xl', size: '2rem', use: 'page edges, large empty states', uses: 72 },
];

/** Corner steps ("round" = fully round). */
export const RADIUS_STEPS: { name: string; size: string; use: string; uses: number }[] = [
    { name: '--radius-sm', size: '0.25rem', use: 'Badge, Tag, Tooltip, chips', uses: 59 },
    { name: '--radius-md', size: '0.5rem', use: 'Button, Input, Select, tab and segment items', uses: 134 },
    { name: '--radius-lg', size: '0.75rem', use: 'Card, panels, sidebar rows, code blocks', uses: 565 },
    { name: '--radius-xl', size: '1rem', use: 'Dialog, Drawer, menus, popovers, toasts', uses: 166 },
    { name: '--radius-full', size: 'round', use: 'switches, pill counters, avatars, dots', uses: 150 },
];

/** Shadows: SHADOW_VALUES in @cluaiz/ui/theme (shadows.ts), the values ThemeProvider sets in the App. */
export { SHADOW_VALUES };

/** The scale variables for one element. */
export function scaleVars(dark = true): Record<string, string> {
    const vars: Record<string, string> = {};
    for (const step of TYPE_STEPS) vars[step.name] = step.size;
    for (const step of SPACE_STEPS) vars[step.name] = step.size;
    for (const step of RADIUS_STEPS) vars[step.name] = step.size === 'round' ? '9999px' : step.size;
    Object.assign(vars, SHADOW_VALUES[dark ? 'dark' : 'light']);
    vars['--motion-fast'] = '150ms';
    vars['--motion-normal'] = '200ms';
    vars['--motion-slow'] = '300ms';
    return vars;
}

/** The Settings > Theme values a foundation preview can change. Missing values use the App defaults. */
export interface SandboxSettings {
    theme?: string;
    accent?: string;
    /** Left out: the background that belongs to the accent (themePalette). */
    background?: string;
    borders?: number;
    glow?: number;
    font?: string;
}

/** App defaults (src/store/ui/useThemeStore.ts): Dark theme, its first accent, glow 15, borders 50. */
export const SANDBOX_DEFAULTS = { theme: 'dark', accent: THEME_ACCENTS.dark[0], borders: 50, glow: 15 };

/** The CSS variables ThemeProvider would set for these settings, plus the scale, for one element only. */
export function sandboxStyle(settings: SandboxSettings = {}): React.CSSProperties {
    const theme = settings.theme && THEMES[settings.theme] ? settings.theme : SANDBOX_DEFAULTS.theme;
    const accent = settings.accent || THEME_ACCENTS[theme]?.[0] || SANDBOX_DEFAULTS.accent;
    const palette = themePalette(theme, accent, settings.background);
    const { vars } = deriveThemeVars(palette, {
        dark: palette.dark,
        accent,
        backgroundTint: palette.tint,
        bgGlowOpacity: settings.glow ?? SANDBOX_DEFAULTS.glow,
        borderStrength: settings.borders ?? SANDBOX_DEFAULTS.borders,
        fontSize: 14,
        textScale: 1,
        fontFamily: settings.font || THEMES[theme].properties['--font-family'],
        compactMode: false,
    });
    // deriveThemeVars gives its own corners; the scale's named corners replace them.
    for (const name of Object.keys(vars)) if (name.startsWith('--radius-')) delete vars[name];
    return { ...vars, ...scaleVars(palette.dark) } as React.CSSProperties;
}

/**
 * A piece of App drawn with the given settings: the theme and scale variables are set on this element, so every
 * var(--...) inside it follows them while the rest of the page keeps the App's own theme.
 */
export function Sandbox({ settings, className = '', style, children }: {
    settings?: SandboxSettings; className?: string; style?: React.CSSProperties; children: React.ReactNode;
}) {
    return (
        <div className={`theme-sandbox w-full rounded-[var(--radius-xl)] border border-[var(--border-color)] bg-[var(--bg-primary)] p-[var(--space-xl)] text-[length:var(--text-base)] text-[var(--text-primary)] [font-family:var(--font-family)] ${className}`}
            style={{ ...sandboxStyle(settings), ...style }}>
            {children}
        </div>
    );
}

/** A small caption under a demo: the variable name in monospace and a short note. */
export function Caption({ name, note }: { name: string; note?: React.ReactNode }) {
    return (
        <span className="flex flex-col gap-[var(--space-xs)]">
            <code className="font-mono text-[length:var(--text-xs)] text-[var(--text-primary)]">{name}</code>
            {note && <span className="text-[length:var(--text-xs)] text-[var(--text-muted)]">{note}</span>}
        </span>
    );
}

/**
 * One rule shown, not written: the same thing done right and done wrong, side by side, both live. The only
 * text is one line under each. "Do" gets an accent top line; "Avoid" a dashed muted one.
 */
export function Pair({ settings, good, bad, goodNote, badNote }: {
    settings?: SandboxSettings; good: React.ReactNode; bad: React.ReactNode; goodNote: string; badNote: string;
}) {
    const side = (label: string, body: React.ReactNode, note: string, ok: boolean) => (
        <div className={`flex min-w-0 flex-col gap-[var(--space-md)] border-t-2 pt-[var(--space-md)] ${ok ? 'border-emerald-500' : 'border-dashed border-red-500'}`}>
            <span className={`text-[length:var(--text-sm)] font-semibold ${ok ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}>{label}</span>
            <div className="flex min-h-28 items-center justify-center">{body}</div>
            <span className="text-[length:var(--text-sm)] text-[var(--text-secondary)]">{note}</span>
        </div>
    );
    return (
        <Sandbox settings={settings} className="grid gap-[var(--space-xl)] sm:grid-cols-2">
            {side('Do', good, goodNote, true)}
            {side('Avoid', bad, badNote, false)}
        </Sandbox>
    );
}

/** The rules of a page as Pairs, in place of a written list. */
export function Feel({ children }: { children: React.ReactNode }) {
    return (
        <section className="sc-stack">
            <h2 className="sc-h2">Feel the rules</h2>
            <p className="sc-muted">Each rule is the same thing done right and done wrong, both live. Point at them and click them.</p>
            <div className="flex flex-col gap-[var(--sc-s4)]">{children}</div>
        </section>
    );
}
