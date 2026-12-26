/**
 * What is chosen in a DataTable. `rows`: exactly these keys. `matching`: everything the host's search and filters
 * match, rows that are not loaded included, but not the keys in `except`. The host sends `matching` to its server as
 * it is; it never has to list the keys.
 */
export type TableSelection =
    | { mode: 'rows'; keys: ReadonlySet<string> }
    | { mode: 'matching'; except: ReadonlySet<string> };

export const NO_SELECTION: TableSelection = { mode: 'rows', keys: new Set() };

export const isSelected = (selection: TableSelection, key: string) =>
    selection.mode === 'rows' ? selection.keys.has(key) : !selection.except.has(key);

/** Turns keys on or off, in either mode. */
export function setSelected(selection: TableSelection, keys: Iterable<string>, on: boolean): TableSelection {
    const matching = selection.mode === 'matching';
    const next = new Set(matching ? selection.except : selection.keys);
    for (const key of keys) {
        if (on !== matching) next.add(key); else next.delete(key);
    }
    return matching ? { mode: 'matching', except: next } : { mode: 'rows', keys: next };
}

/** How many are chosen; null when everything that matches is chosen and the total is not known. */
export function selectedCount(selection: TableSelection, total: number | null | undefined): number | null {
    if (selection.mode === 'rows') return selection.keys.size;
    return total == null ? null : Math.max(0, total - selection.except.size);
}

/** The state of the box in the header. In `rows` mode it speaks about the loaded rows only. */
export function headerState(selection: TableSelection, loadedKeys: () => Iterable<string>): 'none' | 'some' | 'all' {
    if (selection.mode === 'matching') return selection.except.size ? 'some' : 'all';
    if (!selection.keys.size) return 'none';
    for (const key of loadedKeys()) if (!selection.keys.has(key)) return 'some';
    return 'all';
}
