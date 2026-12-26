import type { CardGridSize } from '@cluaiz/ui/display';
import type { Period } from '@cluaiz/ui/table';
import { dayAfter } from '../leads/leadsQuery.ts';
import { MEASURES, measureOf, type MeasureId, type SplitId } from './measures.ts';

/** One saved report. The page, a file and the AI all use this one JSON form, and `readReport` checks every one of them. */
export type FormId = 'number' | 'line' | 'bars' | 'table';
export interface BlockFilters { page?: string; form?: string }
export interface Block {
    id: string;
    size: CardGridSize;
    measure: MeasureId;
    split: SplitId;
    form: FormId;
    /** With the same number of days before */
    compare: boolean;
    /** Own words instead of the usual title */
    title?: string;
    /** In place of the filters of the report */
    filters?: BlockFilters;
}
/** The last days, a month, or a first and a last day; the same form as the time filter of the lists */
export type Span = Exclude<Period, { kind: 'any' }>;
export interface ReportDoc { id: string; name: string; span: Span; filters: BlockFilters; blocks: Block[] }

export const MOST_DAYS = 366, MOST_BLOCKS = 40;
export const newId = (): string => Math.random().toString(36).slice(2, 10);

/** Forms that can show this split, the usual one first */
export function formsFor(split: SplitId): FormId[] {
    if (split === 'none') return ['number'];
    return split === 'time' ? ['line', 'bars', 'table'] : split === 'hour' ? ['bars', 'line', 'table'] : ['bars', 'table'];
}
export const usualSize = (split: SplitId): CardGridSize => (split === 'none' ? 'small' : 'half');

/** A block with everything that was not said filled in */
export function makeBlock(measure: MeasureId, split?: SplitId, more: Partial<Omit<Block, 'measure' | 'split'>> = {}): Block {
    const used = split ?? measureOf(measure).splits[0];
    return { id: newId(), measure, split: used, form: formsFor(used)[0], compare: used === 'none' && !measureOf(measure).now, size: usualSize(used), ...more };
}
export const splitTitle: Record<SplitId, string> = { none: 'Total', time: 'Day', hour: 'Hour of the day', page: 'Page', form: 'Form', stage: 'Stage', person: 'Person', source: 'Source', tag: 'Tag', device: 'Device', place: 'Place', step: 'Step', question: 'Question', field: 'Field', who: 'Who', length: 'Time on the website', pages: 'Pages opened', holder: 'Who has it' };
const BY: Partial<Record<SplitId, string>> = { time: 'per day', hour: 'by hour', page: 'by page', form: 'by form', stage: 'by stage', person: 'by person', source: 'by source', tag: 'by tag', device: 'by device', place: 'by place', length: 'by time', pages: 'by pages' };
export const blockTitle = ({ title, measure, split }: Pick<Block, 'title' | 'measure' | 'split'>): string => title?.trim() || [measureOf(measure).label, BY[split]].filter(Boolean).join(' ');

const lastOf = (month: string): string => { const [year, at] = month.split('-').map(Number); return `${month}-${String(new Date(year, at, 0).getDate()).padStart(2, '0')}`; };
/** The days of a report as they are today. A month that is not over ends today. */
export function daysOf(span: Span, now: number): { from: string; to: string } {
    const today = dayAfter(now, 0);
    if (span.kind === 'days') return { from: dayAfter(now, 1 - span.days), to: today };
    const { from, to } = span.kind === 'month' ? { from: `${span.month}-01`, to: lastOf(span.month) } : span;
    return { from: from > today ? today : from, to: to > today ? today : to };
}
/** The time filter can also say "any time" or many years; the server counts at most a year at once */
export function spanOf(period: Period): Span {
    if (period.kind === 'any') return { kind: 'days', days: MOST_DAYS };
    if (period.kind !== 'dates') return period;
    const first = dayAfter(new Date(`${period.to}T00:00:00`).getTime(), 1 - MOST_DAYS);
    return first > period.from ? { ...period, from: first } : period;
}

const isFields = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown, most = 200): string => (typeof value === 'string' ? value.trim().slice(0, most) : '');
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (value: unknown): value is string => typeof value === 'string' && DAY.test(value) && !Number.isNaN(Date.parse(value));

function readFilters(value: unknown): BlockFilters {
    if (!isFields(value)) return {};
    const page = text(value.page, 500), form = text(value.form);
    return { ...(page && { page }), ...(form && { form }) };
}
function readSpan(value: unknown): Span | null {
    if (!isFields(value)) return null;
    if (value.kind === 'days') return typeof value.days === 'number' && Number.isInteger(value.days) && value.days >= 1 && value.days <= MOST_DAYS ? { kind: 'days', days: value.days } : null;
    if (value.kind === 'month') return typeof value.month === 'string' && isDay(`${value.month}-01`) ? { kind: 'month', month: value.month } : null;
    if (value.kind !== 'dates' || !isDay(value.from) || !isDay(value.to)) return null;
    const days = (Date.parse(value.to) - Date.parse(value.from)) / 86_400_000 + 1;
    return days >= 1 && days <= MOST_DAYS ? { kind: 'dates', from: value.from, to: value.to } : null;
}

/**
 * Checks a report that was written somewhere else: by the AI, by another version, by hand. What is missing gets its usual value. What is
 * wrong is named, so the writer can correct it; a wrong block is never drawn as something else.
 */
export function readReport(value: unknown): { report: ReportDoc; problems: string[] } | { report: null; problems: string[] } {
    if (!isFields(value)) return { report: null, problems: ['A report is an object with name, span and blocks.'] };
    const problems: string[] = [], blocks: Block[] = [], used = new Set<string>();
    const span: Span | null = value.span === undefined ? { kind: 'days', days: 30 } : readSpan(value.span);
    if (!span) problems.push(`span: { "kind": "days", "days": 1 to ${MOST_DAYS} }, { "kind": "month", "month": "YYYY-MM" } or { "kind": "dates", "from": "YYYY-MM-DD", "to": "YYYY-MM-DD" }.`);
    if (!Array.isArray(value.blocks)) return { report: null, problems: [...problems, 'blocks: a list is missing.'] };
    if (value.blocks.length > MOST_BLOCKS) problems.push(`blocks: at most ${MOST_BLOCKS}. The others were left out.`);
    value.blocks.slice(0, MOST_BLOCKS).forEach((one: unknown, at) => {
        const place = `blocks[${at}]`;
        if (!isFields(one)) { problems.push(`${place}: an object is missing.`); return; }
        const measure = MEASURES.find(known => known.id === one.measure);
        if (!measure) { problems.push(`${place}.measure: "${text(one.measure, 40)}" is not known. Known: ${MEASURES.map(known => known.id).join(', ')}.`); return; }
        const split = one.split === undefined ? measure.splits[0] : measure.splits.find(known => known === one.split);
        if (!split) { problems.push(`${place}.split: ${measure.id} can be split by ${measure.splits.join(', ')}.`); return; }
        const forms = formsFor(split), form = one.form === undefined ? forms[0] : forms.find(known => known === one.form);
        if (!form) { problems.push(`${place}.form: ${split} can be shown as ${forms.join(', ')}.`); return; }
        const id = text(one.id, 40), title = text(one.title, 80), filters = readFilters(one.filters);
        const own = id && !used.has(id) ? id : newId();
        used.add(own);
        blocks.push({ id: own, measure: measure.id, split, form, compare: one.compare === true && !measure.now, size: one.size === 'small' || one.size === 'half' || one.size === 'full' ? one.size : usualSize(split),
            ...(title && { title }), ...(Object.keys(filters).length > 0 && { filters }) });
    });
    if (!span) return { report: null, problems };
    return { report: { id: text(value.id, 40) || newId(), name: text(value.name, 80) || 'New report', span, filters: readFilters(value.filters), blocks }, problems };
}

/** The reports everybody begins with. They are ordinary reports: change them, or take them away. */
export function startingReports(): ReportDoc[] {
    const make = (id: string, name: string, blocks: Block[]): ReportDoc => ({ id, name, span: { kind: 'days', days: 30 }, filters: {}, blocks });
    return [
        make('sales', 'Sales', [makeBlock('leads'), makeBlock('won'), makeBlock('win_rate'), makeBlock('follow_ups'), makeBlock('leads', 'stage'), makeBlock('leads', 'source'), makeBlock('leads', 'time', { size: 'full', compare: true }), makeBlock('won', 'form'), makeBlock('leads', 'page')]),
        make('team', 'Team', [makeBlock('waiting_now'), makeBlock('first_answer'), makeBlock('handed_over'), makeBlock('chats'), makeBlock('chats', 'hour'), makeBlock('leads', 'person'), makeBlock('follow_ups', 'person'), makeBlock('won', 'person')]),
        make('ai', 'AI quality', [makeBlock('ai_rate'), makeBlock('solved_by_ai'), makeBlock('handed_over'), makeBlock('chats'), makeBlock('answered_by', 'who'), makeBlock('chats', 'tag'), makeBlock('unanswered', 'question', { form: 'table', size: 'full' })]),
        make('website', 'Website', [makeBlock('visits'), makeBlock('page_views'), makeBlock('chat_opened'), makeBlock('chats'), makeBlock('visits', 'time', { size: 'full', compare: true }), makeBlock('page_views', 'page'), makeBlock('visits', 'source'), makeBlock('way', 'step'), makeBlock('time_in_sight', 'page')]),
        make('forms', 'Forms', [makeBlock('leads'), makeBlock('won'), makeBlock('chats'), makeBlock('visitors'), makeBlock('form_sent', 'form'), makeBlock('form_opened', 'form'), makeBlock('form_left', 'field', { size: 'full' }), makeBlock('leads', 'form', { form: 'table' }), makeBlock('won', 'form', { form: 'table' })]),
    ];
}
