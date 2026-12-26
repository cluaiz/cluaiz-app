import { useRef } from 'react';
import { Skeleton } from '@cluaiz/ui/feedback';
import { PageBar } from '@cluaiz/ui/layout';
import { DataTable } from '@cluaiz/ui/table';
import type { Lead } from '../../data/leadRecords.ts';
import { TWO_PANES } from '../../shared/room.ts';
import { useWidth } from '../inbox/useInbox.ts';
import { narrowColumns, tableColumns } from './leadCells';

const NO_ROW = () => undefined, keyOf = (lead: Lead) => lead.id;
const Shape = ({ className }: { className: string }) => <Skeleton className={`h-[var(--control-h-sm)] ${className}`} />;

/** The Leads page while the forms are read: the shape of its tools and rows, so that nothing jumps when they come */
export function LeadsWaiting() {
    const box = useRef<HTMLDivElement>(null), width = useWidth(box), narrow = width > 0 && width < TWO_PANES;
    return <>
        <PageBar title="Leads" />
        <div ref={box} role="status" aria-label="Loading leads" className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="flex min-h-12 shrink-0 items-center gap-sm border-b border-[var(--border-color)] px-md py-sm"><Shape className="w-32" /><Shape className="min-w-0 max-w-sm flex-1" />
                {!narrow && <div className="ml-auto flex gap-sm"><Shape className="w-28" /><Shape className="w-24" /><Shape className="w-8" /><Shape className="w-36" /><Shape className="w-8" /></div>}</div>
            <div className="flex shrink-0 items-center gap-sm border-b border-[var(--border-color)] px-md py-xs">{['w-10', 'w-20', 'w-24', 'w-14'].map(one => <Shape key={one} className={one} />)}</div>
            <DataTable<Lead> aria-label="Leads" layout={narrow ? 'list' : 'table'} columns={narrow ? narrowColumns(null, []) : tableColumns(null, [], null, 0)} rowCount={0} getRow={NO_ROW} rowKey={keyOf} loading />
        </div>
    </>;
}
