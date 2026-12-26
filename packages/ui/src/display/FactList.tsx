import React from 'react';

export interface Fact {
    /** Only needed when two facts have the same label. */
    id?: string;
    label: string;
    /** null, undefined and '' are shown as `emptyText`. */
    value: React.ReactNode;
    /** Said on hover of the label, for example the wording the question had before. */
    title?: string;
}

export interface FactListProps extends Omit<React.HTMLAttributes<HTMLDListElement>, 'children'> {
    items: readonly Fact[];
    /** What stands for a value that is not there. Default: "Not given". */
    emptyText?: string;
}

const isEmpty = (value: React.ReactNode) => value === null || value === undefined || value === '';

/** Label and value, one pair in a row: the facts of a person, a lead or a file. Long values wrap, so nothing is cut. */
export function FactList({ items, emptyText = 'Not given', className = '', ...props }: FactListProps) {
    return (
        <dl {...props} className={`m-0 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-[var(--space-3)] gap-y-[var(--space-2)] text-sm ${className}`}>
            {items.map(({ id, label, value, title }) => (
                <React.Fragment key={id ?? label}>
                    <dt title={title} className="min-w-0 text-[var(--text-secondary)] [overflow-wrap:anywhere]">{label}</dt>
                    <dd className={`m-0 min-w-0 [overflow-wrap:anywhere] ${isEmpty(value) ? 'text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'}`}>{isEmpty(value) ? emptyText : value}</dd>
                </React.Fragment>
            ))}
        </dl>
    );
}
