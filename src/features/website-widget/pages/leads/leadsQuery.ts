import type { LeadForm, LeadView, Lead } from '../../data/leadRecords.ts';
import { leadColumns } from '../../data/leadColumns.ts';
import { stagesOf } from '../../data/leadStages.ts';
import type { Filter, ListQuery, Sort } from '../../data/page.ts';

export type PageView = Extract<LeadView, 'all' | 'new_today' | 'follow_up_due' | 'mine' | 'won' | 'lost'> | 'unfinished';
export const VIEWS: readonly { id: PageView; label: string }[] = [
    { id: 'all', label: 'All' }, { id: 'new_today', label: 'New today' }, { id: 'follow_up_due', label: 'Follow-up due' }, { id: 'mine', label: 'Mine' },
    { id: 'won', label: 'Won' }, { id: 'lost', label: 'Lost' }, { id: 'unfinished', label: 'Unfinished form' },
];
/** A server that does not say which forms there are has no unfinished ones either */
export const viewsFor = (formsKnown: boolean) => VIEWS.filter(one => formsKnown || one.id !== 'unfinished');
export const ALL_FORMS = 'all';

/** What the user chose. `filters`: field, then the ids of the choices of that field. */
export interface LeadsChoice { form: string; view: PageView; search: string; filters: Record<string, string[]>; sort: Sort | null }
export const EVERY_LEAD: LeadsChoice = { form: ALL_FORMS, view: 'all', search: '', filters: {}, sort: null };

export interface FilterChoice { id: string; label: string; filter: Filter }
export interface FilterField { field: string; label: string; choices: FilterChoice[]; /** Several choices of this field are one filter */ many: boolean }

const DAY = 86_400_000;
/** The calendar day `days` from now where the user is */
export function dayAfter(now: number, days: number): string {
    const at = new Date(now);
    at.setDate(at.getDate() + days);
    return [at.getFullYear(), String(at.getMonth() + 1).padStart(2, '0'), String(at.getDate()).padStart(2, '0')].join('-');
}
/** Whole days from today to a day; below 0 it is past */
export const daysTo = (day: string, now: number): number => Math.round((Date.parse(day) - Date.parse(dayAfter(now, 0))) / DAY);

const oneOf = (field: string, values: readonly { id: string; label: string }[]): FilterChoice[] => values.map(({ id, label }) => ({ id, label, filter: { field, op: 'in', values: [id] } }));
const filled = (field: string): FilterChoice[] => [{ id: 'filled', label: 'Has an answer', filter: { field, op: 'filled', value: true } }, { id: 'empty', label: 'No answer', filter: { field, op: 'filled', value: false } }];
const days = (field: string, now: number): FilterChoice[] => [
    { id: 'past', label: 'Before today', filter: { field, op: 'range', to: dayAfter(now, -1) } },
    { id: 'today', label: 'Today', filter: { field, op: 'range', from: dayAfter(now, 0), to: dayAfter(now, 0) } },
    { id: 'week', label: 'Next 7 days', filter: { field, op: 'range', from: dayAfter(now, 0), to: dayAfter(now, 6) } },
    { id: 'month', label: 'Next 30 days', filter: { field, op: 'range', from: dayAfter(now, 0), to: dayAfter(now, 29) } },
];

/** What can be filtered. The form decides it: each of its fields gives the choices that fit its kind. Stages belong to a form, so "All leads" has none. */
export function filterFields(form: LeadForm | null, now: number): FilterField[] {
    const all: FilterField[] = [
        ...(form ? [{ field: 'stage', label: 'Stage', many: true, choices: oneOf('stage', stagesOf(form)) }] : []),
        { field: 'next_follow_up', label: 'Follow-up', many: false, choices: [...days('next_follow_up', now), { id: 'empty', label: 'Not planned', filter: { field: 'next_follow_up', op: 'filled', value: false } }] },
        { field: 'owner_user_id', label: 'Owner', many: false, choices: [{ id: 'empty', label: 'Nobody', filter: { field: 'owner_user_id', op: 'filled', value: false } }] },
        ...(form ? leadColumns(form) : []).map(({ id, label, filter, options }): FilterField => {
            if (filter === 'in') return { field: id, label, many: true, choices: oneOf(id, options.map(option => ({ id: option, label: option }))) };
            if (filter === 'is') return { field: id, label, many: false, choices: [true, false].map(value => ({ id: String(value), label: value ? 'Yes' : 'No', filter: { field: id, op: 'is', value } })) };
            return { field: id, label, many: false, choices: filter === 'range' ? [...days(id, now), filled(id)[1]] : filled(id) };
        }),
    ];
    return all.filter(one => one.choices.length > 0);
}

/** Turns one choice on or off. A field that takes one choice only changes over to the new one. */
export function toggleFilter(filters: LeadsChoice['filters'], { field, many }: Pick<FilterField, 'field' | 'many'>, id: string): LeadsChoice['filters'] {
    const now = filters[field] ?? [], next = now.includes(id) ? now.filter(one => one !== id) : many ? [...now, id] : [id];
    const { [field]: _old, ...others } = filters;
    return next.length ? { ...others, [field]: next } : others;
}

export function leadsQuery(choice: LeadsChoice, fields: readonly FilterField[]): ListQuery<LeadView> {
    const filters = fields.flatMap(({ field, many, choices }): Filter[] => {
        const chosen = choices.filter(one => choice.filters[field]?.includes(one.id));
        return many && chosen.length ? [{ field, op: 'in', values: chosen.map(one => one.id) }] : chosen.map(one => one.filter);
    });
    return { view: choice.view === 'unfinished' ? 'all' : choice.view, filters, search: choice.search, sort: choice.sort, ...(choice.form !== ALL_FORMS && { form_id: choice.form }) };
}

/** The question of one column of the board. A stage that the filter leaves out gets no column. */
export const inStage = (query: ListQuery<LeadView>, stage: string): ListQuery<LeadView> =>
    ({ ...query, filters: [...query.filters.filter(one => one.field !== 'stage'), { field: 'stage', op: 'in', values: [stage] }] });
export const boardStages = (form: LeadForm, filters: LeadsChoice['filters']) => stagesOf(form).filter(stage => !filters.stage || filters.stage.includes(stage.id));

export const isNarrowed = (choice: LeadsChoice): boolean => choice.view !== 'all' || choice.search.trim() !== '' || Object.keys(choice.filters).length > 0 || choice.sort !== null;

/** Stages the server still calls by an older name are the same stage */
export const isInStage = (lead: Pick<Lead, 'stage'>, stage: string): boolean => lead.stage === stage || (lead.stage === 'in_discussion' && stage === 'discussion');
