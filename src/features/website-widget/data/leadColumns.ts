import type { Answer } from './chatRecords.ts';
import type { FormField, Lead, LeadForm } from './leadRecords.ts';

export type Draw = 'text' | 'long_text' | 'email' | 'phone' | 'chip' | 'date' | 'yes_no';
/** Which filter control fits: `Filter` of page.ts has the matching `op` */
export type FilterBy = 'starts' | 'in' | 'range' | 'is' | 'filled';

interface KindRule { draw: Draw; sort: boolean; filter: FilterBy }
const TEXT: KindRule = { draw: 'text', sort: true, filter: 'starts' };
const KINDS = new Map<string, KindRule>([
    ['text', TEXT],
    ['email', { draw: 'email', sort: true, filter: 'starts' }],
    ['phone', { draw: 'phone', sort: false, filter: 'starts' }],
    ['textarea', { draw: 'long_text', sort: false, filter: 'filled' }],
    ['select', { draw: 'chip', sort: true, filter: 'in' }],
    ['date', { draw: 'date', sort: true, filter: 'range' }],
    ['checkbox', { draw: 'yes_no', sort: true, filter: 'is' }],
]);
export const kindRule = (kind: string): KindRule => KINDS.get(kind) ?? TEXT;

export interface LeadColumn extends KindRule {
    /** The field name for `Filter` and `Sort` */
    id: string;
    field_id: string;
    label: string;
    options: string[];
    /** Taken out of the form; it is kept because old leads have an answer */
    earlier: boolean;
}

function column(field: FormField, earlier: boolean): LeadColumn {
    return { ...kindRule(field.kind), id: `answers.${field.id}`, field_id: field.id, label: field.label, options: field.options ?? [], earlier };
}

/** One column for each field of the form, in the form's order, then the fields that were taken out */
export function leadColumns(form: Pick<LeadForm, 'fields' | 'earlier_fields'>): LeadColumn[] {
    const present = new Set(form.fields.map(field => field.id));
    return [...form.fields.map(field => column(field, false)),
        ...(form.earlier_fields ?? []).filter(field => !present.has(field.id)).map(field => column(field, true))];
}

export function answerText(value: Answer['value'] | undefined): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    return Array.isArray(value) ? value.join(', ') : String(value);
}

export interface Cell {
    text: string;
    draw: Draw;
    value: Answer['value'];
    /** The question as the visitor saw it, when it has another wording today */
    askedAs?: string;
}

/** null: the visitor gave no answer. An answer is drawn by the kind it was given with. */
export function cellOf(lead: Pick<Lead, 'answers'>, of: Pick<LeadColumn, 'field_id' | 'label'>): Cell | null {
    const answer = lead.answers.find(one => one.field_id === of.field_id);
    if (!answer || answerText(answer.value) === '') return null;
    return { text: answerText(answer.value), draw: kindRule(answer.kind).draw, value: answer.value, ...(answer.label !== of.label && { askedAs: answer.label }) };
}
