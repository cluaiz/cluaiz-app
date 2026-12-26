import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Checkbox } from '../choice/Checkbox';
import { toCssPx } from '../utils/toCssPx';
import type { DataColumn, TableSort } from './tableModel';

export const RESIZE_KEY_HELP = 'Shift with the left or right arrow key changes the width.';

interface TableHeaderProps<Row> {
    id: string;
    columns: readonly DataColumn<Row>[];
    sort: TableSort | null | undefined;
    /** The box over the row boxes; null when rows cannot be chosen. */
    box: { state: 'none' | 'some' | 'all'; label: string; onToggle: () => void } | null;
    /** The active cell when it is in the header, else -1. */
    activeCol: number;
    rowRef: React.Ref<HTMLDivElement>;
    onCellClick: (col: number) => void;
    onSort?: (column: DataColumn<Row>) => void;
    /** While dragging `done` is false; null puts the width back to what the column asks for. */
    onResize: (column: DataColumn<Row>, width: number | null, done: boolean) => void;
}

/** The line at the right edge of a header cell. The keyboard way is on the header cell itself (DataTable). */
function ResizeHandle({ onResize }: { onResize: (width: number | null, done: boolean) => void }) {
    const drag = React.useRef<{ x: number; from: number; to: number } | null>(null);
    const stop = (to: number | null) => {
        if (!drag.current) return;
        const next = to ?? drag.current.to;
        drag.current = null;
        onResize(next, true);
    };
    return (
        <span
            aria-hidden="true"
            className="ui-table-resize"
            title="Drag to change the width, double click to reset it"
            onClick={event => event.stopPropagation()}
            onDoubleClick={event => { event.stopPropagation(); onResize(null, true); }}
            onPointerDown={event => {
                if (event.button !== 0) return;
                event.preventDefault();
                event.stopPropagation();
                event.currentTarget.setPointerCapture(event.pointerId);
                const width = event.currentTarget.parentElement?.offsetWidth ?? 0;
                drag.current = { x: event.clientX, from: width, to: width };
            }}
            onPointerMove={event => {
                if (!drag.current) return;
                drag.current.to = drag.current.from + toCssPx(event.clientX - drag.current.x);
                onResize(drag.current.to, false);
            }}
            onPointerUp={() => stop(null)}
            onPointerCancel={() => stop(drag.current?.from ?? null)}
        />
    );
}

export function TableHeader<Row>({ id, columns, sort, box, activeCol, rowRef, onCellClick, onSort, onResize }: TableHeaderProps<Row>) {
    const first = box ? 1 : 0;
    return (
        <div role="row" aria-rowindex={1} ref={rowRef} className="ui-table-row ui-table-head">
            {box && (
                <div role="columnheader" id={`${id}--1-0`} className="ui-table-cell ui-table-box ui-table-pin" data-active-cell={activeCol === 0 || undefined}
                    title={box.label} onClick={() => { onCellClick(0); box.onToggle(); }}>
                    <Checkbox checked={box.state === 'all'} indeterminate={box.state === 'some'} aria-label={box.label} tabIndex={-1} onChange={() => undefined} />
                </div>
            )}
            {columns.map((column, index) => {
                const col = index + first;
                const sorted = sort?.column === column.id ? sort.direction : null;
                const canSort = Boolean(column.sortable && onSort);
                const Arrow = sorted === 'desc' ? ArrowDown : ArrowUp;
                return (
                    <div
                        key={column.id}
                        role="columnheader"
                        id={`${id}--1-${col}`}
                        aria-sort={sorted ? (sorted === 'asc' ? 'ascending' : 'descending') : canSort ? 'none' : undefined}
                        aria-description={column.resizable === false ? undefined : RESIZE_KEY_HELP}
                        title={column.title ?? column.label}
                        data-active-cell={activeCol === col || undefined}
                        data-align={column.align}
                        data-sortable={canSort || undefined}
                        className={`ui-table-cell ${index === 0 ? 'ui-table-pin ui-table-first' : ''}`}
                        onClick={() => { onCellClick(col); if (canSort) onSort?.(column); }}
                    >
                        <span className="ui-table-text">{column.label}</span>
                        {canSort && <Arrow aria-hidden="true" className="ui-table-arrow" data-on={sorted ? '' : undefined} />}
                        {column.resizable !== false && <ResizeHandle onResize={(width, done) => onResize(column, width, done)} />}
                    </div>
                );
            })}
        </div>
    );
}
