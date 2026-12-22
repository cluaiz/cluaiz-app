import { Clock3, ShieldCheck } from '@cluaiz/ui/icon';
import type { FlowRun } from '../../../api/engine/automation';
import { RunList } from '../RunList';
import { ago } from '../home/homeText';
import { ApprovalRow, useAutomationApprovals } from './RunApprovals';

/** What waits for the person: requests a running automation asked the Engine to approve (an HTTP call, a database write,
 * an approval step), each with Approve and Deny; then runs whose status is waiting (a wait, an event), newest first */
export function ApprovalsPage({ runs, busy, onRerun }: { runs: FlowRun[]; busy: string | null; onRerun: (record: FlowRun, step: string) => void }) {
    const waiting = runs.filter(run => run.status === 'waiting');
    const { items, decide } = useAutomationApprovals(true);
    return <div className="space-y-lg">
        <p className="max-w-2xl text-base text-[var(--text-secondary)]">Requests a running automation asks you to approve (an HTTP call, a database write, an approval step), and runs that stopped to wait for you. Open a run to see the step it waits at.</p>
        {items.length > 0 && <section aria-label="Requests" className="space-y-sm">
            {items.map(item => <ApprovalRow key={item.id} item={item} onDecide={approved => void decide(item, approved)} />)}
        </section>}
        {waiting.length === 0 && items.length === 0
            ? <section className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-color)] p-10 text-center">
                <ShieldCheck className="mx-auto h-8 w-8 text-[var(--status-success)]" />
                <h2 className="mt-md text-lg font-semibold text-[var(--text-primary)]">Nothing waits for you</h2>
                <p className="mt-xs text-base text-[var(--text-secondary)]">When an automation reaches an approval step, an HTTP request that writes or uses a connection or a file, or a database write, it shows here.</p>
            </section>
            : waiting.length > 0 && <>
                <ul className="space-y-xs">
                    {waiting.map(run => <li key={run.run_id} className="flex items-center gap-sm text-base text-[var(--text-secondary)]">
                        <Clock3 className="h-4 w-4 text-[var(--status-warning)]" /><b className="text-[var(--text-primary)]">{run.automation}</b>
                        waits for {run.waiting_for?.kind ?? 'you'}{run.waiting_for?.step ? ` at ${run.waiting_for.step}` : ''} · since {ago(run.started_at ?? run.created_at)}
                    </li>)}
                </ul>
                <RunList runs={waiting} busy={busy} onRerun={onRerun} />
            </>}
    </div>;
}
