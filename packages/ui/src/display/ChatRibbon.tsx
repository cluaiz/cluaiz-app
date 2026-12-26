
import { normaliseHex } from '../picker/ColorPicker';

export interface ChatRibbonProps {
    tags?: string[] | string;
}

/** WCAG relative luminance of a 6-digit hex colour, 0 to 1. */
function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map(at => {
        const part = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Black or white, whichever stands out more on a 6-digit hex colour. One of the two always has at least 4.5:1. */
export function contrastText(hex: string): '#000' | '#fff' {
    if (!/^#[0-9a-f]{6}$/i.test(hex)) return '#fff';
    const light = luminance(hex);
    return (light + 0.05) / 0.05 >= 1.05 / (light + 0.05) ? '#000' : '#fff';
}

const filled = (bg: string) => ({ bg, text: contrastText(bg) });

/** Ribbon colours by name (one list: the chat card ribbon and the Create Ribbon dialog both read it) */
export const TAG_COLORS: Record<string, { bg: string; text: string }> = {
    urgent:   filled('#ef4444'),
    warning:  filled('#f59e0b'),
    success:  filled('#10b981'),
    info:     filled('#3b82f6'),
    priority: filled('#8b5cf6'),
    pending:  filled('#06b6d4'),
    hot:      filled('#ec4899'),
    lead:     filled('#6366f1'),
    // Legacy
    red:      filled('#ef4444'),
    yellow:   filled('#f59e0b'),
    green:    filled('#10b981'),
    blue:     filled('#3b82f6'),
    purple:   filled('#8b5cf6'),
};

/** A tag that nobody gave a colour: quiet, in the colours of the theme. */
export const PLAIN_RIBBON = { bg: 'color-mix(in srgb, var(--text-primary) 14%, var(--bg-primary))', text: 'var(--text-primary)' };

/** Resolves a ribbon preset name (`urgent`, `success`, ...) or custom `#hex` colour to bg/text values. */
export function resolveRibbonColor(colorKey?: string): { bg: string; text: string } {
    const trimmed = colorKey?.trim().toLowerCase() ?? '';
    if (trimmed && TAG_COLORS[trimmed]) return TAG_COLORS[trimmed];
    const hex = trimmed ? normaliseHex(trimmed) : null;
    if (hex) return filled(hex);
    return TAG_COLORS.success;
}

/** Parses a `name:colour` ribbon tag cleanly, preserving any extra text before/after the first colon. */
export function parseRibbonTag(tag: string): { name: string; colorKey: string } {
    const sep = tag.indexOf(':');
    if (sep < 0) return { name: tag, colorKey: 'success' };
    return {
        name: tag.slice(0, sep),
        colorKey: tag.slice(sep + 1) || 'success',
    };
}

/** The colours of a tag wherever it is drawn: its own, or the quiet ones of the theme when nobody gave it a colour. */
export const ribbonColorOf = (tag: string): { bg: string; text: string } => (tag.includes(':') ? resolveRibbonColor(parseRibbonTag(tag).colorKey) : PLAIN_RIBBON);

/** The ribbon on a chat card's top-left corner: the first tag. `name:colour` is drawn in that colour, a plain `name` in the colours of the theme. */
export function ChatRibbon({ tags }: ChatRibbonProps) {
    const activeTag = Array.isArray(tags) ? tags[0] : tags;
    if (!activeTag) return null;

    const { name } = parseRibbonTag(activeTag), colors = ribbonColorOf(activeTag);

    return (
        <div className="absolute left-0 top-0 z-sticky pointer-events-none">
            <div
                style={{
                    backgroundColor: colors.bg,
                    color: colors.text,
                    clipPath: 'polygon(0 0, 100% 0, calc(100% - 5px) 50%, 100% 100%, 0 100%)',
                }}
                className="flex h-4 items-center pl-xs pr-2.5"
            >
                <span className="max-w-32 truncate text-2xs font-semibold leading-4">
                    {name}
                </span>
            </div>
        </div>
    );
}
