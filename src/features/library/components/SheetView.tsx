import React, { useDeferredValue, useMemo, useState } from 'react';
import { Input } from '@cluaiz/ui/input';
import * as Icons from '@cluaiz/ui/icon';
import { DataTable, type TableSort } from '@cluaiz/ui/table';
import { useViewport } from '../../../core/viewport';
import { numberOf, sortedRows, textOf, type TableData } from '../tableText';

/** More columns than this are not drawn: each row on the screen has all of them */
const MOST_COLUMNS = 200;

/** One table of a file: a click on a column sorts up, then down, then as in the file. `beside` stands in the line of the search. */
export function SheetView({ table: { head, rows }, label, beside }: { table: TableData; label: string; beside?: React.ReactNode }) {
    const [query, setQuery] = useState(''), [sort, setSort] = useState<TableSort | null>(null);
    const asked = useDeferredValue(query).trim().toLocaleLowerCase(), searching = Boolean(asked), phone = useViewport() === 'phone';
    const order = useMemo(() => sort ? sortedRows(rows, Number(sort.column), sort.direction === 'desc') : rows.map((_, at) => at), [rows, sort]);
    const words = useMemo(() => searching ? rows.map(row => row.map(textOf).join('\n').toLocaleLowerCase()) : [], [rows, searching]);
    const shown = useMemo(() => asked ? order.filter(at => words[at].includes(asked)) : order, [order, words, asked]);
    const columns = useMemo(() => head.slice(0, MOST_COLUMNS).map((name, at) => {
        const some = rows.slice(0, 100).map(row => row[at]).filter(cell => textOf(cell).trim());
        const letters = some.reduce((most, cell) => Math.max(most, textOf(cell).length), name.length + 3), widest = phone ? 200 : 360;
        return {
            id: String(at), label: name, title: name, width: Math.min(widest, Math.max(80, letters * 8 + 28)), sortable: true, resizable: !phone,
            // The first column begins at the edge of the page, whatever it holds
            align: at && some.length && some.every(cell => typeof cell !== 'string' || numberOf(cell) !== undefined) ? 'end' as const : 'start' as const,
            render: (row: number) => { const text = textOf(rows[row][at]); return <span title={text}>{text}</span>; },
        };
    }), [head, rows, phone]);
    const count = `${shown.length === rows.length ? '' : `${shown.length.toLocaleString()} of `}${rows.length.toLocaleString()} ${rows.length === 1 ? 'row' : 'rows'}`;
    return <div className="flex min-h-0 flex-1 flex-col" data-sheet={label}>
        <div className="flex shrink-0 flex-wrap items-center gap-sm border-b border-[var(--border-color)] px-md py-sm">
            {beside}
            <Input type="search" aria-label="Search the table" placeholder="Search" leftIcon={<Icons.Search size={16} />} wrapperClassName="min-w-0 max-w-xs flex-1" value={query} onChange={event => setQuery(event.target.value)} />
            <span role="status" className="ml-auto text-xs tabular-nums text-[var(--text-muted)]">{count}{head.length > MOST_COLUMNS && ` · ${MOST_COLUMNS} of ${head.length.toLocaleString()} columns`}</span>
        </div>
        <DataTable aria-label={label} columns={columns} rowCount={shown.length} getRow={index => shown[index]} rowKey={String} sort={sort}
            onSortChange={next => setSort(sort?.column === next.column && sort.direction === 'desc' ? null : next)} listKey={`${asked}\n${sort?.column}\n${sort?.direction}`}
            empty={asked ? 'Nothing matches' : 'This table is empty'} />
    </div>;
}
