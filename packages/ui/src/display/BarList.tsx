import React from 'react';
import { Button } from '../button/Button';

export interface BarListItem {
    id: string;
    label: React.ReactNode;
    value: number;
    /** What stands at the end of the row, for example "5,694, 16%". Default: the number as the reader's language writes it. */
    text?: React.ReactNode;
    /** Opens what the row counts, for example the page or the list behind the number. */
    onOpen?: () => void;
}

export interface BarListProps extends Omit<React.HTMLAttributes<HTMLUListElement>, 'children'> {
    /** In the order they are shown. */
    items: readonly BarListItem[];
    /** The value of a full bar. Default: the largest value. */
    max?: number;
}

/** Amounts side by side as lying bars: the steps of a visitor, the pages leads come from. The number always stands beside its bar. */
export function BarList({ items, max, className = '', ...props }: BarListProps) {
    const full = max ?? Math.max(0, ...items.map(item => item.value));
    return (
        <ul {...props} className={`m-0 flex list-none flex-col gap-[var(--space-3)] p-0 text-sm ${className}`}>
            {items.map(({ id, label, value, text, onOpen }) => {
                const row = <>
                    <span className="mb-[var(--space-1)] flex justify-between gap-[var(--space-3)]">
                        <span className="min-w-0 text-[var(--text-primary)] [overflow-wrap:anywhere]">{label}</span>
                        <span className="shrink-0 tabular-nums text-[var(--text-secondary)]">{text ?? value.toLocaleString()}</span>
                    </span>
                    <span aria-hidden="true" className="block h-[var(--space-2)] overflow-hidden rounded-full bg-[var(--bg-tertiary)]">
                        {/* A small amount still shows a bar; nothing at all shows none */}
                        {value > 0 && full > 0 && <span className="block h-full min-w-[var(--space-1)] rounded-full bg-[var(--accent-color)]" style={{ width: `${Math.min(100, (value / full) * 100)}%` }} />}
                    </span>
                </>;
                return <li key={id}>{onOpen ? <Button variant="bare" type="button" onClick={onOpen} data-no-press className="state-layer -m-[var(--space-1)] block w-[calc(100%+2*var(--space-1))] cursor-pointer rounded-md p-[var(--space-1)] text-left">{row}</Button> : row}</li>;
            })}
        </ul>
    );
}
