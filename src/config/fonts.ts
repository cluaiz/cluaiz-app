/**
 * Interface fonts: the one list both Settings > Theme (the picker) and ThemeProvider (loading and applying the
 * font) read, so a font cannot be offered without being loaded, or loaded without being offered.
 *
 * `google` is the Google Fonts family query; a font without it (System) needs no download. Only the chosen font is
 * downloaded at start; the picker downloads the rest when Settings > Theme opens, so each name can be drawn in
 * its own font.
 */
export interface FontOption {
    value: string;
    label: string;
    stack: string;
    google?: string;
}

const SANS = 'system-ui, -apple-system, sans-serif';
const SYSTEM_STACK = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export const FONTS: FontOption[] = [
    { value: 'system', label: 'System (Default)', stack: SYSTEM_STACK },
    { value: 'Inter', label: 'Inter (Clean Sans)', stack: `Inter, ${SANS}`, google: 'Inter:wght@300;400;500;600;700' },
    { value: 'Roboto', label: 'Roboto', stack: `Roboto, ${SANS}`, google: 'Roboto:wght@300;400;500;700' },
    { value: 'Montserrat', label: 'Montserrat', stack: `Montserrat, ${SANS}`, google: 'Montserrat:wght@300;400;500;600;700' },
    { value: 'Poppins', label: 'Poppins', stack: `Poppins, ${SANS}`, google: 'Poppins:wght@300;400;500;600;700' },
    { value: 'Open Sans', label: 'Open Sans', stack: `"Open Sans", ${SANS}`, google: 'Open+Sans:wght@300;400;500;600;700' },
    { value: 'Nunito', label: 'Nunito', stack: `Nunito, ${SANS}`, google: 'Nunito:wght@300;400;600;700' },
    { value: 'Lato', label: 'Lato', stack: `Lato, ${SANS}`, google: 'Lato:wght@300;400;700' },
    { value: 'Raleway', label: 'Raleway', stack: `Raleway, ${SANS}`, google: 'Raleway:wght@300;400;500;600;700' },
    { value: 'DM Sans', label: 'DM Sans', stack: `"DM Sans", ${SANS}`, google: 'DM+Sans:wght@300;400;500;600;700' },
    { value: 'Manrope', label: 'Manrope', stack: `Manrope, ${SANS}`, google: 'Manrope:wght@300;400;500;600;700' },
    { value: 'Outfit', label: 'Outfit', stack: `Outfit, ${SANS}`, google: 'Outfit:wght@300;400;500;600;700' },
    { value: 'Work Sans', label: 'Work Sans', stack: `"Work Sans", ${SANS}`, google: 'Work+Sans:wght@300;400;500;600;700' },
    { value: 'IBM Plex Sans', label: 'IBM Plex Sans', stack: `"IBM Plex Sans", ${SANS}`, google: 'IBM+Plex+Sans:wght@300;400;500;600;700' },
    { value: 'Source Sans 3', label: 'Source Sans 3', stack: `"Source Sans 3", ${SANS}`, google: 'Source+Sans+3:wght@300;400;500;600;700' },
    { value: 'Space Grotesk', label: 'Space Grotesk', stack: `"Space Grotesk", ${SANS}`, google: 'Space+Grotesk:wght@300;400;500;600;700' },
    { value: 'JetBrains Mono', label: 'JetBrains Mono (Code)', stack: '"JetBrains Mono", monospace', google: 'JetBrains+Mono:wght@300;400;500;700' },
    { value: 'Fira Code', label: 'Fira Code (Code)', stack: '"Fira Code", monospace', google: 'Fira+Code:wght@300;400;500;700' },
    { value: 'Inconsolata', label: 'Inconsolata (Code)', stack: 'Inconsolata, monospace', google: 'Inconsolata:wght@300;400;500;700' },
    { value: 'IBM Plex Mono', label: 'IBM Plex Mono (Code)', stack: '"IBM Plex Mono", monospace', google: 'IBM+Plex+Mono:wght@300;400;500;700' },
    { value: 'Playfair Display', label: 'Playfair Display (Serif)', stack: '"Playfair Display", serif', google: 'Playfair+Display:wght@400;500;600;700' },
    { value: 'Merriweather', label: 'Merriweather (Serif)', stack: 'Merriweather, serif', google: 'Merriweather:wght@300;400;700' },
    { value: 'Lora', label: 'Lora (Serif)', stack: 'Lora, serif', google: 'Lora:wght@400;500;600;700' },
    { value: 'Oswald', label: 'Oswald (Display)', stack: `Oswald, ${SANS}`, google: 'Oswald:wght@300;400;500;600;700' },
    { value: 'Silkscreen', label: 'Silkscreen (Pixel)', stack: 'Silkscreen, monospace', google: 'Silkscreen' },
];

/** CSS font stack for a saved choice; an unknown saved name still works if the machine has that font */
export function fontStack(value: string): string {
    return FONTS.find(font => font.value === value)?.stack ?? (value ? `"${value}", ${SANS}` : SYSTEM_STACK);
}

/** Adds the Google Fonts stylesheet for these fonts once (a <link> per font, reused on later calls) */
export function loadFonts(values: string[]): void {
    if (typeof document === 'undefined') return;
    for (const font of FONTS) {
        if (!font.google || !values.includes(font.value)) continue;
        const id = `font-${font.value.replace(/\s+/g, '-')}`;
        if (document.getElementById(id)) continue;
        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = `https://fonts.googleapis.com/css2?family=${font.google}&display=swap`;
        document.head.appendChild(link);
    }
}

export const loadAllFonts = () => loadFonts(FONTS.map(font => font.value));
