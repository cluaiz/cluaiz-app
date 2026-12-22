
import { normaliseHex } from '../picker/ColorPicker';

export interface ChatRibbonProps {
    tags?: string[] | string;
}

/** Ribbon colours by name (one list: the chat card ribbon and the Create Ribbon dialog both read it) */
export const TAG_COLORS: Record<string, { bg: string; text: string }> = {
    urgent:   { bg: '#ef4444', text: '#fff' },
    warning:  { bg: '#f59e0b', text: '#000' },
    success:  { bg: '#10b981', text: '#fff' },
    info:     { bg: '#3b82f6', text: '#fff' },
    priority: { bg: '#8b5cf6', text: '#fff' },
    pending:  { bg: '#06b6d4', text: '#fff' },
    hot:      { bg: '#ec4899', text: '#fff' },
    lead:     { bg: '#6366f1', text: '#fff' },
    // Legacy
    red:      { bg: '#ef4444', text: '#fff' },
    yellow:   { bg: '#f59e0b', text: '#000' },
    green:    { bg: '#10b981', text: '#fff' },
    blue:     { bg: '#3b82f6', text: '#fff' },
    purple:   { bg: '#8b5cf6', text: '#fff' },
};

/** Computes dark or light foreground text for any 6-digit hex background colour. */
export function contrastText(hex: string): '#000' | '#fff' {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return '#fff';
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.58 ? '#000' : '#fff';
}

/** Resolves a ribbon preset name (`urgent`, `success`, ...) or custom `#hex` colour to bg/text values. */
export function resolveRibbonColor(colorKey?: string): { bg: string; text: string } {
    const trimmed = colorKey?.trim().toLowerCase() ?? '';
    if (trimmed && TAG_COLORS[trimmed]) return TAG_COLORS[trimmed];
    const hex = trimmed ? normaliseHex(trimmed) : null;
    if (hex) return { bg: hex, text: contrastText(hex) };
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

/** The ribbon on a chat card's top-left corner: the first tag, `name:colour`, in that colour */
export function ChatRibbon({ tags }: ChatRibbonProps) {
    const activeTag = Array.isArray(tags) ? tags[0] : tags;
    if (!activeTag) return null;

    const { name, colorKey } = parseRibbonTag(activeTag);
    const colors = resolveRibbonColor(colorKey);

    return (
        <div className="absolute left-0 top-0 z-sticky pointer-events-none">
            <div
                style={{
                    backgroundColor: colors.bg,
                    color: colors.text,
                    clipPath: 'polygon(0 0, 100% 0, 88% 50%, 100% 100%, 0 100%)',
                    paddingRight: '8px',
                }}
                className="h-[12px] pl-xs flex items-center"
            >
                <span className="text-[9px] font-black uppercase tracking-[0.08em] whitespace-nowrap leading-none">
                    {name}
                </span>
            </div>
        </div>
    );
}
