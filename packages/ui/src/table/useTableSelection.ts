import { useCallback, useMemo, useRef } from 'react';
import { headerState, isSelected, NO_SELECTION, setSelected, type TableSelection } from './selection';

interface TableSelectionOptions<Row> {
    rowCount: number;
    getRow: (index: number) => Row | undefined;
    rowKey: (row: Row) => string;
    selection: TableSelection | undefined;
    onSelectionChange: ((selection: TableSelection) => void) | undefined;
}

/** The boxes of a DataTable. A row that is not loaded has no key here, so the header box and a range leave it out. */
export function useTableSelection<Row>({ rowCount, getRow, rowKey, selection, onSelectionChange }: TableSelectionOptions<Row>) {
    const chosen = selection ?? NO_SELECTION;
    const anchor = useRef(0);
    const keysOf = useCallback(function* (from: number, to: number) {
        for (let index = from; index < to; index++) {
            const row = getRow(index);
            if (row !== undefined) yield rowKey(row);
        }
    }, [getRow, rowKey]);
    const boxState = useMemo(() => headerState(chosen, () => keysOf(0, rowCount)), [chosen, keysOf, rowCount]);

    return {
        boxState,
        toggleLoaded: () => onSelectionChange?.(chosen.mode === 'matching' ? NO_SELECTION : setSelected(chosen, keysOf(0, rowCount), boxState !== 'all')),
        selectLoaded: () => onSelectionChange?.(setSelected(NO_SELECTION, keysOf(0, rowCount), true)),
        /** One row, or with `range` every loaded row from the last one that was changed. */
        toggleRow: (index: number, range: boolean) => {
            const row = getRow(index);
            if (row === undefined) return;
            const start = range ? Math.min(anchor.current, index) : index;
            const end = range ? Math.max(anchor.current, index) : index;
            anchor.current = index;
            onSelectionChange?.(setSelected(chosen, keysOf(start, end + 1), !isSelected(chosen, rowKey(row))));
        },
    };
}
