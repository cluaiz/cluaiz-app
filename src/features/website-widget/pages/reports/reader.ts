import type { Analytics, AnalyticsPart } from '../../data/analyticsRecords.ts';
import type { ChatView } from '../../data/chatRecords.ts';
import type { LeadForm, LeadView, Report } from '../../data/leadRecords.ts';
import { stageOf } from '../../data/leadStages.ts';
import type { Filter } from '../../data/page.ts';
import type { Counts, WidgetSource } from '../../data/source.ts';
import { pageName } from '../inbox/inboxText.ts';
import { dayAfter } from '../leads/leadsQuery.ts';
import { measureOf, type Answer, type Row, type SplitId, type Target, type Unit } from './measures.ts';
import type { Block, BlockFilters } from './reportShape.ts';

/** Days `YYYY-MM-DD`, both of them belong to it */
export interface Asked { from: string; to: string; filters: BlockFilters }
/** The questions a measure can ask. The same question is sent once, however many blocks need its answer. */
export interface Ask {
    report(asked: Asked): Promise<Report>;
    analytics(part: AnalyticsPart, asked: Asked): Promise<Analytics>;
    leadsBy(by: 'form' | 'stage', view: LeadView, asked: Asked): Promise<Row[]>;
    /** `anyTime`: the span means nothing for it, such as follow-ups that are due */
    leadsByPerson(view: LeadView, asked: Asked, anyTime?: boolean): Promise<Row[]>;
    leadsNow(view: LeadView, asked: Asked): Promise<number>;
    chatsNow(view: ChatView): Promise<number>;
    chatsByTag(asked: Asked): Promise<Row[]>;
    pageTitles(asked: Asked): Promise<ReadonlyMap<string, string>>;
}

/** The website's numbers have parts that only a higher level keeps */
export class NotKept extends Error {
    readonly part: AnalyticsPart;
    constructor(part: AnalyticsPart) { super(`The level of the website analytics does not keep ${part}.`); this.name = 'NotKept'; this.part = part; }
}
/** The server answers and does not count this */
export class NotCounted extends Error {
    /** The measure's own words for it */
    readonly says?: string;
    constructor(says?: string) { super(says ?? 'This server does not count this yet.'); this.name = 'NotCounted'; this.says = says; }
}

/** Address to title. Two pages with one title could not be told apart, so they keep their address. */
export function titlesOf(pages: readonly { page: string; title?: string }[]): ReadonlyMap<string, string> {
    const many = new Map<string, number>();
    for (const { title } of pages) if (title) many.set(title, (many.get(title) ?? 0) + 1);
    return new Map(pages.flatMap(({ page, title }) => (title && many.get(title) === 1 ? [[page, title] as const] : [])));
}

const midnight = (day: string): number => new Date(`${day}T00:00:00`).getTime();
const DAY = 86_400_000;
export const daysIn = ({ from, to }: Pick<Asked, 'from' | 'to'>): number => Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;
/** As many days directly before */
export function earlier({ from, to, filters }: Asked): Asked {
    const days = daysIn({ from, to }), first = midnight(from);
    return { from: dayAfter(first, -days), to: dayAfter(first, -1), filters };
}

export class Reader implements Ask {
    private readonly source: WidgetSource;
    private readonly me: string | null;
    private readonly known = new Map<string, Promise<unknown>>();
    private readonly gone = new AbortController();
    private readonly parts = new Map<string, { parts: Set<AnalyticsPart>; answer: Promise<Analytics> }>();
    constructor(source: WidgetSource, me: string | null) { this.source = source; this.me = me; }
    stop() { this.gone.abort(); }

    private once<Value>(key: unknown[], read: (signal: AbortSignal) => Promise<Value>): Promise<Value> {
        const name = JSON.stringify(key), old = this.known.get(name);
        if (old) return old as Promise<Value>;
        const next = read(this.gone.signal);
        this.known.set(name, next);
        return next;
    }

    report({ from, to, filters }: Asked): Promise<Report> {
        const time_zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        return this.once(['report', from, to, filters.page, filters.form], signal => this.source.report({ from, to, time_zone, ...(filters.page && { page_url: filters.page }), ...(filters.form && { form_id: filters.form }) }, signal));
    }
    /** Blocks that ask in the same moment share one question with all their parts */
    async analytics(part: AnalyticsPart, asked: Asked): Promise<Analytics> {
        const { from, to, filters: { page } } = asked, open = JSON.stringify([from, to, page]);
        const answer = this.once(['analytics', part, open], signal => {
            const waiting = this.parts.get(open);
            if (waiting) { waiting.parts.add(part); return waiting.answer; }
            const parts = new Set([part]), next = new Promise(done => setTimeout(done)).then(() => {
                this.parts.delete(open);
                return this.source.analytics({ from_ms: midnight(from), to_ms: midnight(dayAfter(midnight(to), 1)), before_ms: midnight(earlier(asked).from), ...(page && { page }), parts: [...parts], limit: 100 }, signal);
            });
            this.parts.set(open, { parts, answer: next });
            return next;
        });
        const found = await answer;
        if (found.not_kept.includes(part) || found.level === 'off') throw new NotKept(part);
        return found;
    }

    private range({ from, to }: Asked, field: string): Filter { return { field, op: 'range', from: midnight(from), to: midnight(dayAfter(midnight(to), 1)) - 1 }; }
    private leadCounts(view: LeadView, by: 'form' | 'stage' | 'view', filters: Filter[], form?: string): Promise<Counts<'form' | 'view' | 'stage'>> {
        return this.once(['leads', view, by, filters, form], signal => this.source.leadCounts({ view, filters, search: '', ...(form && { form_id: form }) }, [by], signal));
    }
    /** The titles of the website's pages by their address, for numbers that come with the address only. Without them the address is shown. */
    async pageTitles(asked: Asked): Promise<ReadonlyMap<string, string>> {
        const { pages = [] } = await this.analytics('pages', { ...asked, filters: {} }).catch((): Partial<Analytics> => ({}));
        return titlesOf(pages);
    }
    private forms(): Promise<LeadForm[]> { return this.once(['forms'], signal => this.source.leadForms(signal)); }

    async leadsBy(by: 'form' | 'stage', view: LeadView, asked: Asked): Promise<Row[]> {
        const form = asked.filters.form, [counts, forms] = await Promise.all([this.leadCounts(view, by, [this.range(asked, 'created_at')], by === 'stage' ? form : undefined), this.forms()]);
        const target: Target = { to: 'leads', view: view === 'won' ? 'won' : 'all' }, named = forms.find(one => one.id === form);
        // Without a form the stages of all forms are together, so each name is looked for in every form
        const stage = (id: string) => (named ? stageOf(id, named) : forms.map(one => stageOf(id, one)).find(one => one.label !== id) ?? stageOf(id)).label;
        const rows = Object.entries(counts[by] ?? {}).map(([id, value]): Row => ({ id, value, target: by === 'form' ? { ...target, form: id } : named ? { ...target, filters: { stage: [id] } } : target, label: by === 'form' ? forms.find(one => one.id === id)?.name ?? id : stage(id) }));
        if (by === 'form') {
            const all = await this.leadCounts(view, 'view', [this.range(asked, 'created_at')]), chat = (all.view?.[view] ?? 0) - rows.reduce((sum, row) => sum + row.value, 0);
            if (chat > 0) rows.push({ id: 'chat', label: 'From the chat, no form', value: chat, target });
        }
        return rows.filter(row => row.value > 0).sort((a, b) => b.value - a.value);
    }
    private async leadNumber(view: LeadView, filters: Filter[], form?: string): Promise<number> { return (await this.leadCounts('all', 'view', filters, form)).view?.[view] ?? 0; }
    async leadsByPerson(view: LeadView, asked: Asked, anyTime = false): Promise<Row[]> {
        const time = anyTime ? [] : [this.range(asked, 'created_at')], { form } = asked.filters, person = 'owner_user_id', target: Target = { to: 'leads', view: view === 'won' || view === 'follow_up_due' ? view : 'all' };
        // The names are those of the choices of the filter "Owner" in Leads
        const of = (owner: string): Target => ({ ...target, filters: { [person]: [owner] } });
        const [all, nobody, mine] = await Promise.all([this.leadNumber(view, time, form), this.leadNumber(view, [...time, { field: person, op: 'filled', value: false }], form),
            this.me ? this.leadNumber(view, [...time, { field: person, op: 'in', values: [this.me] }], form) : Promise.resolve(null)]);
        return [...(mine === null ? [] : [{ id: 'me', label: 'You', value: mine, target: of('me') }]), { id: 'others', label: mine === null ? 'Somebody of the team' : 'Others of the team', value: all - nobody - (mine ?? 0), target }, { id: 'nobody', label: 'Nobody yet', value: nobody, target: of('empty') }];
    }
    leadsNow(view: LeadView, { filters }: Asked): Promise<number> { return this.leadNumber(view, [], filters.form); }
    async chatsNow(view: ChatView): Promise<number> {
        const counts = await this.once(['chats'], signal => this.source.chatCounts({ view: 'all', filters: [], search: '' }, ['view'], signal));
        return counts.view?.[view] ?? 0;
    }
    async chatsByTag(asked: Asked): Promise<Row[]> {
        const range = this.range(asked, 'last_activity_at'), counts = await this.once(['tags', range], signal => this.source.chatCounts({ view: 'all', filters: [range], search: '' }, ['tag'], signal));
        return Object.entries(counts.tag ?? {}).map(([id, value]): Row => ({ id, label: id, value, target: { to: 'inbox', tag: id } })).sort((a, b) => b.value - a.value);
    }
}

export interface BlockData {
    unit: Unit;
    split: SplitId;
    /** Without a split */
    value?: number | null;
    before?: number | null;
    rows?: Row[];
    /** Of everything, when the rows are only the most frequent ones */
    total?: number;
    /** Filters of the report that this number does not follow */
    ignored: ('page' | 'form')[];
}

const shortDay = (at: number) => new Date(at).toLocaleDateString([], { day: 'numeric', month: 'short' });
const hourOfDay = (hour: number) => new Date(2026, 0, 1, hour).toLocaleTimeString([], { hour: 'numeric' });
const momentOf = (id: string): number => (/^\d{4}-/.test(id) ? midnight(id) : Number(id));

/** Up to two months a bar is a day, up to half a year a week, and then a month: more bars than that cannot be told apart */
export function inSteps(rows: readonly Row[], days: number): Row[] {
    if (days <= 62) {
        const hours = rows.length > 1 && momentOf(rows[1].id) - momentOf(rows[0].id) < DAY / 2;
        return rows.map(row => ({ ...row, label: hours ? new Date(momentOf(row.id)).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric' }) : shortDay(momentOf(row.id)) }));
    }
    const steps = new Map<string, Row>();
    rows.forEach((row, at) => {
        const time = momentOf(row.id), month = new Date(time), id = days <= 186 ? String(Math.floor(at / 7)) : `${month.getFullYear()}-${month.getMonth()}`, step = steps.get(id);
        if (step) {
            step.value += row.value;
            if (step.target && 'period' in step.target && step.target.period?.kind === 'dates') step.target = { ...step.target, period: { ...step.target.period, to: row.id } };
        }
        // The list of a week or a month begins and ends with it
        else steps.set(id, { ...row, id, label: days <= 186 ? `Week of ${shortDay(time)}` : month.toLocaleDateString([], { month: 'short', year: 'numeric' }) });
    });
    return [...steps.values()];
}

const labelled = (rows: Row[], split: SplitId, days: number): Row[] => (split === 'time' ? inSteps(rows, days) : split === 'hour' ? rows.map(row => ({ ...row, label: hourOfDay(Number(row.id)) })) : rows);

/** Everything a block draws. It throws `NotCounted`, `NotKept` or the error of the source; `missingText` puts them into words. */
export async function readBlock(ask: Ask, block: Pick<Block, 'measure' | 'split' | 'compare' | 'filters'>, days: { from: string; to: string }, filters: BlockFilters): Promise<BlockData> {
    const measure = measureOf(block.measure), wanted = { ...filters, ...block.filters }, follows = measure.follows(block.split), { split } = block;
    // A filter that is not followed is not sent either, so that the same question stays the same
    const asked: Asked = { ...days, filters: Object.fromEntries(follows.filter(one => wanted[one]).map(one => [one, wanted[one]])) };
    const ignored = (['page', 'form'] as const).filter(one => wanted[one] && !follows.includes(one)), compare = block.compare && !measure.now;
    const now = await measure.read(ask, asked, split);
    if (!now) throw new NotCounted(measure.missing);
    if (split === 'page' && 'rows' in now) {
        const titles = await ask.pageTitles(asked);
        now.rows = now.rows.map(row => ({ ...row, label: titles.get(pageName(row.label)) ?? pageName(row.label) }));
    }
    const base = { unit: measure.unit, split, ignored };
    if ('value' in now) {
        // Most totals come with the number before; the others are asked for once more, with the days before
        const old = compare && now.before === undefined ? await measure.read(ask, earlier(asked), split) : now;
        return { ...base, value: now.value, ...(compare && old && 'value' in old && { before: old === now ? now.before ?? null : old.value }) };
    }
    const count = daysIn(asked), rows = labelled(now.rows, split, count);
    if (!compare) return { ...base, rows, ...(now.total !== undefined && { total: now.total }) };
    const old = await measure.read(ask, earlier(asked), split), before = old && 'rows' in old ? labelled(old.rows, split, count) : [];
    const byId = new Map(before.map(row => [row.id, row.value]));
    // Days are compared by their place in the span: the first with the first
    return { ...base, ...(now.total !== undefined && { total: now.total }), rows: rows.map((row, at) => ({ ...row, before: split === 'time' ? before[at]?.value ?? null : byId.get(row.id) ?? 0 })) };
}
