import { Clock3, ShieldCheck } from '../../../../packages/sdk/src/icons/animated/named';
import type { FlowRun } from '../../../api/engine/automation';
import { RunList } from '../RunList';
import { ago } from '../home/homeText';

/** Runs that wait for the person (an `approve` step, a wait, or a tool call that needs a yes), newest first */
export function ApprovalsPage({ runs, busy, onRerun }: { runs: FlowRun[]; busy: string | null; onRerun: (record: FlowRun, step: string) => void }) {
    const waiting = runs.filter(run => run.status === 'waiting');
    return <div className="space-y-lg">
        <p className="max-w-2xl text-base text-[var(--text-secondary)]">Runs that stopped to wait for you. Open one to see the step it waits at.</p>
        {waiting.length === 0
            ? <section className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-color)] p-10 text-center">
                <ShieldCheck className="mx-auto h-8 w-8 text-[var(--status-success)]" />
                <h2 className="mt-md text-lg font-semibold text-[var(--text-primary)]">Nothing waits for you</h2>
                <p className="mt-xs text-base text-[var(--text-secondary)]">When a workflow reaches an approval step, it shows here.</p>
            </section>
            : <>
                <ul className="space-y-xs">
                    {waiting.map(run => <li key={run.run_id} className="flex items-center gap-sm text-base text-[var(--text-secondary)]">
                        <Clock3 className="h-4 w-4 text-[var(--status-warning)]" /><b className="text-[var(--text-primary)]">{run.flow}</b>
                        waits for {run.waiting_for?.kind ?? 'you'}{run.waiting_for?.step ? ` at ${run.waiting_for.step}` : ''} · since {ago(run.started_at ?? run.created_at)}
                    </li>)}
                </ul>
                <RunList runs={waiting} busy={busy} onRerun={onRerun} />
            </>}
    </div>;
}
