import { useEffect, useState } from 'react';
import { THEMES } from '../theme';

export interface EditorTheme {
    theme?: string;
    accentColor?: string;
    lightThemes: readonly string[];
}

/** Relative brightness of a #rrggbb colour, 0 (black) to 1 (white). */
function brightness(hex: string): number {
    const c = hex.replace('#', '');
    if (c.length < 6) return 0;
    const [r, g, b] = [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Theme keys whose --bg-primary is light; read from THEMES so no list is kept by hand. */
export const LIGHT_THEME_KEYS: readonly string[] = Object.entries(THEMES)
    .filter(([, t]) => brightness(t.properties['--bg-primary']) > 0.5)
    .map(([key]) => key);

/**
 * The theme the page shows: the theme class that ThemeProvider (App) or mount() (showcase) puts on
 * <html> or <body>, and the --accent-color the page has set. Monaco themes take hex values, not CSS
 * variables, so the editor reads them and follows every change through a MutationObserver.
 */
function readDomTheme(): EditorTheme {
    if (typeof document === 'undefined') return { lightThemes: LIGHT_THEME_KEYS };
    const nodes = [document.body, document.documentElement].filter(Boolean) as HTMLElement[];
    let theme: string | undefined;
    for (const node of nodes) {
        theme = Object.keys(THEMES).find(key => node.classList.contains(THEMES[key].class));
        if (theme) break;
    }
    const accent = getComputedStyle(document.body ?? document.documentElement).getPropertyValue('--accent-color').trim();
    return { theme, accentColor: /^#[0-9a-f]{6}$/i.test(accent) ? accent : undefined, lightThemes: LIGHT_THEME_KEYS };
}

export function useEditorTheme(): EditorTheme {
    const [value, setValue] = useState<EditorTheme>(readDomTheme);
    useEffect(() => {
        if (typeof MutationObserver === 'undefined') return;
        const update = () => setValue(prev => {
            const next = readDomTheme();
            return prev.theme === next.theme && prev.accentColor === next.accentColor ? prev : next;
        });
        const observer = new MutationObserver(update);
        const options = { attributes: true, attributeFilter: ['class', 'style'] };
        observer.observe(document.documentElement, options);
        if (document.body) observer.observe(document.body, options);
        update();
        return () => observer.disconnect();
    }, []);
    return value;
}
