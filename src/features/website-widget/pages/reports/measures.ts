import { deviceName, placeName, type TimeCount, type TotalId, type VisitGroup } from '../../data/analyticsRecords.ts';
import type { Report, ReportNumber } from '../../data/leadRecords.ts';
import type { Period } from '@cluaiz/ui/table';
import type { ChatView } from '../../data/chatRecords.ts';
import type { PageView } from '../leads/leadsQuery.ts';
import type { Ask, Asked } from './reader.ts';

/** What a report can show. Only what the server of today or its contract for the website numbers gives; see the README for the sources. */
export type SplitId = 'none' | 'time' | 'hour' | 'page' | 'form' | 'stage' | 'person' | 'source' | 'tag' | 'device' | 'place' | 'step' | 'question' | 'field' | 'who' | 'length' | 'pages' | 'holder';
/** `duration` is milliseconds */
export type Unit = 'count' | 'percent' | 'duration';
export type MeasureId = 'visits' | 'page_views' | 'chat_opened' | 'time_in_sight' | 'scroll' | 'left_here' | 'way' | 'visitors' | 'chats' | 'waiting_now' | 'unread' | 'open_now' | 'new_today' | 'answered_by' | 'ai_rate' | 'solved_by_ai' | 'handed_over'
    | 'first_answer' | 'unanswered' | 'visit_length' | 'leads' | 'won' | 'win_rate' | 'follow_ups' | 'form_sent' | 'form_opened' | 'form_left';
export type Area = 'Sales' | 'Chats' | 'AI and team' | 'Website' | 'Forms';

/** Where a click on a number goes: the list of what it counts, of the same days */
export type Target = { to: 'inbox'; view?: ChatView; tag?: string; period?: Period } | { to: 'leads'; view: PageView; form?: string; filters?: Record<string, string[]>; period?: Period } | { to: 'page'; page: string; period?: Period } | { to: 'analytics'; period?: Period } | { to: 'knowledge' };
/** The same target with the days and the form of the block it was pressed in. What a row says itself stays. */
export function placed(target: Target, { period, form }: { period?: Period; form?: string }): Target {
    if (target.to === 'knowledge') return target;
    const when = target.period ?? period, dated = when ? { ...target, period: when } : target;
    return dated.to === 'leads' && form && !dated.form ? { ...dated, form } : dated;
}
export interface Row { id: string; label: string; /** The whole address or text behind a short label */ full?: string; value: number; before?: number | null; target?: Target }
/** `value: null`: it is counted, and there is nothing yet, such as an average of no answers */
export type Answer = { value: number | null; before?: number | null } | { rows: Row[]; /** Of everything, when the rows are only the most frequent ones */ total?: number };

export interface Measure {
    id: MeasureId;
    label: string;
    area: Area;
    /** One plain sentence: what is counted */
    says: string;
    unit: Unit;
    /** The first one is the usual one */
    splits: SplitId[];
    /** Is more of it good? Without it a change has no colour */
    good?: 'more' | 'less';
    /** The state of this moment: a time span and a comparison mean nothing */
    now?: boolean;
    /** Filters that this number follows, for each split when they differ */
    follows(split: SplitId): ('page' | 'form')[];
    /** Head of the numbers in a table, when the name of the measure does not fit there */
    column?: string;
    /** Only so many are shown, and the block says so: a list of thousands is no report */
    top?: number;
    /** Said in place of the usual words when the server does not count it */
    missing?: string;
    /** Null: this server does not count it */
    read(ask: Ask, asked: Asked, split: SplitId): Promise<Answer | null>;
    target?: Target;
}

const INBOX: Target = { to: 'inbox' }, WAITING: Target = { to: 'inbox', view: 'needs_person' }, UNREAD: Target = { to: 'inbox', view: 'unread' }, WITH_AI: Target = { to: 'inbox', view: 'ai' }, LEADS: Target = { to: 'leads', view: 'all' }, WON: Target = { to: 'leads', view: 'won' }, NEW: Target = { to: 'leads', view: 'new_today' }, DUE: Target = { to: 'leads', view: 'follow_up_due' }, ANALYTICS: Target = { to: 'analytics' };
const page = () => ['page' as const], both = () => ['page' as const, 'form' as const], none = () => [];
const plain = (number: ReportNumber | undefined): Answer | null => (number ? { value: number.value, before: number.before } : null);
const list = <One>(from: readonly One[] | undefined, row: (one: One) => Row): Answer | null => (from ? { rows: from.map(row) } : null);
const total = (id: keyof NonNullable<Report['numbers']>) => async (ask: Ask, asked: Asked) => plain((await ask.report(asked)).numbers?.[id]);
const site = async (ask: Ask, asked: Asked, id: TotalId) => plain((await ask.analytics('totals', asked)).totals?.[id]);
const perDay = async (ask: Ask, asked: Asked, id: keyof Omit<TimeCount, 'at_ms'>) => list((await ask.analytics('by_time', asked)).by_time, one => ({ id: String(one.at_ms), label: '', value: one[id] }));
const perPage = async (ask: Ask, asked: Asked, value: (one: NonNullable<Awaited<ReturnType<Ask['analytics']>>['pages']>[number]) => number | null | undefined) => {
    const { pages } = await ask.analytics('pages', asked);
    if (!pages || (pages.length > 0 && pages.every(one => value(one) === undefined || value(one) === null))) return null;
    return { rows: pages.map((one): Row => ({ id: one.page, label: one.page, full: one.page, value: value(one) ?? 0, target: { to: 'page', page: one.page } })) };
};
const bySize = <Id extends string, One extends Record<Id, number>>(rows: readonly One[] | undefined, id: Id): One[] | undefined => rows && [...rows].sort((a, b) => b[id] - a[id]);
/** Two rows of one source (Google by search and by an advert) stay two rows */
const perSource = async (ask: Ask, asked: Asked, id: 'visits' | 'chats' | 'leads') => list(bySize((await ask.analytics('sources', asked)).sources, id), one => ({ id: `${one.source}/${one.medium ?? ''}`, label: one.medium ? `${one.source}, ${one.medium}` : one.source, value: one[id] }));
const perField = (value: (form: NonNullable<Report['forms']>[number]) => number, view: PageView = 'all') => async (ask: Ask, asked: Asked) => list((await ask.report(asked)).forms, one => ({ id: one.form_id, label: one.name, value: value(one), target: { to: 'leads', view, form: one.form_id } }));
const share = (part: ReportNumber | undefined, whole: ReportNumber | undefined): Answer | null => (part && whole ? {
    value: whole.value > 0 ? (part.value / whole.value) * 100 : 0, before: part.before !== null && whole.before ? (part.before / whole.before) * 100 : null } : null);

const STEP: Record<string, string> = { visited: 'Visited', opened: 'Opened the chat', chat_opened: 'Opened the chat', wrote: 'Wrote a message', form_started: 'Started a form', form_sent: 'Sent the form', won: 'Won' };
export const stepName = (step: string): string => STEP[step] ?? step;

const time = (seconds: number): string => (seconds < 60 ? `${seconds} s` : `${seconds / 60} min`);
/** `10 s to 30 s`, `10 min or more`, `3 to 4 pages` */
export function groupName({ from, to }: VisitGroup, of: 'seconds' | 'pages'): string {
    if (of === 'seconds') return to === null ? `${time(from)} or more` : from === 0 ? `Under ${time(to)}` : `${time(from)} to ${time(to)}`;
    return to === null ? `${from} pages or more` : to - from === 1 ? `${from} ${from === 1 ? 'page' : 'pages'}` : `${from} to ${to - 1} pages`;
}

export const MEASURES: readonly Measure[] = [
    { id: 'leads', label: 'Leads', area: 'Sales', says: 'People who left a contact or sent a form.', unit: 'count', good: 'more', splits: ['none', 'time', 'stage', 'form', 'source', 'page', 'person'], target: LEADS,
        follows: split => (split === 'none' ? both() : split === 'page' ? ['page', 'form'] : split === 'stage' || split === 'person' ? ['form'] : split === 'time' ? ['page'] : []),
        read: async (ask, asked, split) => {
            switch (split) {
                case 'time': return perDay(ask, asked, 'leads');
                case 'stage': return { rows: await ask.leadsBy('stage', 'all', asked) };
                case 'form': return { rows: await ask.leadsBy('form', 'all', asked) };
                case 'person': return { rows: await ask.leadsByPerson('all', asked) };
                case 'source': return perSource(ask, asked, 'leads');
                case 'page': return list((await ask.report(asked)).pages, one => ({ id: one.page_url, label: one.page_url, full: one.page_url, value: one.leads, target: LEADS }));
                default: return total('leads')(ask, asked);
            }
        } },
    { id: 'won', label: 'Won', area: 'Sales', says: 'Leads in a stage that counts as won.', unit: 'count', good: 'more', splits: ['none', 'form', 'person'], target: WON,
        follows: split => (split === 'none' ? both() : split === 'person' ? ['form'] : []),
        read: async (ask, asked, split) => (split === 'form' ? { rows: await ask.leadsBy('form', 'won', asked) } : split === 'person' ? { rows: await ask.leadsByPerson('won', asked) } : total('won')(ask, asked)) },
    { id: 'win_rate', label: 'Won of all leads', area: 'Sales', says: 'How many of 100 leads were won.', unit: 'percent', good: 'more', splits: ['none'], target: WON, follows: both,
        read: async (ask, asked) => { const { numbers } = await ask.report(asked); return share(numbers?.won, numbers?.leads); } },
    { id: 'new_today', label: 'New leads today', area: 'Sales', says: 'Leads that came since midnight.', unit: 'count', now: true, splits: ['none'], target: NEW, follows: () => ['form'], read: async (ask, asked) => ({ value: await ask.leadsNow('new_today', asked) }) },
    { id: 'follow_ups', label: 'Follow-ups due', area: 'Sales', says: 'Leads whose next step is today or late.', unit: 'count', good: 'less', now: true, splits: ['none', 'person'], target: DUE, follows: () => ['form'],
        read: async (ask, asked, split) => (split === 'person' ? { rows: await ask.leadsByPerson('follow_up_due', asked, true) } : { value: await ask.leadsNow('follow_up_due', asked) }) },

    { id: 'chats', label: 'Chats', area: 'Chats', says: 'Visitors who wrote a message.', unit: 'count', good: 'more', splits: ['none', 'time', 'hour', 'page', 'source', 'tag'], target: INBOX, follows: split => (split === 'none' || split === 'time' || split === 'hour' || split === 'page' ? page() : []),
        read: async (ask, asked, split) => {
            switch (split) {
                case 'time': return list((await ask.report(asked)).chats_per_day, one => ({ id: one.day, label: '', value: one.count, target: { to: 'inbox', period: { kind: 'dates', from: one.day, to: one.day } } }));
                case 'hour': return list((await ask.report(asked)).busy_hours, one => ({ id: String(one.hour), label: '', value: one.count, target: INBOX }));
                case 'page': return perPage(ask, asked, one => one.chats);
                case 'source': return perSource(ask, asked, 'chats');
                case 'tag': return { rows: await ask.chatsByTag(asked) };
                default: return total('chats')(ask, asked);
            }
        } },
    { id: 'waiting_now', label: 'Waiting now', area: 'Chats', says: 'Visitors who wait for a person at this moment.', unit: 'count', good: 'less', now: true, splits: ['none'], target: WAITING, follows: none, read: async ask => ({ value: await ask.chatsNow('needs_person') }) },
    { id: 'unread', label: 'Unread chats', area: 'Chats', says: 'Chats with a message that nobody has read.', unit: 'count', good: 'less', now: true, splits: ['none'], target: UNREAD, follows: none, read: async ask => ({ value: await ask.chatsNow('unread') }) },

    { id: 'open_now', label: 'Who has the chats now', area: 'AI and team', says: 'The chats of this moment.', unit: 'count', now: true, splits: ['holder'], target: INBOX, follows: none,
        read: async ask => {
            const [ai, waiting, mine] = await Promise.all([ask.chatsNow('ai'), ask.chatsNow('needs_person'), ask.chatsNow('mine')]);
            return { rows: [{ id: 'ai', label: 'The AI', value: ai, target: WITH_AI }, { id: 'mine', label: 'You', value: mine, target: { to: 'inbox', view: 'mine' } }, { id: 'nobody', label: 'Waiting for a person', value: waiting, target: WAITING }] };
        } },
    { id: 'answered_by', label: 'Who answered', area: 'AI and team', says: 'Chats that the AI finished alone, and those that went to a person.', unit: 'count', splits: ['who'], target: INBOX, follows: page,
        read: async (ask, asked) => { const { team } = await ask.report(asked); return team ? { rows: [{ id: 'ai', label: 'Solved by the AI alone', value: team.solved_by_ai, target: WITH_AI }, { id: 'person', label: 'Handed to a person', value: team.handed_over, target: INBOX }] } : null; } },
    { id: 'ai_rate', label: 'Solved by the AI', area: 'AI and team', says: 'How many of 100 chats needed no person.', unit: 'percent', good: 'more', splits: ['none'], target: INBOX, follows: page,
        read: async (ask, asked) => { const { team } = await ask.report(asked), all = team ? team.solved_by_ai + team.handed_over : 0; return team ? { value: all ? (team.solved_by_ai / all) * 100 : 0 } : null; } },
    { id: 'solved_by_ai', label: 'Chats the AI solved', area: 'AI and team', says: 'No person was asked for and none came.', unit: 'count', good: 'more', splits: ['none'], target: WITH_AI, follows: page,
        read: async (ask, asked) => { const { team } = await ask.report(asked); return team ? { value: team.solved_by_ai } : null; } },
    { id: 'handed_over', label: 'Handed to a person', area: 'AI and team', says: 'Chats where the visitor or the AI asked for a person.', unit: 'count', good: 'less', splits: ['none'], target: INBOX, follows: page,
        read: async (ask, asked) => { const { team } = await ask.report(asked); return team ? { value: team.handed_over } : null; } },
    { id: 'first_answer', label: 'Time to the first answer', area: 'AI and team', says: 'From the hand-over to the first answer of a person, on average.', unit: 'duration', good: 'less', splits: ['none'], target: INBOX, follows: page,
        read: async (ask, asked) => { const { team } = await ask.report(asked); return team ? { value: team.first_answer_ms } : null; } },
    { id: 'unanswered', label: 'Questions the AI could not answer', area: 'AI and team', says: 'What the AI had no answer for.', unit: 'count', good: 'less', splits: ['question'], target: { to: 'knowledge' }, follows: page, column: 'Times asked', top: 5, missing: 'This server does not record the questions the AI could not answer.',
        read: async (ask, asked) => {
            const { unanswered, unanswered_total: total } = await ask.report(asked);
            return unanswered ? { rows: unanswered.map((one): Row => ({ id: one.question, label: one.question, value: one.count, target: { to: 'knowledge' } })).sort((a, b) => b.value - a.value), ...(total !== undefined && { total }) } : null;
        } },

    { id: 'visits', label: 'Visits', area: 'Website', says: 'Times somebody came to the website.', unit: 'count', good: 'more', splits: ['none', 'time', 'source', 'device', 'place'], target: ANALYTICS, follows: split => (split === 'none' || split === 'time' ? page() : []),
        read: async (ask, asked, split) => {
            switch (split) {
                case 'time': return perDay(ask, asked, 'visits');
                case 'source': return perSource(ask, asked, 'visits');
                case 'device': return list((await ask.analytics('devices', asked)).devices, one => ({ id: `${one.device}/${one.browser ?? ''}`, label: deviceName(one), value: one.visits }));
                case 'place': return list((await ask.analytics('places', asked)).places, one => ({ id: one.place, label: placeName(one.place), value: one.visits }));
                default: return site(ask, asked, 'visits');
            }
        } },
    { id: 'visitors', label: 'Visitors', area: 'Website', says: 'People who came to the website.', unit: 'count', good: 'more', splits: ['none'], target: ANALYTICS, follows: page, read: (ask, asked) => site(ask, asked, 'visitors') },
    { id: 'page_views', label: 'Page views', area: 'Website', says: 'Pages that were opened.', unit: 'count', good: 'more', splits: ['none', 'time', 'page'], target: ANALYTICS, follows: page,
        read: async (ask, asked, split) => (split === 'time' ? perDay(ask, asked, 'page_views') : split === 'page' ? perPage(ask, asked, one => one.views) : site(ask, asked, 'page_views')) },
    { id: 'chat_opened', label: 'Opened the chat', area: 'Website', says: 'Visits in which the chat window was opened.', unit: 'count', good: 'more', splits: ['none', 'time', 'page'], target: ANALYTICS, follows: page,
        read: async (ask, asked, split) => (split === 'time' ? perDay(ask, asked, 'opened_widget') : split === 'page' ? perPage(ask, asked, one => one.opened_widget) : site(ask, asked, 'opened_widget')) },
    { id: 'time_in_sight', label: 'Time in sight', area: 'Website', says: 'How long a page is really looked at, on average.', unit: 'duration', good: 'more', splits: ['page', 'none'], target: ANALYTICS, follows: page,
        read: async (ask, asked, split) => {
            const found = split === 'none' ? await site(ask, asked, 'seconds_in_sight') : await perPage(ask, asked, one => one.seconds_in_sight);
            return found && ('rows' in found ? { rows: found.rows.map(row => ({ ...row, value: row.value * 1000 })) } : { value: found.value === null ? null : found.value * 1000, before: found.before == null ? found.before : found.before * 1000 });
        } },
    { id: 'scroll', label: 'How far people scroll', area: 'Website', says: 'The part of a page that is seen, on average.', unit: 'percent', good: 'more', splits: ['page'], target: ANALYTICS, follows: page, read: (ask, asked) => perPage(ask, asked, one => one.scroll_percent) },
    { id: 'left_here', label: 'Left the website', area: 'Website', says: 'Visits that ended on this page.', unit: 'count', good: 'less', splits: ['page'], target: ANALYTICS, follows: page, read: (ask, asked) => perPage(ask, asked, one => one.left_here) },
    { id: 'way', label: 'The way of a visitor', area: 'Website', says: 'From the visit to the sale, and how many go on at each step.', unit: 'count', splits: ['step'], target: ANALYTICS, follows: none,
        // The one question that the Analytics page asks too, so both pages say the same
        read: async (ask, asked) => list((await ask.analytics('path', asked)).path, one => ({ id: one.step, label: stepName(one.step), value: one.count })) },

    { id: 'visit_length', label: 'Length of a visit', area: 'Website', says: 'How long people stay, or how many pages they open.', unit: 'count', splits: ['length', 'pages'], target: ANALYTICS, follows: none,
        read: async (ask, asked, split) => {
            const { engagement } = await ask.analytics('engagement', asked);
            return list(split === 'pages' ? engagement?.pages_in_visit : engagement?.seconds_in_visit, one => ({ id: String(one.from), label: groupName(one, split === 'pages' ? 'pages' : 'seconds'), value: one.count }));
        } },

    { id: 'form_sent', label: 'Forms sent', area: 'Forms', says: 'Forms that were filled in and sent.', unit: 'count', good: 'more', splits: ['form'], target: LEADS, follows: page, read: perField(form => form.sent) },
    { id: 'form_opened', label: 'Forms opened', area: 'Forms', says: 'Forms that were opened, sent or not.', unit: 'count', good: 'more', splits: ['form'], target: { to: 'leads', view: 'unfinished' }, follows: page, read: perField(form => form.opened, 'unfinished') },
    { id: 'form_left', label: 'Where people leave a form', area: 'Forms', says: 'The question at which people stopped.', unit: 'count', good: 'less', splits: ['field'], target: { to: 'leads', view: 'unfinished' }, follows: page,
        read: async (ask, asked) => {
            const { forms } = await ask.report(asked);
            return forms ? { rows: forms.flatMap(form => form.left_at.map((field): Row => ({ id: `${form.form_id}/${field.field_id}`, label: forms.length > 1 ? `${form.name}: ${field.label}` : field.label, value: field.count, target: { to: 'leads', view: 'unfinished', form: form.form_id } }))).sort((a, b) => b.value - a.value) } : null;
        } },
];
const known = new Map(MEASURES.map(measure => [measure.id, measure]));
export const measureOf = (id: MeasureId): Measure => known.get(id)!;
export const AREAS: readonly Area[] = ['Sales', 'Chats', 'AI and team', 'Website', 'Forms'];
