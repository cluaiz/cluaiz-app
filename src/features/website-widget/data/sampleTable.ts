import type { ChangeResult, Filter, ListQuery, PageAnswer, PageRequest, Target } from './page.ts';
import { queryKey } from './page.ts';

type Value = string | number | boolean | null | undefined | string[];
const AT_ONCE = 5000;
const empty = (value: Value): boolean => value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length);

export function passes(value: Value, filter: Filter): boolean {
    switch (filter.op) {
        case 'in': return Array.isArray(value) ? value.some(one => filter.values.includes(one)) : filter.values.includes(String(value ?? ''));
        case 'range': return value !== null && value !== undefined && (filter.from === undefined || value >= filter.from) && (filter.to === undefined || value <= filter.to);
        case 'is': return (value === true) === filter.value;
        case 'filled': return empty(value) !== filter.value;
        case 'starts': return String(value ?? '').toLowerCase().startsWith(filter.value.toLowerCase());
    }
}

export interface TableRules<Row> {
    size: number;
    at: (index: number) => Row;
    idOf: (row: Row) => string;
    indexOf: (id: string) => number;
    inView: (row: Row, view: string) => boolean;
    value: (row: Row, field: string) => Value;
    searched: (row: Row) => (string | null | undefined)[];
    /** Stands above the others */
    first?: (row: Row) => boolean;
}

/** A list of computed rows with real filter, search, sort and paging. Changed rows are the only ones that are stored. */
export class SampleTable<Row extends { version: number }> {
    private changed = new Map<number, Row>();
    private gone = new Set<number>();
    private answers = new Map<string, Uint32Array>();
    private readonly rules: TableRules<Row>;
    constructor(rules: TableRules<Row>) { this.rules = rules; }

    row(id: string): Row {
        const index = this.rules.indexOf(id);
        // The code is the one of the server
        if (index < 0 || index >= this.rules.size || this.gone.has(index)) throw Object.assign(new Error(`No row ${id}.`), { code: -32004 });
        return this.get(index);
    }
    private get(index: number): Row { return this.changed.get(index) ?? this.rules.at(index); }

    /** Lets the page draw between two parts of a long scan */
    async scan(visit: (row: Row, index: number) => void, signal?: AbortSignal): Promise<void> {
        for (let index = 0; index < this.rules.size; index++) {
            if (index % AT_ONCE === 0) { await new Promise(done => setTimeout(done)); signal?.throwIfAborted(); }
            if (!this.gone.has(index)) visit(this.get(index), index);
        }
    }

    test(query: Partial<ListQuery>): (row: Row) => boolean {
        const { inView, value, searched } = this.rules, words = query.search?.trim().toLowerCase() ?? '';
        return row => inView(row, query.view ?? 'all') && (!query.form_id || value(row, 'form_id') === query.form_id)
            && (query.filters ?? []).every(filter => passes(value(row, filter.field), filter))
            && (!words || searched(row).some(text => text?.toLowerCase().includes(words)));
    }

    private async find(query: ListQuery, signal?: AbortSignal): Promise<Uint32Array> {
        const key = queryKey(query), known = this.answers.get(key);
        if (known) return known;
        const { value, first } = this.rules, { sort } = query, fits = this.test(query), top: number[] = [], found: number[] = [], keys = new Map<number, Value>();
        await this.scan((row, index) => {
            if (!fits(row)) return;
            (first?.(row) ? top : found).push(index);
            if (sort) keys.set(index, value(row, sort.field));
        }, signal);
        if (sort) {
            const letters = new Intl.Collator(['en', 'hi'], { numeric: true, sensitivity: 'base' }), turn = sort.dir === 'asc' ? 1 : -1;
            const compare = (a: number, b: number) => {
                const x = keys.get(a), y = keys.get(b);
                // Empty values are last in both directions
                if (empty(x) || empty(y)) return Number(empty(x)) - Number(empty(y)) || a - b;
                return turn * (typeof x === 'string' && typeof y === 'string' ? letters.compare(x, y) : Number(x) - Number(y)) || a - b;
            };
            top.sort(compare);
            found.sort(compare);
        }
        const all = Uint32Array.from([...top, ...found]);
        this.answers.set(key, all);
        return all;
    }

    /** The cursor names the last row of the page before, so it still fits after the list changed */
    async page(request: PageRequest, signal?: AbortSignal): Promise<PageAnswer<Row>> {
        const all = await this.find(request, signal);
        const [index, position] = request.cursor?.split(':').map(Number) ?? [];
        const from = request.cursor === null ? 0 : all[position - 1] === index ? position : all.indexOf(index) + 1 || position;
        const part = all.subarray(from, from + request.limit), end = from + part.length;
        return { rows: Array.from(part, one => this.get(one)), nextCursor: end < all.length ? `${all[end - 1]}:${end}` : null, total: all.length };
    }

    async count(query: Partial<ListQuery>, groups: (row: Row) => string[], signal?: AbortSignal): Promise<Record<string, number>> {
        const fits = this.test(query), counts: Record<string, number> = {};
        await this.scan(row => { if (fits(row)) for (const group of groups(row)) counts[group] = (counts[group] ?? 0) + 1; }, signal);
        return counts;
    }

    set(row: Row): Row {
        const next = { ...row, version: row.version + 1 };
        this.changed.set(this.rules.indexOf(this.rules.idOf(row)), next);
        this.answers.clear();
        return next;
    }

    private async meant(target: Target): Promise<Row[]> {
        const rows: Row[] = [];
        if ('ids' in target) rows.push(...target.ids.map(id => this.row(id)));
        else {
            const fits = this.test(target.matching), except = new Set(target.except);
            await this.scan(row => { if (fits(row) && !except.has(this.rules.idOf(row))) rows.push(row); });
        }
        return rows;
    }

    /** For good. An id that is not there comes back as failed, and the others go. */
    async remove(target: Target): Promise<{ gone: string[]; failed: { id: string; reason: string }[] }> {
        const there = (id: string) => { const index = this.rules.indexOf(id); return index >= 0 && index < this.rules.size && !this.gone.has(index); };
        const failed = 'ids' in target ? target.ids.filter(id => !there(id)).map(id => ({ id, reason: 'It is not there any more.' })) : [];
        const gone = (await this.meant('ids' in target ? { ids: target.ids.filter(there) } : target)).map(this.rules.idOf);
        for (const id of gone) { const index = this.rules.indexOf(id); this.gone.add(index); this.changed.delete(index); }
        this.answers.clear();
        return { gone, failed };
    }

    async update(target: Target, patch: (row: Row) => Row): Promise<ChangeResult> {
        const rows = await this.meant(target);
        for (const row of rows) this.set(patch(row));
        return { updated: rows.length, failed: [] };
    }
}
