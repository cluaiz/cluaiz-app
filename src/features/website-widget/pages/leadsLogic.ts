import { escapeCsvCell } from '../data/csv.ts';
import { CRM_STAGES, type LeadStageId } from '../studio/stages.ts';

export { escapeCsvCell };
export type { LeadStageId };

export interface WidgetLeadRow {
    id: string;
    visitorId: string;
    sessionId: string | null;
    name: string | null;
    phone: string | null;
    email?: string | null;
    need: string | null;
    stage: LeadStageId | 'in_discussion';
    nextFollowUpAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export function normalizeLeadStage(stage: string): LeadStageId {
    if (stage === 'in_discussion') return 'discussion';
    return CRM_STAGES.some(s => s.id === stage) ? (stage as LeadStageId) : 'new';
}

export function leadStageLabel(stage: string): string {
    const id = normalizeLeadStage(stage);
    return CRM_STAGES.find(s => s.id === id)?.label ?? id;
}

export function filterLeads(
    rows: readonly WidgetLeadRow[],
    stageFilter: 'all' | LeadStageId,
    search = '',
): WidgetLeadRow[] {
    const q = search.trim().toLowerCase();
    return rows.filter(row => {
        if (stageFilter !== 'all' && normalizeLeadStage(row.stage) !== stageFilter) return false;
        if (!q) return true;
        return [row.name, row.phone, row.email, row.need, row.visitorId, leadStageLabel(row.stage)]
            .some(val => val?.toLowerCase().includes(q));
    });
}

export function buildLeadsCsv(rows: readonly WidgetLeadRow[]): string {
    const header = ['Name', 'Phone', 'Need', 'Stage', 'Next follow-up', 'Chat session ID'];
    const lines = [header.map(escapeCsvCell).join(',')];
    for (const row of rows) {
        lines.push(
            [
                row.name ?? '',
                row.phone ?? '',
                row.need ?? '',
                leadStageLabel(row.stage),
                row.nextFollowUpAt ?? '',
                row.sessionId ?? '',
            ]
                .map(escapeCsvCell)
                .join(','),
        );
    }
    return lines.join('\r\n');
}
