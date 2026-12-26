import React from 'react';

export interface AreaStripItem {
    id: string;
    label: React.ReactNode;
    /** What the depth of the colour shows, for example the seconds in sight. */
    value: number;
    /** The value in words, for example "18 seconds". */
    text: string;
    /** More about the area in one line, for example "seen by 82%, 40 clicks". */
    detail?: React.ReactNode;
}

export interface AreaStripProps extends Omit<React.HTMLAttributes<HTMLOListElement>, 'children'> {
    'aria-label': string;
    /** In the order of the page, from top to bottom. */
    items: readonly AreaStripItem[];
    /** The value with the full colour. Default: the largest value. */
    max?: number;
}

/** A page as a strip from top to bottom: the stronger the colour of an area, the more attention it had. The words always say it too. */
export function AreaStrip({ items, max, className = '', ...props }: AreaStripProps) {
    const full = max ?? Math.max(0, ...items.map(item => item.value));
    return (
        <ol {...props} className={`m-0 flex list-none flex-col p-0 text-sm ${className}`}>
            {items.map(({ id, label, value, text, detail }) => {
                const part = full > 0 ? Math.min(1, Math.max(0, value / full)) : 0;
                return (
                    <li key={id} className="flex items-stretch gap-[var(--space-3)] border-t border-[var(--border-color)] first:border-t-0">
                        <span aria-hidden="true" className="w-[var(--space-8)] shrink-0 bg-[var(--bg-tertiary)] @lg:w-24"><span className="block h-full bg-[var(--accent-color)]" style={{ opacity: part }} /></span>
                        <span className="flex min-h-[var(--control-h-lg)] min-w-0 flex-1 flex-col justify-center py-[var(--space-2)]">
                            <span className="text-[var(--text-primary)] [overflow-wrap:anywhere]">{label}</span>
                            {detail && <span className="text-xs text-[var(--text-secondary)]">{detail}</span>}
                        </span>
                        <span className="shrink-0 self-center text-right tabular-nums text-[var(--text-primary)]">{text}</span>
                    </li>
                );
            })}
        </ol>
    );
}
