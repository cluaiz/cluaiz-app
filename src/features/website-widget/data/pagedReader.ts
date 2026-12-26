import { NotSupported } from './source.ts';
import { START, type ListState, type PagedOptions } from './listState.ts';
import { PAGE_SIZE, queryKey, type ListQuery } from './page.ts';
import { PageChain } from './pageChain.ts';
import { RowChanges, type Versioned } from './rowChanges.ts';

export const SEARCH_WAIT_MS = 250;
/** Pages kept on each side of the rows on the screen */
const KEPT_BESIDE = 3;

const asError = (error: unknown): Error => error instanceof Error ? error : new Error(String(error));

/** Reads one long list page by page: only pages near the screen are held, and an answer to an older question is thrown away. */
export class PagedReader<Row extends Versioned, Query extends ListQuery = ListQuery> {
    protected readonly options: PagedOptions<Row, Query>;
    protected readonly limit: number;
    protected query: Query;
    /** The question of the rows shown now; `query` may already be the next one */
    protected asked: Query;
    protected chain = new PageChain<Row>();
    protected changes = new RowChanges<Row>();
    protected now: ListState = START;
    /** Counts the readings, so that an answer can be told from one that was asked for before a row was deleted */
    protected readings = 0;
    private drawn = new Map<number, Row[]>();
    private reading = new Map<number, AbortController>();
    private failed = new Set<number>();
    private typing: ReturnType<typeof setTimeout> | undefined;
    private listeners = new Set<() => void>();

    constructor(options: PagedOptions<Row, Query>) {
        this.options = options;
        this.limit = options.limit ?? PAGE_SIZE;
        this.query = this.asked = options.query;
    }

    subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
    state = (): ListState => this.now;
    /** undefined: this row is being read (draw a skeleton) */
    row(index: number): Row | undefined {
        if (index < 0 || index >= this.now.count) return undefined;
        const { page, place } = this.chain.find(index);
        return this.drawn.get(page)?.[place];
    }
    /** The newest copy of a row, also of one that is not in the list, such as the open chat */
    latest(row: Row): Row { const id = this.options.idOf(row); return this.changes.shown(id, row) ?? this.changes.newest(id, row); }
    /** The place of a loaded row; -1 when it is not loaded */
    indexOf(id: string): number {
        for (const [page, rows] of this.drawn) {
            const place = rows.findIndex(row => this.options.idOf(row) === id);
            if (place >= 0) return this.chain.start(page) + place;
        }
        return -1;
    }
    /** Rows held in memory, for the measurement */
    get held(): number { let rows = this.changes.kept; for (const [, page] of this.chain.entries()) rows += page.length; return rows; }

    /** Reads the first page of the present question. Also the way out of an error. */
    start(): void {
        this.stop();
        if (this.query !== this.asked) this.changes.forgetLeft();
        this.asked = this.query;
        this.replace(new PageChain());
        this.show({ ...START, error: undefined, pageError: undefined });
        void this.readPage(0);
    }

    /** `typed`: from the search box, so it waits until the user stops for a moment */
    ask(query: Query, typed = false): void {
        clearTimeout(this.typing);
        this.query = query;
        if (queryKey(query) === queryKey(this.asked)) { this.query = this.asked; return this.show({ waiting: false }); }
        if (!typed) return this.start();
        this.show({ waiting: true });
        this.typing = setTimeout(() => this.start(), this.options.searchWaitMs ?? SEARCH_WAIT_MS);
    }

    /** The rows on the screen: reads them and one page around them, and drops pages far away. Call it on every scroll. */
    want(first: number, last: number): void {
        if (this.now.phase !== 'ready') return;
        const from = this.chain.find(Math.max(0, first)).page, to = this.chain.find(Math.max(first, last)).page;
        const low = from - KEPT_BESIDE, high = to + KEPT_BESIDE;
        for (const [page, request] of this.reading) if (page < low || page > high) { request.abort(); this.reading.delete(page); }
        this.chain.keep(low, high);
        for (const page of this.drawn.keys()) if (!this.chain.has(page)) this.drawn.delete(page);
        for (let page = Math.max(0, from - 1); page <= to + 1; page++) {
            if (!this.chain.has(page) && !this.reading.has(page) && !this.failed.has(page)) void this.readPage(page);
        }
    }

    retry(): void {
        if (this.now.phase !== 'ready') return this.start();
        const pages = [...this.failed];
        this.failed.clear();
        this.show({ pageError: undefined });
        for (const page of pages) void this.readPage(page);
    }

    /** Ends every reading. The rows stay. */
    stop(): void {
        clearTimeout(this.typing);
        for (const request of this.reading.values()) request.abort();
        this.reading.clear();
        this.failed.clear();
    }

    private async readPage(page: number): Promise<void> {
        const cursor = this.chain.cursor(page);
        if (cursor === undefined) return;
        const request = new AbortController(), number = ++this.readings;
        this.reading.set(page, request);
        try {
            const answer = await this.options.read({ ...this.asked, cursor, limit: this.limit }, request.signal);
            if (request.signal.aborted) return;
            this.reading.delete(page);
            this.seenAgain(answer.rows, number);
            const moved = this.chain.set(page, this.take(page, answer.rows), answer.nextCursor);
            if (page === 0 && this.chain.known === 1) this.began(answer.rows);
            this.show({ phase: 'ready', total: this.now.total ?? answer.total, changed: this.now.changed || moved });
            // A page without a row to draw can still have more behind it: the screen would wait for rows that nobody asks for
            if (!this.drawn.get(page)?.length && answer.nextCursor && answer.nextCursor !== cursor && !this.chain.has(page + 1) && !this.reading.has(page + 1)) void this.readPage(page + 1);
        } catch (error) {
            if (request.signal.aborted) return;
            this.reading.delete(page);
            if (this.now.phase === 'ready') { this.failed.add(page); this.show({ pageError: asError(error) }); }
            else this.show({ phase: error instanceof NotSupported ? 'unsupported' : 'error', error: asError(error) });
        }
    }

    protected seenAgain(rows: Row[], reading: number): void { for (const row of rows) this.changes.back(this.options.idOf(row), reading); }

    /** The first page of a question is here */
    protected began(_rows: Row[]): void { /* for PagedList */ }

    /** A row that moved between two reads may come twice; the place where it already stands stays */
    protected take(page: number, rows: Row[]): Row[] {
        const { idOf, carry } = this.options, seen = new Set<string>();
        for (const [other, held] of this.chain.entries()) if (other !== page) for (const row of held) seen.add(idOf(row));
        return rows.filter(row => {
            const id = idOf(row);
            if (seen.has(id)) return false;
            const newest = this.changes.newest(id, row);
            if (carry && newest !== row) this.changes.keep(id, carry(newest, row));
            return Boolean(seen.add(id));
        });
    }

    /** The row as it is drawn now, or null when it left the list */
    protected drawnRow(row: Row): Row | null {
        const shown = this.changes.shown(this.options.idOf(row), row), { fits } = this.options;
        return shown && (!fits || fits(shown, this.asked)) ? shown : null;
    }

    protected replace(chain: PageChain<Row>): void { this.chain = chain; this.drawn.clear(); }

    protected show(next: Partial<ListState>): void {
        for (const [page, rows] of this.chain.entries()) {
            const drawn = rows.map(row => this.drawnRow(row)).filter(row => row !== null);
            this.drawn.set(page, drawn);
            this.chain.resize(page, drawn.length);
        }
        this.now = { ...this.now, ...next, count: this.chain.count, ended: this.chain.ended };
        for (const listener of [...this.listeners]) listener();
    }
}
