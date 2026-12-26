export interface Versioned { version: number }
/** What a change makes of a row; null when the row leaves the list (an archived chat) */
export type Patch<Row> = (row: Row) => Row | null;

export interface OpenChange<Row> { covers: (id: string) => boolean; patch: Patch<Row>; rows: Map<string, Row> }

/** Newest copies are kept for this many rows at most */
const MOST_KEPT = 2000;

/**
 * Which copy of a row is shown. Two rules: a copy with a lower version is late and never wins, and a change that is
 * still on its way is drawn over the row and not written into it. So an error only takes the drawing away, and whatever
 * arrived in between is still there.
 */
export class RowChanges<Row extends Versioned> {
    private newestOf = new Map<string, Row>();
    private left = new Map<string, number>();
    /** Deleted rows, each with the number of the last reading that was asked for before that */
    private gone = new Map<string, number>();
    private open = new Set<OpenChange<Row>>();

    /** The newer one of this copy and the one that is known. With the same version the known one stays: it may hold a change the server has confirmed. */
    newest(id: string, row: Row): Row {
        const known = this.newestOf.get(id);
        return known && known.version >= row.version ? known : row;
    }

    /** A copy from an event, from the first page read again, or from the answer to an action */
    note(id: string, row: Row): void {
        if (this.gone.has(id)) return;
        const known = this.newestOf.get(id);
        if (!known || known.version < row.version) this.keep(id, row);
    }

    keep(id: string, row: Row): void {
        this.newestOf.delete(id);
        this.newestOf.set(id, row);
        if (this.newestOf.size > MOST_KEPT) this.newestOf.delete(this.newestOf.keys().next().value!);
    }

    /** The row with every open change, or null when it is not in the list */
    shown(id: string, row: Row): Row | null {
        if (this.gone.has(id)) return null;
        let now: Row | null = this.newest(id, row);
        const leftAt = this.left.get(id);
        if (leftAt !== undefined && now.version <= leftAt) return null;
        for (const change of this.open) {
            if (!change.covers(id)) continue;
            if (!change.rows.has(id)) change.rows.set(id, this.newest(id, row));
            now = now && change.patch(now);
        }
        return now;
    }

    begin(covers: (id: string) => boolean, patch: Patch<Row>): OpenChange<Row> {
        const change = { covers, patch, rows: new Map<string, Row>() };
        this.open.add(change);
        return change;
    }

    cancel(change: OpenChange<Row>): void { this.open.delete(change); }

    /** The server did it. The row of that moment is kept with the change; a copy with a newer version, seen before or after this, still wins. */
    confirm(change: OpenChange<Row>, failed: ReadonlySet<string>): void {
        this.open.delete(change);
        for (const [id, row] of change.rows) {
            const now = this.newest(id, row);
            if (this.gone.has(id) || failed.has(id) || now.version !== row.version) continue;
            const next = change.patch(now);
            if (next) this.keep(id, next);
            else this.left.set(id, now.version);
        }
    }

    /** Deleted on the server. `reading`: the number of the last reading that was asked for; its answer may still have the row. */
    drop(id: string, reading: number): void {
        this.gone.set(id, reading);
        this.newestOf.delete(id);
        this.left.delete(id);
    }
    /** An answer to a later reading has the row, so it is on the server and must be seen, whatever was said before */
    back(id: string, reading: number): void { if (reading > (this.gone.get(id) ?? Infinity)) this.gone.delete(id); }

    /** Another question: rows that left the old list may belong to the new one */
    forgetLeft(): void { this.left.clear(); }
    get kept(): number { return this.newestOf.size; }
}
