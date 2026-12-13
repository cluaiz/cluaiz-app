import { ArrowRight, CheckCircle2, CircleAlert, Clock3, Loader2, ShieldCheck, XCircle } from '../../../../packages/sdk/src/icons/animated/named';
import type { FlowRun } from '../../../api/engine/automation';
import { formatDuration } from '../../chat/hooks/useChatTelemetry';
import { ago } from './homeText';

const ICON: Record<string, { icon: typeof CheckCircle2; tone: string }> = {
    succeeded: { icon: CheckCircle2, tone: 'text-[var(--status-success)]' },
    failed: { icon: XCircle, tone: 'text-[var(--status-error)]' },
    running: { icon: Loader2, tone: 'text-[var(--accent-color)] animate-spin' },
    queued: { icon: Loader2, tone: 'text-[var(--accent-color)] animate-spin' },
    waiting: { icon: Clock3, tone: 'text-[var(--status-warning)]' },
};

export const Panel = ({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) =>
    <section className="rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-lg">
        <div className="mb-md flex items-center justify-between gap-sm">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">{title}</h2>{action}
        </div>
        {children}
    </section>;

/** The last few runs of any workflow: how each went, when, and how long it took */
export function RecentRuns({ runs, onAll }: { runs: FlowRun[]; onAll: () => void }) {
    const latest = [...runs].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 5);
    return <Panel title="Recent runs" action={runs.length > 0 && <button type="button" onClick={onAll}
        className="inline-flex items-center gap-xs text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer">View all <ArrowRight className="h-3 w-3" /></button>}>
        {latest.length === 0
            ? <p className="py-lg text-center text-sm text-[var(--text-muted)]">No runs yet. Press Run on a workflow to see it here.</p>
            : <ul className="space-y-xs">
                {latest.map(run => {
                    const look = ICON[run.status] ?? { icon: CircleAlert, tone: 'text-[var(--text-muted)]' };
                    return <li key={run.run_id} className="flex items-center gap-md rounded-[var(--radius-lg)] px-sm py-sm hover:bg-[var(--bg-tertiary)]/40">
                        <look.icon className={`h-4 w-4 shrink-0 ${look.tone}`} />
                        <div className="min-w-0 flex-1">
                            <div className="truncate text-base text-[var(--text-primary)]">{run.flow}</div>
                            <div className="truncate text-sm text-[var(--text-muted)]">
                                {run.status === 'failed' && run.error?.message ? run.error.message : `${ago(run.created_at)}${run.running_ms ? ` · ${formatDuration(run.running_ms)}` : ''}`}
                            </div>
                        </div>
                    </li>;
                })}
            </ul>}
    </Panel>;
}

/** Whether anything needs the person: workflows with problems, runs waiting for an approval, failures today */
export function Health({ problems, waiting, failedToday }: { problems: number; waiting: number; failedToday: number }) {
    const rows = [
        { ok: true, text: 'Engine connected' },
        { ok: problems === 0, text: problems ? `${problems} workflow${problems > 1 ? 's' : ''} with problems` : 'No workflow problems' },
        { ok: waiting === 0, text: waiting ? `${waiting} run${waiting > 1 ? 's' : ''} waiting for you` : 'Nothing waiting for approval' },
        { ok: failedToday === 0, text: failedToday ? `${failedToday} failed today` : 'No failures today' },
    ];
    const allGood = rows.every(row => row.ok);
    return <Panel title="Health">
        <div className="flex items-center gap-lg">
            <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-4 ${allGood ? 'border-[var(--status-success)]/70 text-[var(--status-success)]' : 'border-[var(--status-warning)]/70 text-[var(--status-warning)]'}`}>
                {allGood ? <ShieldCheck className="h-6 w-6" /> : <CircleAlert className="h-6 w-6" />}
            </span>
            <ul className="space-y-1.5">
                {rows.map(row => <li key={row.text} className="flex items-center gap-sm text-sm text-[var(--text-secondary)]">
                    {row.ok ? <CheckCircle2 className="h-3.5 w-3.5 text-[var(--status-success)]" /> : <CircleAlert className="h-3.5 w-3.5 text-[var(--status-warning)]" />}{row.text}
                </li>)}
            </ul>
        </div>
    </Panel>;
}
