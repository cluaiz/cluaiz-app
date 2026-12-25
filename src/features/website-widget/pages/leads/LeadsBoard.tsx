import { useMemo } from 'react';
import { Button } from '@cluaiz/ui/button';
import { DataBoard, type BoardColumn } from '@cluaiz/ui/table';
import type { Lead, LeadForm, Stage } from '../../data/leadRecords.ts';
import { StageBadge, answerNode, leadName, ownColumns } from './leadCells';
import { followText, ownerText } from './leadsText.ts';
import type { LeadList } from './useLeads.ts';

/** One column for each stage of the form, each with its own pages */
export function LeadsBoard({ form, stages, lists, version, counts, me, now, openId, onOpen, onMove }: {
    form: LeadForm; stages: readonly Stage[]; lists: ReadonlyMap<string, LeadList>; version: number; counts: Record<string, number>; me: string | null; now: number; openId: string | null;
    onOpen: (lead: Lead) => void; onMove?: (lead: Lead, to: string, from: string) => void;
}) {
    const own = useMemo(() => ownColumns(form).filter(column => column.draw !== 'phone' && column.draw !== 'yes_no').slice(0, 2), [form]);
    const columns = useMemo(() => stages.map((stage): BoardColumn<Lead> => {
        const list = lists.get(stage.id), state = list?.state();
        return {
            id: stage.id, label: stage.label, heading: <StageBadge id={stage.id} form={form} />, total: counts[stage.id] ?? state?.total ?? null, count: state?.count ?? 0,
            getItem: index => list?.row(index), onNeedItems: list && ((start, end) => list.want(start, end - 1)), loading: !state || state.phase === 'loading',
            error: state?.error && <>These leads could not be read. <Button size="sm" variant="outline" className="mt-sm" onClick={() => list!.start()}>Try again</Button></>,
        };
    }), [stages, lists, version, counts, form]); // eslint-disable-line react-hooks/exhaustive-deps
    return <DataBoard<Lead> aria-label="Leads by stage" columns={columns} itemKey={lead => lead.id} itemLabel={lead => leadName(lead).text} activeKey={openId} onItemOpen={onOpen} onMove={onMove} emptyText="No leads in this stage"
        renderItem={lead => {
            const answers = own.map(column => answerNode(lead, column)).filter(Boolean), follow = lead.next_follow_up ? followText(lead.next_follow_up, now) : null;
            return <>
                <b className="block truncate text-base font-medium text-[var(--text-primary)]">{leadName(lead).text}</b>
                <span className="block truncate">{answers.length ? answers.map((one, at) => <span key={at}>{at > 0 && ', '}{one}</span>) : lead.phone ?? lead.email ?? ''}</span>
                <span className="mt-xs flex justify-between gap-sm text-xs text-[var(--text-muted)]"><span className="truncate">{ownerText(lead.owner_user_id, me)}</span>
                    {follow && <span className={`shrink-0 ${follow.tone === 'danger' ? 'text-[var(--status-error)]' : ''}`}>{follow.text}</span>}</span>
            </>;
        }} />;
}
