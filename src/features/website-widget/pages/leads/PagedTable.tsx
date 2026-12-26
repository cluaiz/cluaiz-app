import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Search, WifiOff } from '@cluaiz/ui/icon';
import { DataTable, TablePlace, type DataTableProps } from '@cluaiz/ui/table';
import type { ListState } from '../../data/listState.ts';
import type { ListQuery } from '../../data/page.ts';
import type { PagedList } from '../../data/pagedList.ts';
import type { Versioned } from '../../data/rowChanges.ts';
import { problemText } from '../../shared/problemText.ts';

interface PagedTableProps<Row extends Versioned & { id: string }> extends Pick<DataTableProps<Row>, 'aria-label' | 'columns' | 'hiddenColumns' | 'sort' | 'onSortChange' | 'widths' | 'onWidthsChange' | 'selection' | 'onSelectionChange' | 'selectLabel' | 'activeKey' | 'listKey'> {
    list: PagedList<Row, ListQuery & any> | null;
    state: ListState | null;
    narrow: boolean;
    onOpen: (row: Row) => void;
    empty: ReactNode;
    /** Takes away search, filters and sort, for a server that cannot do one of them */
    onReset: () => void;
    /** Where the first row on the screen stands, in words */
    placeNote?: (row: Row) => string | null;
    /** Goes to the last rows, by turning the order round. `atEnd`: that was done, so the first button turns it back. */
    onTurn?: () => void;
    atEnd?: boolean;
    /** More ways to go somewhere, in the line under the table */
    ways?: ReactNode;
}

const keyOf = (row: { id: string }) => row.id;

/** The SDK's table on a paged list: rows are read when they come near, and every state of the list has its own words */
export function PagedTable<Row extends Versioned & { id: string }>({ list, state, narrow, onOpen, empty, onReset, placeNote, onTurn, atEnd = false, ways, listKey, ...table }: PagedTableProps<Row>) {
    const [seen, setSeen] = useState<{ first: number; last: number } | null>(null), [toTop, setToTop] = useState(0), count = state?.count ?? 0;
    const [onSeen] = useState(() => (first: number, last: number) => setSeen(old => (old?.first === first && old.last === last ? old : { first, last })));
    useEffect(() => { if (!count) setSeen(null); }, [count]);
    const top = seen && list?.row(seen.first), note = top ? placeNote?.(top) : null;
    const broken = state?.phase === 'error' ? <EmptyState icon={<WifiOff />} title="The list could not be read" description={problemText(state.error)} action={<Button size="sm" onClick={() => list?.start()}>Try again</Button>} />
        : state?.phase === 'unsupported' ? <EmptyState icon={<Search />} title="This server cannot do that yet" description={problemText(state.error)} action={<Button size="sm" onClick={onReset}>Show all without it</Button>} /> : undefined;
    return <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <DataTable<Row> {...table} listKey={`${listKey} ${toTop}`} onSeen={onSeen} layout={narrow ? 'list' : 'table'} rowCount={count} getRow={index => list?.row(index)} rowKey={keyOf} total={state?.total ?? null}
            onNeedRows={list ? (start, end) => list.want(start, end - 1) : undefined} onRowOpen={onOpen} loading={!state || state.phase === 'loading' || (state.phase === 'ready' && !state.count && !state.ended)} error={broken} empty={empty} />
        {state?.pageError && <div role="alert" className="flex items-center justify-between gap-sm border-t border-[var(--border-color)] px-md py-sm text-sm text-[var(--text-primary)]">Some rows could not be read.<Button size="sm" variant="outline" onClick={() => list?.retry()}>Try again</Button></div>}
        <TablePlace seen={seen && count ? seen : null} total={state?.total ?? null} note={note} firstLabel={atEnd ? 'Go back to the first rows' : 'Go to the first row'} onFirst={() => (atEnd && onTurn ? onTurn() : setToTop(one => one + 1))}
            lastLabel="Go to the last rows. The order is turned round, so they stand on top." onLast={atEnd ? undefined : onTurn}>{ways}</TablePlace>
    </div>;
}
