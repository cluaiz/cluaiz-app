import React from 'react';
import { Checkbox } from '../choice/Checkbox';
import { Skeleton } from '../feedback/Skeleton';
import type { DataColumn } from './tableModel';

export interface TableRowProps<Row> {
    id: string;
    index: number;
    /** Undefined while the row is not loaded: its cells are grey bars. */
    row: Row | undefined;
    columns: readonly DataColumn<Row>[];
    /** Null when rows cannot be chosen. */
    selected: boolean | null;
    selectLabel?: (row: Row) => string;
    /** The row whose details are open. */
    current: boolean;
    /** The active cell when it is in this row, else -1. */
    activeCol: number;
    clickable: boolean;
    /** One stable function for all rows, so only the rows that changed draw again. */
    onCellClick: (index: number, col: number, event: React.MouseEvent) => void;
}

function Row<Row>({ id, index, row, columns, selected, selectLabel, current, activeCol, clickable, onCellClick }: TableRowProps<Row>) {
    const first = selected === null ? 0 : 1;
    const missing = row === undefined;
    return (
        <div
            role="row"
            aria-rowindex={index + 2}
            aria-selected={missing || selected === null ? undefined : selected}
            aria-current={current || undefined}
            aria-busy={missing || undefined}
            data-row={index}
            data-clickable={(clickable && !missing) || undefined}
            data-marked={(selected && !missing) || current || undefined}
            className="ui-table-row"
        >
            {selected !== null && (
                <div role="gridcell" id={`${id}-${index}-0`} className="ui-table-cell ui-table-box ui-table-pin" data-active-cell={activeCol === 0 || undefined}
                    onClick={event => onCellClick(index, 0, event)}>
                    {!missing && <Checkbox checked={selected} aria-label={selectLabel?.(row) ?? `Select row ${index + 1}`} tabIndex={-1} onChange={() => undefined} />}
                </div>
            )}
            {columns.map((column, at) => (
                <div
                    key={column.id}
                    role="gridcell"
                    id={`${id}-${index}-${at + first}`}
                    data-active-cell={activeCol === at + first || undefined}
                    data-align={column.align}
                    className={`ui-table-cell ${at === 0 ? 'ui-table-pin ui-table-first' : ''}`}
                    onClick={event => onCellClick(index, at + first, event)}
                >
                    {missing ? <Skeleton className="ui-table-bar" /> : <div className="ui-table-text">{column.render(row, index)}</div>}
                </div>
            ))}
        </div>
    );
}

export const TableRow = React.memo(Row) as typeof Row;
