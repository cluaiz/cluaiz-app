/**
 * The lighter colour of a text that is not spoken yet. It is worked out from the colour the text really has and what
 * is behind it, not with `currentColor` in the style: inside a highlight, Chromium mixes that with black, and once
 * more for each element around the text, which made it invisible on a dark theme.
 */
type Rgb = [number, number, number];

/** How much of its own colour a text keeps. More where the theme needs it; above `NORMAL` the step is not worth a mark. */
const LIGHT = 0.72, NORMAL = 0.95;
/** Least contrast of a dim text (WCAG AA for normal text). */
export const CONTRAST = 4.5;

/** The colour as the browser computes it, with its alpha; null for a notation that is not known here. */
export function parseColour(css: string): [...Rgb, number] | null {
    const parts = /^(rgba?|color)\((srgb )?([^)]+)\)$/.exec(css.trim());
    if (!parts || (parts[1] === 'color') !== Boolean(parts[2])) return null;
    const [r, g, b, a = 1] = parts[3].split(/[\s,/]+/).filter(Boolean).map(Number), scale = parts[2] ? 255 : 1;
    return [r, g, b, a].every(Number.isFinite) ? [r * scale, g * scale, b * scale, a] : null;
}
const over = (top: number[], share: number, under: Rgb) => under.map((value, at) => top[at] * share + value * (1 - share)) as Rgb;
const light = (colour: Rgb) => { const [r, g, b] = colour.map(value => (value /= 255) <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: Rgb, b: Rgb): number => { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** The dim colour of a text on its background; null when it could not be read well enough any more: then it stays normal. */
export function dimColour(text: Rgb, behind: Rgb): Rgb | null {
    for (let share = LIGHT; share < NORMAL; share += 0.04) {
        const dim = over(text, share, behind).map(Math.round) as Rgb;
        if (contrast(dim, behind) >= CONTRAST) return dim;
    }
    return null;
}

/** The dim colour for the text of an element as it is on the page now. */
export function dimOf(element: Element): Rgb | null {
    const layers: number[][] = [];
    let text: number[] | null = null, behind: Rgb | null = null;
    for (let at: Element | null = element; at && !behind; at = at.parentElement) {
        const style = getComputedStyle(at);
        text ??= parseColour(style.color);
        const back = parseColour(style.backgroundColor);
        if (!text || !back || Number(style.opacity) < 1) return null;
        if (back[3] >= 1) behind = back.slice(0, 3) as Rgb; else if (back[3] > 0) layers.push(back);
    }
    if (!text || !behind) return null;
    for (const layer of layers.reverse()) behind = over(layer, layer[3], behind);
    return dimColour(over(text, text[3], behind), behind);
}
