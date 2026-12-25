import type { Lead, LeadForm, LeadView } from '../../data/leadRecords.ts';
import { CSV_START, leadsCsv } from '../../data/csv.ts';
import { PAGE_SIZE, type ListQuery } from '../../data/page.ts';
import type { WidgetSource } from '../../data/source.ts';

export interface Wanted { covers: (id: string) => boolean; /** null: it is not known */ count: number | null }

/** Reads every page of the question and writes the wanted leads. It ends early when all of them were found. */
export async function readCsv(source: Pick<WidgetSource, 'leads'>, query: ListQuery<LeadView>, form: LeadForm | null, wanted: Wanted, onRead: (rows: number) => void, signal: AbortSignal): Promise<{ text: string; count: number }> {
    const csv = leadsCsv(form), parts = [CSV_START, csv.head], written = new Set<string>();
    for (let cursor: string | null = null; ;) {
        const page = await source.leads({ ...query, cursor, limit: PAGE_SIZE }, signal);
        signal.throwIfAborted();
        // A lead that moved while the pages were read comes twice
        const rows = page.rows.filter((lead: Lead) => wanted.covers(lead.id) && !written.has(lead.id));
        for (const lead of rows) written.add(lead.id);
        parts.push(csv.rows(rows));
        onRead(written.size);
        if (page.nextCursor === null || page.nextCursor === cursor || written.size === wanted.count) return { text: parts.join(''), count: written.size };
        cursor = page.nextCursor;
    }
}

export const csvName = (form: LeadForm | null, day: string): string => `leads-${form ? `${form.name.trim().replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 60)}-` : ''}${day}.csv`;
