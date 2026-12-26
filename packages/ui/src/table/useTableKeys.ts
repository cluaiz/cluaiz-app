import { useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { moveCell, scrollTo, type DataColumn, type TableCell } from './tableModel';

const RESIZE_STEP = 16;

interface TableKeysOptions<Row> {
    scroller: RefObject<HTMLDivElement | null>;
    columns: readonly DataColumn<Row>[];
    selectable: boolean;
    rowCount: number;
    rowHeight: number;
    /** Enter (or Space on a header or a box) on a cell. */
    onAct: (cell: TableCell, key: 'Enter' | ' ', shift: boolean) => void;
    onSelectLoaded: () => void;
    /** By how many px the column gets wider. */
    onResize: (column: DataColumn<Row>, by: number) => void;
}

/**
 * The active cell and the keys of a DataTable. The grid is one tab stop and keeps the focus itself
 * (aria-activedescendant): a focused cell would lose the focus when it is scrolled out and removed.
 */
export function useTableKeys<Row>(options: TableKeysOptions<Row>) {
    const { scroller, columns, selectable, rowCount, rowHeight } = options;
    const [wanted, setWanted] = useState<TableCell>({ row: 0, col: 0 });
    // The ring shows for keys only: a click on a row already shows where it was
    const [byKeys, setByKeys] = useState(false);
    const now = useRef(options);
    now.current = options;
    const cols = columns.length + (selectable ? 1 : 0);
    const cell = { row: Math.min(wanted.row, rowCount - 1), col: Math.min(wanted.col, Math.max(0, cols - 1)) };

    const reveal = (to: TableCell) => {
        const box = scroller.current;
        if (!box) return;
        if (to.row >= 0) box.scrollTop = scrollTo(box.scrollTop, box.clientHeight - rowHeight, to.row * rowHeight, (to.row + 1) * rowHeight);
        // The box and the first column are always in sight, so the first one goes back to the start
        const heads = [...box.querySelectorAll<HTMLElement>('[role="columnheader"]')];
        const head = heads[to.col];
        const first = heads[selectable ? 1 : 0];
        if (!head || head === first || to.col === 0) { box.scrollLeft = 0; return; }
        const pinned = box.hasAttribute('data-narrow') ? (selectable ? rowHeight : 0) : (selectable ? rowHeight : 0) + first.offsetWidth;
        box.scrollLeft = scrollTo(box.scrollLeft, box.clientWidth, head.offsetLeft, head.offsetLeft + head.offsetWidth, pinned);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        // Keys typed into something inside a cell belong to it
        if (event.target !== event.currentTarget || event.altKey) return;
        const ctrl = event.ctrlKey || event.metaKey;
        const done = () => { event.preventDefault(); setByKeys(true); };
        const column = columns[cell.col - (selectable ? 1 : 0)];
        if (event.shiftKey && cell.row === -1 && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
            if (!column || column.resizable === false) return;
            done();
            now.current.onResize(column, event.key === 'ArrowRight' ? RESIZE_STEP : -RESIZE_STEP);
            return;
        }
        if (ctrl && event.key.toLowerCase() === 'a' && selectable) { done(); now.current.onSelectLoaded(); return; }
        if (event.key === 'Enter' || event.key === ' ') { done(); now.current.onAct(cell, event.key, event.shiftKey); return; }
        const page = Math.max(1, Math.floor(((scroller.current?.clientHeight ?? 0) - rowHeight) / rowHeight) - 1);
        const next = moveCell(cell, event.key, ctrl, { rows: rowCount, cols, page });
        if (!next) return;
        done();
        setWanted(next);
        reveal(next);
    };

    return { cell, byKeys, onKeyDown, goTo: (to: TableCell) => { setByKeys(false); setWanted(to); } };
}
