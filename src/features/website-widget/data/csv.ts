import { cellOf, leadColumns } from './leadColumns.ts';
import type { Lead, LeadForm } from './leadRecords.ts';
import { stageOf } from './leadStages.ts';

/** RFC 4180 cell. A cell that a spreadsheet would run as a formula, also after spaces, gets a ' in front. */
export function escapeCsvCell(raw: string | null | undefined): string {
    const value = raw ?? '';
    const safe = /^\s*[=+\-@]|^[\t\r]/.test(value) ? `'${value}` : value;
    return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export const csvLine = (cells: readonly (string | null | undefined)[]): string => `${cells.map(escapeCsvCell).join(',')}\r\n`;
const time = (ms: number): string => new Date(ms).toISOString();

/** Without this mark Excel reads Hindi as other letters */
export const CSV_START = '\uFEFF';

/** Writes a file part by part, so no page needs all leads at once: `CSV_START + head + rows(page 1) + rows(page 2) ...` */
export function leadsCsv(form?: LeadForm | null): { head: string; rows: (leads: readonly Lead[]) => string } {
    const columns = form ? leadColumns(form) : [];
    return {
        head: csvLine(['Name', 'Phone', 'Email', 'Company', 'Stage', 'Next follow-up', 'Created', ...columns.map(column => column.label), 'Lead ID']),
        rows: leads => leads.map(lead => csvLine([lead.name, lead.phone, lead.email, lead.company, stageOf(lead.stage, form).label, lead.next_follow_up,
            time(lead.created_at), ...columns.map(column => cellOf(lead, column)?.text), lead.id])).join(''),
    };
}
