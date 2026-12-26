import type { FileColumn } from '@cluaiz/ui/table';
import { dayAfter } from '../leads/leadsQuery.ts';
import { missingText } from './blockText.ts';
import { measureOf, type Unit } from './measures.ts';
import { readBlock, type Ask } from './reader.ts';
import { blockTitle, splitTitle, type BlockFilters, type ReportDoc } from './reportShape.ts';

/** A report as one table: a line for each number, with the block it belongs to */
export interface FileRow { block: string; by: string; name: string; value: number | null; before: number | null; unit: string; from: string; to: string; page: string; form: string; note: string }
const UNITS: Record<Unit, string> = { count: 'number', percent: 'percent', duration: 'seconds' };
/** A spreadsheet counts with it, so it stays a number: seconds, and percent with one digit */
const plain = (value: number | null | undefined, unit: Unit): number | null => (value == null ? null : unit === 'duration' ? Math.round(value / 1000) : unit === 'percent' ? Math.round(value * 10) / 10 : value);

export const FILE_COLUMNS: FileColumn<FileRow>[] = [
    { id: 'block', label: 'Block', value: row => row.block }, { id: 'by', label: 'Split by', value: row => row.by }, { id: 'name', label: 'Name', value: row => row.name },
    { id: 'value', label: 'Value', value: row => row.value }, { id: 'before', label: 'Before', value: row => row.before }, { id: 'unit', label: 'Unit', value: row => row.unit },
    { id: 'from', label: 'From', value: row => row.from }, { id: 'to', label: 'To', value: row => row.to }, { id: 'page', label: 'Page filter', value: row => row.page }, { id: 'form', label: 'Form filter', value: row => row.form },
    { id: 'note', label: 'Note', value: row => row.note },
];
export const SHOWN_COLUMNS = ['block', 'by', 'name', 'value', 'before', 'unit', 'from', 'to', 'note'];

/** A day as `2026-12-26`, so that a table program can sort it; weeks and months keep their name */
function dateOf(id: string): string | null {
    if (/^\d{4}-\d{2}-\d{2}$/.test(id)) return id;
    const at = Number(id);
    return at > 1e11 ? `${dayAfter(at, 0)}${new Date(at).getHours() ? ` ${String(new Date(at).getHours()).padStart(2, '0')}:00` : ''}` : null;
}

/** A block that has no numbers gives one line with the reason, so that nobody takes a gap for a zero */
export async function* fileRows(ask: Ask, report: Pick<ReportDoc, 'blocks' | 'filters'>, days: { from: string; to: string }, signal: AbortSignal): AsyncGenerator<FileRow[]> {
    for (const block of report.blocks) {
        const measure = measureOf(block.measure), filters: BlockFilters = { ...report.filters, ...block.filters };
        const base = { block: blockTitle(block), by: splitTitle[block.split], name: '', value: null, before: null, unit: UNITS[measure.unit], from: measure.now ? '' : days.from, to: measure.now ? '' : days.to, page: filters.page ?? '', form: filters.form ?? '', note: '' };
        try {
            const data = await readBlock(ask, block, days, report.filters);
            signal.throwIfAborted();
            const note = [measure.now && 'right now', ...data.ignored.map(one => `counts all ${one}s`)].filter(Boolean).join(', ');
            if (!data.rows) yield [{ ...base, value: plain(data.value, data.unit), before: plain(data.before, data.unit), note }];
            else yield data.rows.length ? data.rows.map(row => ({ ...base, name: block.split === 'time' ? dateOf(row.id) ?? row.label : row.label, value: plain(row.value, data.unit), before: plain(row.before, data.unit), note })) : [{ ...base, note: 'Nothing in this time' }];
        } catch (error) {
            signal.throwIfAborted();
            yield [{ ...base, note: missingText(error).text }];
        }
    }
}
export const fileName = (name: string, { from, to }: { from: string; to: string }): string => `${name.trim().replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 60)}-${from}-to-${to}`;
