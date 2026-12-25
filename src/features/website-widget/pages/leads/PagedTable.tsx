import type { ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Search, WifiOff } from '@cluaiz/ui/icon';
import { DataTable, type DataTableProps } from '@cluaiz/ui/table';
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
}

const keyOf = (row: { id: string }) => row.id;

/** The SDK's table on a paged list: rows are read when they come near, and every state of the list has its own words */
export function PagedTable<Row extends Versioned & { id: string }>({ list, state, narrow, onOpen, empty, onReset, ...table }: PagedTableProps<Row>) {
    const broken = state?.phase === 'error' ? <EmptyState icon={<WifiOff />} title="The list could not be read" description={problemText(state.error)} action={<Button size="sm" onClick={() => list?.start()}>Try again</Button>} />
        : state?.phase === 'unsupported' ? <EmptyState icon={<Search />} title="This server cannot do that yet" description={problemText(state.error)} action={<Button size="sm" onClick={onReset}>Show all without it</Button>} /> : undefined;
    return <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <DataTable<Row> {...table} layout={narrow ? 'list' : 'table'} rowCount={state?.count ?? 0} getRow={index => list?.row(index)} rowKey={keyOf} total={state?.total ?? null}
            onNeedRows={list ? (start, end) => list.want(start, end - 1) : undefined} onRowOpen={onOpen} loading={!state || state.phase === 'loading' || (state.phase === 'ready' && !state.count && !state.ended)} error={broken} empty={empty} />
        {state?.pageError && <div role="alert" className="flex items-center justify-between gap-sm border-t border-[var(--border-color)] px-md py-sm text-sm text-[var(--text-primary)]">Some rows could not be read.<Button size="sm" variant="outline" onClick={() => list?.retry()}>Try again</Button></div>}
    </div>;
}
