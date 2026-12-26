import React from 'react';

export interface TimeLineItem {
    id: string;
    /** What happened, as a sentence. */
    text: React.ReactNode;
    /** When, as the reader should see it. */
    time?: React.ReactNode;
    /** The same time for machines: milliseconds or an ISO string. */
    at?: number | string;
    /** A second line, for example a reason. */
    detail?: React.ReactNode;
    /** The end of the story (won, lost, failed) gets a coloured point. The text must say it too. */
    tone?: 'neutral' | 'success' | 'warning' | 'danger';
}

export interface TimeLineProps extends Omit<React.HTMLAttributes<HTMLOListElement>, 'children'> {
    /** In the order they are shown; the component does not sort. */
    items: readonly TimeLineItem[];
}

const POINT = { neutral: 'bg-[var(--text-muted)]', success: 'bg-[var(--status-success)]', warning: 'bg-[var(--status-warning)]', danger: 'bg-[var(--status-error)]' };

/** What happened one after the other, with a line through the points. */
export function TimeLine({ items, className = '', ...props }: TimeLineProps) {
    return (
        <ol {...props} className={`m-0 list-none p-0 text-sm ${className}`}>
            {items.map(({ id, text, time, at, detail, tone = 'neutral' }, index) => (
                <li key={id} className="relative pb-[var(--space-3)] pl-[var(--space-5)] last:pb-0">
                    {index < items.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[3px] top-[var(--space-2)] w-[var(--divider-line-w)] translate-y-[var(--space-1)] bg-[var(--border-color)]" />}
                    <span aria-hidden="true" className={`absolute left-0 top-[7px] h-[7px] w-[7px] rounded-full ${POINT[tone]}`} />
                    <div className="text-[var(--text-primary)] [overflow-wrap:anywhere]">{text}</div>
                    {detail && <div className="text-[var(--text-secondary)] [overflow-wrap:anywhere]">{detail}</div>}
                    {time && <time dateTime={at === undefined ? undefined : new Date(at).toISOString()} className="block text-xs text-[var(--text-secondary)]">{time}</time>}
                </li>
            ))}
        </ol>
    );
}
