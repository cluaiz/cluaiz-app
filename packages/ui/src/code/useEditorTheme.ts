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

/** The family with the opposite background, for a page whose own background is not the one of its family. */
const OPPOSITE: Record<string, string> = Object.fromEntries(
    [['dark', 'light'], ['jade', 'jade-light'], ['ocean', 'ocean-light'], ['aubergine', 'aubergine-light']].flatMap(([dark, light]) => [[dark, light], [light, dark]]),
);

/**
 * The theme the page shows: the theme class that ThemeProvider (App) or mount() (showcase) puts on
 * <html> or <body>, and the --accent-color the page has set. Monaco themes take hex values, not CSS
 * variables, so the editor reads them and follows every change through a MutationObserver. A light background chosen
 * in a dark family (its text is dark) gives the light editor of that family, and the reverse.
 */
function readDomTheme(): EditorTheme {
    if (typeof document === 'undefined') return { lightThemes: LIGHT_THEME_KEYS };
    const nodes = [document.body, document.documentElement].filter(Boolean) as HTMLElement[];
    let theme: string | undefined;
    for (const node of nodes) {
        theme = Object.keys(THEMES).find(key => node.classList.contains(THEMES[key].class));
        if (theme) break;
    }
    const style = getComputedStyle(document.body ?? document.documentElement);
    const accent = style.getPropertyValue('--accent-color').trim(), text = style.getPropertyValue('--text-primary').trim();
    if (theme && OPPOSITE[theme] && /^#[0-9a-f]{6}$/i.test(text) && (brightness(text) < 0.5) !== LIGHT_THEME_KEYS.includes(theme)) theme = OPPOSITE[theme];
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
