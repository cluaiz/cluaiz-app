import { createElement as h, useState } from 'react';
import { DataTable, NO_SELECTION, TableSelectionBar, type DataColumn, type TableSelection } from '@cluaiz/ui/table';
import type { ComponentDoc } from '../types';

interface Row { id: string; file: string; size: number }
const COUNT = 100_000;
const COLUMNS: DataColumn<Row>[] = [
    { id: 'file', label: 'File', width: 200, render: row => row.file },
    { id: 'size', label: 'Size', width: 120, align: 'end', render: row => `${row.size} KB` },
];
const getRow = (index: number): Row => ({ id: String(index), file: `report-${index + 1}.pdf`, size: (index * 37) % 900 + 1 });

function Live() {
    const [selection, setSelection] = useState<TableSelection>(NO_SELECTION);
    const [open, setOpen] = useState<string | null>(null);
    return h('div', { className: 'flex h-80 w-full flex-col overflow-hidden rounded-lg border border-[var(--border-color)]' },
        h('div', { className: 'relative flex h-12 shrink-0 items-center px-md text-sm text-[var(--text-secondary)]' }, `${COUNT.toLocaleString()} files`,
            h(TableSelectionBar, { className: 'absolute inset-0', selection, onSelectionChange: setSelection, total: COUNT, loaded: 100 })),
        h(DataTable<Row>, { 'aria-label': 'Files', columns: COLUMNS, rowCount: COUNT, getRow, rowKey: row => row.id, selection, onSelectionChange: setSelection, activeKey: open, onRowOpen: row => setOpen(row.id) }));
}

const doc: ComponentDoc = {
    id: 'data-table',
    title: 'DataTable',
    group: 'Display',
    description: 'A table for lists of any length: only the rows on the screen are in the page. Columns are data, rows are read by their place, and a row that is not loaded is grey. Arrow keys move, Enter opens, Space selects.',
    importLine: "import { DataTable, TableSelectionBar } from '@cluaiz/ui/table';",
    props: [
        { name: 'aria-label', type: 'string', description: 'Required. Name of the table.' },
        { name: 'columns', type: 'DataColumn<Row>[]', description: 'Required. id, label, width, render, and optional minWidth, maxWidth, align, sortable, resizable, title. Keep the array stable.' },
        { name: 'rowCount / getRow / rowKey', type: 'number / (index) => Row | undefined / (row) => string', description: 'Required. The rows. undefined means not loaded yet.' },
        { name: 'total', type: 'number | null', default: 'rowCount', description: 'All rows on the server, for screen readers. null: not known.' },
        { name: 'onNeedRows', type: '(start, end) => void', description: 'The drawn rows changed: load what is missing.' },
        { name: 'sort / onSortChange', type: 'TableSort | null / (sort) => void', description: 'The sort. The host sorts the rows.' },
        { name: 'widths / onWidthsChange', type: 'Record<string, number>', description: 'Widths the user chose, when the host keeps them.' },
        { name: 'hiddenColumns', type: 'string[]', description: 'Ids of columns that are not shown.' },
        { name: 'selection / onSelectionChange', type: 'TableSelection', description: 'Exact keys, or everything that matches except some keys.' },
        { name: 'activeKey / onRowOpen', type: 'string | null / (row, index) => void', description: 'The row whose details are open; a click or Enter on a row.' },
        { name: 'listKey', type: 'string', description: 'A new value scrolls to the first row. Pass the search, filters and sort.' },
        { name: 'size', type: "'sm' | 'md'", default: "'md'", description: 'Row height.' },
        { name: 'layout', type: "'table' | 'list'", default: "'table'", description: 'list: rows with room for two lines and no header, for a narrow screen.' },
        { name: 'loading / error / empty', type: 'boolean / ReactNode / ReactNode', description: 'Shown while there is no row.' },
    ],
    examples: [{
        title: '100,000 rows with a selection',
        code: [
            '<TableSelectionBar selection={selection} onSelectionChange={setSelection} total={total} loaded={loaded} />',
            '<DataTable aria-label="Files" columns={columns} rowCount={total} getRow={i => rows[i]} rowKey={row => row.id}',
            '    onNeedRows={load} selection={selection} onSelectionChange={setSelection} onRowOpen={open} />',
        ].join('\n'),
        render: () => h(Live),
    }],
};

export default doc;
