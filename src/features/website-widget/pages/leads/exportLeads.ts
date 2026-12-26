import type { ExportScope, FileColumn } from '@cluaiz/ui/table';
import { answerText, cellOf, leadColumns } from '../../data/leadColumns.ts';
import type { Lead, LeadForm, LeadView } from '../../data/leadRecords.ts';
import { stageOf } from '../../data/leadStages.ts';
import type { ListQuery } from '../../data/page.ts';
import type { WidgetSource } from '../../data/source.ts';
import { visitorName } from '../../data/visitorName.ts';
import { formName, ownerText } from './leadsText.ts';

/** The server gives at most this many rows for one question */
const AT_ONCE = 500;
export interface Wanted { covers: (id: string) => boolean; /** null: it is not known */ count: number | null }

/** Reads every page of the question and gives the wanted leads. It ends early when all of them were found. */
export async function* readLeads(source: Pick<WidgetSource, 'leads'>, query: ListQuery<LeadView>, wanted: Wanted, signal: AbortSignal): AsyncGenerator<Lead[]> {
    const given = new Set<string>();
    for (let cursor: string | null = null; ;) {
        const page = await source.leads({ ...query, cursor, limit: AT_ONCE }, signal);
        signal.throwIfAborted();
        // A lead that moved while the pages were read comes twice
        const rows = page.rows.filter(lead => wanted.covers(lead.id) && !given.has(lead.id));
        for (const lead of rows) given.add(lead.id);
        yield rows;
        if (page.nextCursor === null || page.nextCursor === cursor || given.size === wanted.count) return;
        cursor = page.nextCursor;
    }
}

export const scopeOf = (source: Pick<WidgetSource, 'leads'>, id: string, label: string, query: ListQuery<LeadView>, wanted: Wanted): ExportScope<Lead> =>
    ({ id, label, count: wanted.count, rows: signal => readLeads(source, query, wanted, signal) });

/** Everything that is known about a lead. The ids are those of the table, so "as in the table" finds them. */
export function fileColumns(form: LeadForm | null, forms: readonly LeadForm[], me: string | null, formsKnown: boolean): FileColumn<Lead>[] {
    const formOf = (lead: Lead) => form ?? forms.find(one => one.id === lead.form_id) ?? null, answers = form ? leadColumns(form) : [], named = new Set(answers.map(column => column.label));
    const own = (label: string) => (named.has(label) ? `${label} (lead)` : label);
    return [
        // As in the table: who left only a phone number is called by it
        { id: 'name', label: own('Name'), value: lead => visitorName(lead).text }, { id: 'stage', label: own('Stage'), value: lead => stageOf(lead.stage, formOf(lead)).label },
        ...answers.map((column): FileColumn<Lead> => ({ id: column.id, label: column.label, value: lead => cellOf(lead, column)?.text })),
        // Without one form the questions differ from lead to lead, so they stand together in one cell
        ...(form ? [] : [{ id: 'answers', label: 'Answers', value: (lead: Lead) => lead.answers.filter(one => answerText(one.value)).map(one => `${one.label || one.field_id}: ${answerText(one.value)}`).join('\n') }]),
        { id: 'form_id', label: own('Form'), value: lead => (lead.form_id ? formName(forms, lead.form_id, formsKnown) : 'From the chat') },
        { id: 'phone', label: own('Phone'), value: lead => lead.phone }, { id: 'email', label: own('Email'), value: lead => lead.email }, { id: 'company', label: own('Company'), value: lead => lead.company },
        { id: 'next_follow_up', label: own('Follow-up'), value: lead => lead.next_follow_up }, { id: 'owner_user_id', label: own('Owner'), value: lead => ownerText(lead.owner_user_id, me) },
        { id: 'tags', label: own('Tags'), value: lead => lead.tags.join(', ') }, { id: 'stage_reason', label: own('Reason'), value: lead => lead.stage_reason },
        { id: 'created_at', label: own('Came in'), value: lead => new Date(lead.created_at) }, { id: 'last_activity_at', label: own('Last activity'), value: lead => new Date(lead.last_activity_at) },
        { id: 'id', label: 'Lead ID', value: lead => lead.id },
    ];
}

/** Without the ending: the format is chosen later */
export const exportName = (form: LeadForm | null, day: string): string => `leads-${form ? `${form.name.trim().replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 60)}-` : ''}${day}`;
