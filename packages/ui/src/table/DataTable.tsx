import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { TableHeader } from './TableHeader';
import { TableRow } from './TableRow';
import { isSelected, type TableSelection } from './selection';
import { clampWidth, columnVars, columnWidth, nextSort, type DataColumn, type TableSort } from './tableModel';
import { useTableKeys } from './useTableKeys';
import { useTableSelection } from './useTableSelection';
import { useTableSize } from './useTableSize';
import { useVirtualRows } from './virtualRows';

export interface DataTableProps<Row> {
    'aria-label': string;
    columns: readonly DataColumn<Row>[];
    /** How many rows the list has now: the loaded ones, and the ones that are known to come. */
    rowCount: number;
    /** The row at a place, or undefined while it is not loaded (grey bars are drawn). Keep it stable until rows change. */
    getRow: (index: number) => Row | undefined;
    rowKey: (row: Row) => string;
    /** All rows on the server, for screen readers; null when it is not known. Default: `rowCount`. */
    total?: number | null;
    /** The drawn rows changed. Load what is missing in [start, end), and the next page when `end` is near `rowCount`. */
    onNeedRows?: (start: number, end: number) => void;
    /** The rows on the screen changed: the first and the last one that are seen. Keep the function stable. */
    onSeen?: (first: number, last: number) => void;
    hiddenColumns?: readonly string[];
    sort?: TableSort | null;
    onSortChange?: (sort: TableSort) => void;
    /** Widths the user chose, by column id. Without it the table keeps them itself. */
    widths?: Readonly<Record<string, number>>;
    onWidthsChange?: (widths: Record<string, number>) => void;
    /** With it every row gets a box. */
    selection?: TableSelection;
    onSelectionChange?: (selection: TableSelection) => void;
    /** Name of a row's box for screen readers. Default: "Select row 3". */
    selectLabel?: (row: Row) => string;
    /** Key of the row whose details are open. */
    activeKey?: string | null;
    /** A click on a row, or Enter. A click on a link, button or field inside a cell does not count. */
    onRowOpen?: (row: Row, index: number) => void;
    /** Row height: --control-h-md (default) or --control-h-sm. */
    size?: 'sm' | 'md';
    /** `list`: high rows with room for two lines and no header, for a narrow screen. Give it one or two columns. Default: `table`. */
    layout?: 'table' | 'list';
    /** A new value scrolls to the first row: pass what the list was asked with (search, filters, sort). */
    listKey?: string;
    /** The first rows are on their way: grey rows while `rowCount` is 0. */
    loading?: boolean;
    /** Shown in place of the rows while `rowCount` is 0. `error` wins over `loading`, which wins over `empty`. */
    error?: React.ReactNode;
    empty?: React.ReactNode;
    className?: string;
}

const CONTROL = 'a, button, input, select, textarea, [role="button"]';
const FIRST_ROWS = 40;

/** A table for lists of any length: only the rows on the screen are in the page. Sorting, searching and paging are the host's. */
export function DataTable<Row>(props: DataTableProps<Row>) {
    const { columns, rowCount, getRow, rowKey, onNeedRows, onSeen, hiddenColumns, sort, onSortChange, selection, onSelectionChange, activeKey, onRowOpen, listKey, loading = false, error, empty } = props;
    const id = useId();
    const root = useRef<HTMLDivElement>(null);
    const scroller = useRef<HTMLDivElement>(null);
    const header = useRef<HTMLDivElement>(null);
    const [ownWidths, setOwnWidths] = useState<Record<string, number>>({});
    const [said, setSaid] = useState('');
    const widths = props.widths ?? ownWidths;
    const shown = useMemo(() => hiddenColumns?.length ? columns.filter(column => !hiddenColumns.includes(column.id)) : columns, [columns, hiddenColumns]);
    const selectable = Boolean(selection);

    const waiting = rowCount === 0 && loading && !error;
    const count = waiting ? FIRST_ROWS : rowCount;
    const rowHeight = useTableSize(scroller, header, shown[0] ? columnWidth(shown[0], widths) : 0);
    const { start, end, before, after } = useVirtualRows(scroller, count, rowHeight, 12);

    useEffect(() => { if (rowCount > 0) onNeedRows?.(start, end); }, [onNeedRows, start, end, rowCount]);
    useEffect(() => { if (scroller.current) scroller.current.scrollTop = 0; }, [listKey]);

    useEffect(() => {
        const box = scroller.current;
        if (!box || !onSeen || rowCount === 0) return;
        const tell = () => {
            const first = Math.min(rowCount - 1, Math.floor((box.scrollTop + rowHeight / 2) / rowHeight));
            // The header lies over the rows
            onSeen(first, Math.max(first, Math.min(rowCount, Math.floor((box.scrollTop + box.clientHeight - (header.current?.parentElement?.offsetHeight ?? 0) + rowHeight / 2) / rowHeight)) - 1));
        };
        tell();
        const size = new ResizeObserver(tell);
        size.observe(box);
        box.addEventListener('scroll', tell, { passive: true });
        return () => { size.disconnect(); box.removeEventListener('scroll', tell); };
    }, [onSeen, rowCount, rowHeight]);

    const { boxState, toggleLoaded, toggleRow, selectLoaded } = useTableSelection({ rowCount, getRow, rowKey, selection, onSelectionChange });
    const sortBy = (column: DataColumn<Row>) => { if (column.sortable) onSortChange?.(nextSort(sort, column.id)); };
    const open = (index: number) => { const row = getRow(index); if (row !== undefined) onRowOpen?.(row, index); };

    const drawnWidths = (): Record<string, number> => {
        const heads = scroller.current?.querySelectorAll<HTMLElement>('[role="columnheader"]');
        return { ...widths, ...Object.fromEntries(shown.map((column, at) => [column.id, heads?.[at + (selectable ? 1 : 0)]?.offsetWidth ?? column.width])) };
    };
    const resize = (column: DataColumn<Row>, wanted: number | null, done: boolean) => {
        const width = clampWidth(column, wanted ?? column.width);
        // Every column keeps the width it has now, or the others would move under the pointer
        const next = { ...drawnWidths(), [column.id]: width };
        // While dragging only the variables change: no row draws again
        for (const [name, value] of Object.entries(columnVars(shown, next, selectable))) root.current?.style.setProperty(name, value);
        if (!done) return;
        if (!props.widths) setOwnWidths(next);
        props.onWidthsChange?.(next);
        setSaid(`${column.label}, ${width} pixels wide`);
    };

    const keys = useTableKeys({
        scroller, columns: shown, selectable, rowCount, rowHeight,
        onAct: (cell, key, shift) => {
            const column = shown[cell.col - (selectable ? 1 : 0)];
            if (cell.row === -1) { if (column) sortBy(column); else toggleLoaded(); }
            else if (selectable && (key === ' ' || !column)) toggleRow(cell.row, shift);
            else open(cell.row);
        },
        onSelectLoaded: selectLoaded,
        onResize: (column, by) => resize(column, drawnWidths()[column.id] + by, true),
    });

    const click = (index: number, col: number, event: React.MouseEvent) => {
        if (selectable && col === 0) { keys.goTo({ row: index, col }); toggleRow(index, event.shiftKey); return; }
        if ((event.target as Element).closest(CONTROL) || window.getSelection()?.toString()) return;
        keys.goTo({ row: index, col });
        open(index);
    };
    // The rows are given one function that never changes; it calls the newest `click`
    const newest = useRef(click);
    useEffect(() => { newest.current = click; });
    const onCellClick = useCallback((index: number, col: number, event: React.MouseEvent) => newest.current(index, col, event), []);

    const { cell } = keys;
    const inPage = cell.row === -1 || (cell.row >= start && cell.row < end);
    const total = props.total === undefined ? rowCount : props.total;
    const note = rowCount > 0 ? null : error || (loading ? null : empty);
    const rows = [];
    for (let index = start; index < end; index++) {
        const row = waiting ? undefined : getRow(index);
        const key = row === undefined ? undefined : rowKey(row);
        rows.push(
            <TableRow key={index} id={id} index={index} row={row} columns={shown} selected={selection ? key !== undefined && isSelected(selection, key) : null}
                selectLabel={props.selectLabel} current={key !== undefined && key === activeKey} activeCol={cell.row === index ? cell.col : -1}
                clickable={Boolean(onRowOpen)} onCellClick={onCellClick} />,
        );
    }
    return (
        <div ref={root} className={`ui-table ui-table-${props.layout === 'list' ? 'list' : props.size ?? 'md'} ${props.className ?? ''}`} style={columnVars(shown, widths, selectable) as React.CSSProperties}>
            <div ref={scroller} role="grid" tabIndex={0} className="ui-table-scroll" data-keys={keys.byKeys || undefined} data-waiting={waiting || undefined}
                aria-label={props['aria-label']} aria-rowcount={total === null ? -1 : total + 1} aria-colcount={shown.length + (selectable ? 1 : 0)}
                aria-multiselectable={selectable || undefined} aria-busy={loading || undefined}
                aria-activedescendant={inPage ? `${id}-${cell.row}-${cell.col}` : undefined} onKeyDown={keys.onKeyDown}>
                <div role="rowgroup" className="ui-table-headgroup">
                    <TableHeader id={id} columns={shown} sort={sort} rowRef={header} activeCol={cell.row === -1 ? cell.col : -1}
                        box={selection ? { state: boxState, label: selection.mode === 'matching' ? 'Clear the selection' : 'Select the loaded rows', onToggle: toggleLoaded } : null}
                        onCellClick={col => keys.goTo({ row: -1, col })} onSort={onSortChange ? sortBy : undefined}
                        onResize={resize} />
                </div>
                <div role="rowgroup" className="ui-table-body" style={{ paddingTop: before, paddingBottom: after }}>{rows}</div>
            </div>
            {note && <div className="ui-table-note">{note}</div>}
            <span role="status" className="sr-only">{said}</span>
        </div>
    );
}
