import type { ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { Skeleton } from '@cluaiz/ui/feedback';
import type { Report } from '../../data/leadRecords.ts';
import { changeText } from './reportText.ts';

export type NumberId = keyof NonNullable<Report['numbers']>;

/** The four numbers in one row. A number with a list behind it opens that list. */
export function Numbers({ numbers, labels, open, compare = false }: { numbers: NonNullable<Report['numbers']>; labels: Record<NumberId, string>; open: Partial<Record<NumberId, () => void>>; compare?: boolean }) {
    return <div className="grid grid-cols-2 gap-lg md:grid-cols-4">{(Object.keys(labels) as NumberId[]).filter(id => numbers[id]).map(id => {
        const change = compare ? changeText(numbers[id]) : null;
        const text = <><span className="block text-sm text-[var(--text-secondary)]">{labels[id]}</span><span className="block text-3xl font-semibold tabular-nums text-[var(--text-primary)]">{numbers[id].value.toLocaleString()}</span>
            {change && <Badge size="sm" tone={change.tone} title="Against as many days before">{change.text}</Badge>}</>;
        return open[id] ? <Button key={id} variant="bare" type="button" onClick={open[id]} className="state-layer cursor-pointer rounded-md text-left">{text}</Button> : <div key={id}>{text}</div>;
    })}</div>;
}

export function ReportSection({ title, wide, children }: { title: string; wide?: boolean; children: ReactNode }) {
    return <section className={`min-w-0 ${wide ? 'md:col-span-2' : ''}`}><h2 className="m-0 mb-md text-lg font-semibold text-[var(--text-primary)]">{title}</h2>{children}</section>;
}

export function NumbersWaiting({ blocks = 0 }: { blocks?: number }) {
    return <div role="status" aria-label="Loading numbers" className="flex flex-col gap-xl">
        <div className="grid grid-cols-2 gap-lg md:grid-cols-4">{[0, 1, 2, 3].map(at => <Skeleton key={at} className="h-16" />)}</div>
        {blocks > 0 && <div className="grid gap-xl md:grid-cols-2">{Array.from({ length: blocks }, (_, at) => <Skeleton key={at} className="h-48" />)}</div>}</div>;
}
