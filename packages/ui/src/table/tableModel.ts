import type { ReactNode } from 'react';

/** One column of a DataTable, given as data. Keep the array stable (useMemo or a constant): rows draw again when it changes. */
export interface DataColumn<Row> {
    id: string;
    /** Header text. */
    label: string;
    /** Width in px before the user resizes it. */
    width: number;
    /** Limits in px. Default: 64 and 640. */
    minWidth?: number;
    maxWidth?: number;
    align?: 'start' | 'center' | 'end';
    /** The cell of a loaded row. One line; text that does not fit is cut. */
    render: (row: Row, index: number) => ReactNode;
    /** A click on the header sorts. The host sorts; the table only asks through `onSortChange`. */
    sortable?: boolean;
    /** Default: true. */
    resizable?: boolean;
    /** Tooltip of the header, for example why this column cannot be sorted. */
    title?: string;
}

export interface TableSort { column: string; direction: 'asc' | 'desc' }

/** A place in the table. Row -1 is the header. */
export interface TableCell { row: number; col: number }

type Sized = Pick<DataColumn<never>, 'id' | 'width' | 'minWidth' | 'maxWidth'>;

export const clampWidth = (column: Sized, width: number) =>
    Math.round(Math.min(column.maxWidth ?? 640, Math.max(column.minWidth ?? 64, width)));

export const columnWidth = (column: Sized, widths: Readonly<Record<string, number>>) =>
    clampWidth(column, widths[column.id] ?? column.width);

/** The CSS variables every row reads, so a resize changes one element and no row draws again. */
export function columnVars(columns: readonly Sized[], widths: Readonly<Record<string, number>>, selectable: boolean) {
    const all = columns.map(column => columnWidth(column, widths));
    const box = selectable ? ['var(--control-h-md)'] : [];
    return {
        // A column shares the room that is left until the user sets a width. The last track takes what nobody takes, so the lines reach the edge
        '--table-cols': [...box, ...all.map((width, at) => columns[at].id in widths ? `${width}px` : `minmax(${width}px, ${width}fr)`), 'minmax(0, 1fr)'].join(' '),
        '--table-w': `calc(${[...box, `${all.reduce((sum, width) => sum + width, 0)}px`].join(' + ')})`,
    };
}

/** The first click sorts up, the next one turns it round. */
export const nextSort = (sort: TableSort | null | undefined, column: string): TableSort =>
    ({ column, direction: sort?.column === column && sort.direction === 'asc' ? 'desc' : 'asc' });

/** Where a key moves the active cell, or null when the key does not move it. */
export function moveCell(cell: TableCell, key: string, ctrl: boolean, size: { rows: number; cols: number; page: number }): TableCell | null {
    const lastRow = size.rows - 1;
    const lastCol = Math.max(0, size.cols - 1);
    const at = (row: number, col: number): TableCell => ({
        row: Math.min(lastRow, Math.max(-1, row)),
        col: Math.min(lastCol, Math.max(0, col)),
    });
    switch (key) {
        case 'ArrowUp': return at(cell.row - 1, cell.col);
        case 'ArrowDown': return at(cell.row + 1, cell.col);
        case 'ArrowLeft': return at(cell.row, cell.col - 1);
        case 'ArrowRight': return at(cell.row, cell.col + 1);
        case 'PageUp': return at(Math.max(0, cell.row - size.page), cell.col);
        case 'PageDown': return at(cell.row + size.page, cell.col);
        case 'Home': return ctrl ? at(0, 0) : at(cell.row, 0);
        case 'End': return ctrl ? at(lastRow, lastCol) : at(cell.row, lastCol);
        default: return null;
    }
}

/** The scroll position that brings the span [from, to) into a view of `size`, whose first `covered` px are under a sticky part. */
export function scrollTo(position: number, size: number, from: number, to: number, covered = 0): number {
    if (from < position + covered) return Math.max(0, from - covered);
    if (to > position + size) return to - size;
    return position;
}
