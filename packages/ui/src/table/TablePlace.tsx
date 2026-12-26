import type { ReactNode } from 'react';
import { IconButton } from '../button/IconButton';
import { ArrowDownToLine, ArrowUpToLine } from 'lucide-react';

export interface TablePlaceProps {
    /** The first and the last row on the screen, counted from 0. Null while no row is there. */
    seen: { first: number; last: number } | null;
    /** All rows that match; null when the server does not say. */
    total: number | null;
    /** Where that is in words, for example the day of the first row on the screen. */
    note?: ReactNode;
    onFirst?: () => void;
    firstLabel?: string;
    onLast?: () => void;
    lastLabel?: string;
    /** More ways to go somewhere, before the two buttons. */
    children?: ReactNode;
}

const say = (value: number) => value.toLocaleString();

/** The line under a long table: which rows are on the screen, out of how many, and the way to both ends. */
export function TablePlace({ seen, total, note, onFirst, firstLabel = 'Go to the first row', onLast, lastLabel = 'Go to the last row', children }: TablePlaceProps) {
    if (!seen) return null;
    return <div className="flex min-h-[var(--control-h-md)] shrink-0 items-center gap-sm border-t border-[var(--border-color)] px-md text-sm text-[var(--text-secondary)]">
        <span className="min-w-0 truncate tabular-nums"><span className="text-[var(--text-primary)]">{say(seen.first + 1)}-{say(seen.last + 1)}</span>{total !== null && ` of ${say(total)}`}{note && <span className="max-sm:hidden">, {note}</span>}</span>
        <div className="ml-auto flex shrink-0 items-center gap-xs">
            {children}
            {onFirst && <IconButton size="sm" aria-label={firstLabel} title={firstLabel} onClick={onFirst}><ArrowUpToLine size={16} aria-hidden="true" /></IconButton>}
            {onLast && <IconButton size="sm" aria-label={lastLabel} title={lastLabel} onClick={onLast}><ArrowDownToLine size={16} aria-hidden="true" /></IconButton>}
        </div>
    </div>;
}
