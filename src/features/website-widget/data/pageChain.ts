/**
 * The pages of one list. Every page is known by the cursor it is read with, so a page that was dropped to save memory
 * can be read again by itself. Of a dropped page only its cursor and its number of rows are left.
 */
export class PageChain<Row> {
    private pages = new Map<number, Row[]>();
    private cursors: (string | null)[] = [null];
    private lengths: number[] = [];
    private starts: number[] = [0];
    ended = false;

    /** Rows of all pages read so far, dropped ones too */
    get count(): number { return this.starts[this.lengths.length]; }
    get known(): number { return this.lengths.length; }
    get loaded(): number { return this.pages.size; }
    has(page: number): boolean { return this.pages.has(page); }
    page(page: number): Row[] | undefined { return this.pages.get(page); }
    entries(): IterableIterator<[number, Row[]]> { return this.pages.entries(); }
    /** undefined: not known yet, because the page before it was never read */
    cursor(page: number): string | null | undefined { return page === 0 || page < this.cursors.length ? this.cursors[page] : undefined; }

    /** Puts a page in its place. True when a page that was read before now ends somewhere else: the list on the server has changed there. */
    set(page: number, rows: Row[], next: string | null): boolean {
        const again = page < this.lengths.length;
        this.pages.set(page, rows);
        this.lengths[page] = rows.length;
        const moved = again && (page + 1 < this.cursors.length ? this.cursors[page + 1] : null) !== next;
        if (!again) {
            if (next === null) this.ended = true;
            else this.cursors[page + 1] = next;
        }
        this.measure();
        return moved;
    }

    /** Fewer or more rows of a loaded page are shown now */
    resize(page: number, length: number): void {
        if (this.lengths[page] === length) return;
        this.lengths[page] = length;
        this.measure();
    }

    private measure(): void {
        const starts = [0];
        for (let i = 0; i < this.lengths.length; i++) starts.push(starts[i] + this.lengths[i]);
        this.starts = starts;
    }

    start(page: number): number { return this.starts[page] ?? 0; }

    /** Which page a row is on, and its place there. Past the last row: the last page. */
    find(row: number): { page: number; place: number } {
        let low = 0, high = Math.max(0, this.lengths.length - 1);
        while (low < high) {
            const middle = (low + high + 1) >> 1;
            if (this.starts[middle] <= row) low = middle; else high = middle - 1;
        }
        return { page: low, place: row - (this.starts[low] ?? 0) };
    }

    /** Drops the rows of every page outside `from` to `to`. The number of rows stays, so nothing on the screen moves. */
    keep(from: number, to: number): void {
        for (const page of this.pages.keys()) if (page < from || page > to) this.pages.delete(page);
    }
}
