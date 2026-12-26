import type { ReactNode } from 'react';
import { Badge } from '@cluaiz/ui/display';
import type { DataColumn } from '@cluaiz/ui/table';
import { cellOf, leadColumns, type LeadColumn } from '../../data/leadColumns.ts';
import type { FormAttempt, Lead, LeadForm } from '../../data/leadRecords.ts';
import { stageOf } from '../../data/leadStages.ts';
import { visitorName } from '../../data/visitorName.ts';
import { ago, dayText } from '../inbox/inboxText.ts';
import { followText, formName, ownerText, stageTone } from './leadsText.ts';

/** Nothing is there: a dash that is not read as a value */
const NONE = <span className="text-[var(--text-secondary)]" aria-label="Not given">-</span>;
const WIDTH: Partial<Record<LeadColumn['draw'], number>> = { yes_no: 130, date: 130, chip: 130, phone: 160, email: 200, long_text: 260 };

export const leadName = (lead: Lead) => visitorName(lead);
export function StageBadge({ id, form }: { id: string; form: LeadForm | null }) {
    const stage = stageOf(id, form);
    return <Badge tone={stageTone(stage, form)} dot>{stage.label}</Badge>;
}
export function FollowUp({ day, now }: { day: string | null; now: number }) {
    if (!day) return NONE;
    const { text, tone } = followText(day, now);
    return tone ? <Badge tone={tone}>{text}</Badge> : <>{text}</>;
}

/** The answer to one question of the form, drawn by the kind it was given with */
export function answerNode(lead: Pick<Lead, 'answers'>, column: Pick<LeadColumn, 'field_id' | 'label'>): ReactNode {
    const cell = cellOf(lead, column);
    if (!cell) return null;
    if (cell.draw === 'yes_no') return <Badge variant="outline">{cell.text}</Badge>;
    return cell.draw === 'date' ? dayText(cell.text) : cell.text;
}

/** The questions of a form that are not already in the column "Name" */
export const ownColumns = (form: LeadForm): LeadColumn[] => leadColumns(form).filter(column => column.field_id !== form.name_field_id);
const columnOf = (column: LeadColumn): DataColumn<Lead> => ({
    id: column.id, label: column.label, width: WIDTH[column.draw] ?? 160, sortable: column.sort, title: column.earlier ? `${column.label}: not asked any more` : column.label,
    render: lead => { const answer = cellOf(lead, column); return answer ? <span title={column.draw === 'long_text' ? answer.text : undefined}>{answerNode(lead, column)}</span> : NONE; },
});

/** `byTime`: the leads of some days were asked for, so "Came in" stands beside the name, where it is in sight. The form decides the columns: name and stage, then its own questions, then what every lead has, and last the questions that are not asked any more */
export function tableColumns(form: LeadForm | null, forms: readonly LeadForm[], me: string | null, now: number, formsKnown = true, byTime = false): DataColumn<Lead>[] {
    const formOf = (lead: Lead) => form ?? forms.find(one => one.id === lead.form_id) ?? null;
    const own = form ? ownColumns(form) : [], has = (draw: string) => own.some(column => column.draw === draw);
    const text = (id: 'phone' | 'email', label: string, width: number): DataColumn<Lead> => ({ id, label, width, sortable: id === 'email', render: lead => lead[id] ?? NONE });
    const came: DataColumn<Lead> = { id: 'created_at', label: 'Came in', width: 130, sortable: true, render: lead => ago(lead.created_at, now) };
    return [
        { id: 'name', label: 'Name', width: 190, minWidth: 120, sortable: true, render: lead => leadName(lead).text },
        ...(byTime ? [came] : []),
        { id: 'stage', label: 'Stage', width: 140, sortable: true, render: lead => <StageBadge id={lead.stage} form={formOf(lead)} /> },
        ...own.filter(column => !column.earlier).map(columnOf),
        ...(form ? [] : [{ id: 'form_id', label: 'Form', width: 160, sortable: true, render: (lead: Lead) => (lead.form_id ? formName(forms, lead.form_id, formsKnown) : 'From the chat') }]),
        ...(has('phone') ? [] : [text('phone', 'Phone', 160)]),
        ...(has('email') ? [] : [text('email', 'Email', 200)]),
        { id: 'next_follow_up', label: 'Follow-up', width: 130, sortable: true, render: lead => <FollowUp day={lead.next_follow_up} now={now} /> },
        { id: 'owner_user_id', label: 'Owner', width: 130, render: lead => (lead.owner_user_id ? ownerText(lead.owner_user_id, me) : NONE) },
        ...(byTime ? [] : [came]),
        { id: 'last_activity_at', label: 'Last activity', width: 130, sortable: true, render: lead => ago(lead.last_activity_at, now) },
        ...own.filter(column => column.earlier).map(columnOf),
    ];
}

/** A form that was not sent has no stage and no owner */
export function attemptColumns(forms: readonly LeadForm[], now: number): DataColumn<FormAttempt>[] {
    return [
        { id: 'visitor', label: 'Visitor', width: 190, render: row => visitorName(row).text },
        { id: 'form_id', label: 'Form', width: 180, render: row => formName(forms, row.form_id, true) },
        { id: 'last_field_label', label: 'Stopped at', width: 200, render: row => row.last_field_label ?? 'Did not start' },
        { id: 'updated_at', label: 'When', width: 130, render: row => ago(row.updated_at, now) },
    ];
}

/** Two lines for a phone: who, then the first two answers. `cameAt`: the present time, when the leads of some days were asked for; then the second line says when each came. */
export function narrowColumns(form: LeadForm | null, forms: readonly LeadForm[], cameAt: number | null = null): DataColumn<Lead>[] {
    const about = (lead: Lead): ReactNode[] => {
        const from = form ?? forms.find(one => one.id === lead.form_id);
        const own = from ? ownColumns(from).filter(column => column.draw !== 'phone' && column.draw !== 'yes_no').map(column => answerNode(lead, column)).filter(Boolean) : [];
        return own.length ? own.slice(0, 2).flatMap((one, i) => (i ? [', ', <span key={i}>{one}</span>] : [<span key={i}>{one}</span>])) : [lead.phone ?? lead.email ?? 'From the chat'];
    };
    return [
        { id: 'name', label: 'Lead', width: 200, render: lead => <><span className="block truncate text-base">{leadName(lead).text}</span><span className="block truncate font-normal text-[var(--text-secondary)]">{cameAt !== null && `Came in ${ago(lead.created_at, cameAt)}, `}{about(lead)}</span></> },
        { id: 'stage', label: 'Stage', width: 120, align: 'end', render: lead => <StageBadge id={lead.stage} form={form ?? forms.find(one => one.id === lead.form_id) ?? null} /> },
    ];
}
export const narrowAttempts = (forms: readonly LeadForm[], now: number): DataColumn<FormAttempt>[] => {
    const [visitor, form, stopped, when] = attemptColumns(forms, now);
    return [{ ...visitor, width: 220, render: (row, at) => <><span className="block truncate text-base">{visitor.render(row, at)}</span><span className="block truncate font-normal text-[var(--text-secondary)]">{form.render(row, at)}: {stopped.render(row, at)}</span></> }, { ...when, width: 90, align: 'end' }];
};
