import type { ChangeResult, ListQuery, PageAnswer } from './page.ts';
import { queryKey } from './page.ts';
import { PageChain } from './pageChain.ts';
import { PagedReader } from './pagedReader.ts';
import type { Patch, Versioned } from './rowChanges.ts';

/**
 * Compares a newly read first page with the ids of the list in their order. Unknown rows behind the last known one only
 * moved up into a gap. `moved`: known rows stand in another order now.
 */
export function compareTop(first: readonly string[], listed: readonly string[]): { fresh: string[]; moved: boolean } {
    const place = new Map(listed.map((id, index) => [id, index]));
    const places = first.map(id => place.get(id) ?? -1);
    const known = places.filter(at => at >= 0);
    const last = known.length ? places.lastIndexOf(known[known.length - 1]) : first.length;
    return { fresh: first.filter((_, index) => places[index] < 0 && index < last), moved: known.some((at, index) => index > 0 && at < known[index - 1]) };
}

/** A paged list that also takes news and changes without moving under the pointer. For React: `useSyncExternalStore(list.subscribe, list.state)`. */
export class PagedList<Row extends Versioned, Query extends ListQuery = ListQuery> extends PagedReader<Row, Query> {
    private checking: AbortController | undefined;
    private checkAgain = false;
    private freshPage: PageAnswer<Row> | undefined;
    private top: string[] = [];

    /** News came: reads the first page beside the list. Known rows change in their place, new ones only raise `fresh`. */
    async check(): Promise<void> {
        if (this.now.phase !== 'ready') return;
        if (this.checking) { this.checkAgain = true; return; }
        const request = this.checking = new AbortController(), { idOf } = this.options, number = ++this.readings;
        try {
            const answer = await this.options.read({ ...this.asked, cursor: null, limit: this.limit }, request.signal);
            if (request.signal.aborted) return;
            this.freshPage = answer;
            this.seenAgain(answer.rows, number);
            for (const row of answer.rows) this.changes.note(idOf(row), row);
            const listed = [...this.chain.entries()].sort(([a], [b]) => a - b).flatMap(([, rows]) => rows.map(idOf));
            const shown = answer.rows.filter(row => this.drawnRow(row)).map(idOf);
            const compared = compareTop(shown, [...new Set([...this.top, ...listed])]), fresh = compared.fresh.length;
            this.show({ total: answer.total ?? this.now.total, fresh, changed: this.now.changed || compared.moved, freshIsLeast: fresh > 0 && fresh === answer.rows.length && answer.nextCursor !== null });
        } catch { /* The list stays as it is; the next news asks again */ }
        finally {
            if (this.checking === request) {
                this.checking = undefined;
                if (this.checkAgain) { this.checkAgain = false; void this.check(); }
            }
        }
    }

    /** The user asked for the new rows: the list begins again at the top */
    showNew(): void {
        const answer = this.freshPage;
        if (!answer || queryKey(this.query) !== queryKey(this.asked)) return this.start();
        this.stop();
        this.replace(new PageChain());
        this.chain.set(0, this.take(0, answer.rows), answer.nextCursor);
        this.began(answer.rows);
        this.show({ total: answer.total, fresh: 0, freshIsLeast: false, changed: false, pageError: undefined });
    }

    /** A newer copy of a row, from an event or from the answer to an action. A late one changes nothing. */
    put(row: Row): void {
        const { idOf, carry } = this.options, id = idOf(row);
        const read = carry && [...this.chain.entries()].flatMap(([, rows]) => rows).find(held => idOf(held) === id);
        this.changes.note(id, read ? carry(row, read) : row);
        this.show({});
    }

    /** Shows the change at once. When the server refuses, the rows are as they were and the error goes on to the caller. */
    async change(covers: (id: string) => boolean, patch: Patch<Row>, send: () => Promise<ChangeResult>): Promise<ChangeResult> {
        const change = this.changes.begin(covers, patch);
        this.show({});
        try {
            const result = await send();
            this.changes.confirm(change, new Set(result.failed.map(row => row.id)));
            return result;
        } catch (error) {
            this.changes.cancel(change);
            throw error;
        } finally { this.show({}); this.goOn(); }
    }

    /** These rows are deleted. Call it only when the server has said so: nothing brings them back but a later answer that has them. */
    drop(ids: Iterable<string>): void {
        for (const id of ids) this.changes.drop(id, this.readings);
        this.show({});
        this.goOn();
    }

    /** Every row that was read has left the list, and there are more: they are read from the start, because no scroll asks for them */
    private goOn(): void { if (this.now.phase === 'ready' && !this.now.count && !this.now.ended) this.start(); }

    stop(): void {
        super.stop();
        this.checking?.abort();
        this.checking = undefined;
        this.checkAgain = false;
        this.freshPage = undefined;
    }

    protected began(rows: Row[]): void { this.top = rows.map(this.options.idOf); }
}
