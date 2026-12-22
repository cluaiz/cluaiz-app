import { useEffect, useMemo, useState } from 'react';
import { Card, CardStat, CardTitle } from '@cluaiz/ui/display';
import { EmptyState, PageSkeleton } from '@cluaiz/ui/feedback';
import { Activity } from '@cluaiz/ui/icon';
import { activityApi, type ActivityLine, type ActivityTotals } from '../../../api/engine/system';
import type { FlowRun } from '../../../api/engine/automation';
import { errorMessage } from '../../../api/client/errors';

const numberText = (value: number) => value.toLocaleString();
const seconds = (ms: number) => `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;
const time = (ts: string) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const KIND_LABEL: Record<string, string> = {
    model_call: 'Model call', tool_call: 'Tool step', file_change: 'File change', command: 'Git command',
    agent_run: 'Agent run', automation_run: 'Automation run', session_created: 'Chat made', session_deleted: 'Chat deleted',
};
/** The line's detail: the model, the automation, the tool, the file or the command */
const detail = (line: ActivityLine) => [line.model, line.automation, line.tool, line.path, line.command, line.status].filter(Boolean).join(' · ');

/** Per automation: the failed runs and the last run, from the automation run records */
function byAutomation(runs: FlowRun[]) {
    const rows = new Map<string, { failed: number; last: string }>();
    for (const run of runs) {
        const row = rows.get(run.automation) ?? { failed: 0, last: '' };
        if (run.status === 'failed') row.failed += 1;
        if (run.created_at > row.last) row.last = run.created_at;
        rows.set(run.automation, row);
    }
    return rows;
}

/**
 * What happened: the Engine's activity log (`activity.month`, `activity.day`: model calls with tokens and time,
 * tool steps, file changes, git commands, agent and automation runs, chats); failed and last runs from the run records.
 */
export function ActivityPage({ runs }: { runs: FlowRun[] }) {
    const [month, setMonth] = useState<{ month: string; totals: ActivityTotals } | null>(null);
    const [day, setDay] = useState<{ date: string; lines: ActivityLine[] } | null>(null);
    const [error, setError] = useState('');
    useEffect(() => {
        const controller = new AbortController();
        Promise.all([activityApi.month(undefined, controller.signal), activityApi.day(undefined, controller.signal)])
            .then(([m, d]) => { setMonth(m); setDay(d); })
            .catch(reason => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
        return () => controller.abort();
    }, []);
    const records = useMemo(() => byAutomation(runs), [runs]);
    const failed = runs.filter(run => run.status === 'failed').length;

    if (error) return <p role="alert" className="text-base text-[var(--status-error)]">{error}</p>;
    if (!month || !day) return <PageSkeleton variant="workspace" label="Loading activity" />;
    const t = month.totals;
    const models = Object.entries(t.models).sort((a, b) => b[1].actions - a[1].actions);
    const automations = Object.entries(t.automations).sort((a, b) => b[1].actions - a[1].actions);
    const stats = [
        { label: `Actions in ${month.month}`, value: numberText(t.actions) },
        { label: 'Model calls', value: numberText(t.kinds.model_call ?? 0) },
        { label: 'Tokens in / out', value: `${numberText(t.input_tokens)} / ${numberText(t.output_tokens)}` },
        { label: 'Automation runs', value: numberText(t.kinds.automation_run ?? 0), delta: failed ? `${failed} failed` : undefined },
    ];

    return <div className="space-y-6">
        <div className="grid grid-cols-2 gap-md lg:grid-cols-4">
            {stats.map(stat => <Card key={stat.label}><CardStat label={stat.label} value={stat.value} delta={stat.delta} trend={stat.delta ? 'down' : 'neutral'} /></Card>)}
        </div>

        <div className="grid grid-cols-1 gap-md xl:grid-cols-2">
            <Card padding="md" className="space-y-sm">
                <CardTitle className="text-base">Automations this month</CardTitle>
                {automations.length === 0 ? <p className="text-sm text-[var(--text-muted)]">No automation ran this month.</p>
                    : automations.map(([name, row]) => { const record = records.get(name); return <div key={name} className="flex items-baseline justify-between gap-md text-sm">
                        <span className="min-w-0 truncate text-[var(--text-primary)]">{name}</span>
                        <span className="shrink-0 text-[var(--text-secondary)]">{numberText(row.actions)} runs{record?.failed ? `, ${record.failed} failed` : ''} · {seconds(row.ms)}{record?.last ? ` · last ${new Date(record.last).toLocaleString()}` : ''}</span>
                    </div>; })}
            </Card>
            <Card padding="md" className="space-y-sm">
                <CardTitle className="text-base">Models this month</CardTitle>
                {models.length === 0 ? <p className="text-sm text-[var(--text-muted)]">No model calls this month.</p>
                    : models.map(([id, model]) => <div key={id} className="flex items-baseline justify-between gap-md text-sm">
                        <span className="min-w-0 truncate font-mono text-[var(--text-primary)]">{id}</span>
                        <span className="shrink-0 text-[var(--text-secondary)]">{numberText(model.actions)} calls · {numberText(model.input_tokens + model.output_tokens)} tokens · {seconds(model.ms)}</span>
                    </div>)}
            </Card>
        </div>

        <section className="space-y-sm">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">Today ({day.date}, UTC)</h2>
            {day.lines.length === 0 ? <EmptyState icon={<Activity className="h-6 w-6" />} title="Nothing recorded today" className="py-md" />
                : <Card padding="none" className="divide-y divide-[var(--border-color)]">
                    {[...day.lines].slice(-200).reverse().map((line, index) => <div key={`${line.ts}-${index}`} className="flex items-baseline gap-md px-md py-sm text-sm">
                        <span className="w-20 shrink-0 font-mono text-[var(--text-muted)]">{time(line.ts)}</span>
                        <span className="w-32 shrink-0 text-[var(--text-primary)]">{KIND_LABEL[line.kind] ?? line.kind}</span>
                        <span className="min-w-0 flex-1 truncate text-[var(--text-secondary)]" title={detail(line)}>{detail(line)}</span>
                        {(line.input_tokens || line.output_tokens) ? <span className="shrink-0 text-[var(--text-muted)]">{numberText((line.input_tokens ?? 0) + (line.output_tokens ?? 0))} tokens</span> : null}
                        {line.ms ? <span className="shrink-0 text-[var(--text-muted)]">{seconds(line.ms)}</span> : null}
                    </div>)}
                </Card>}
        </section>
    </div>;
}
