import { useEffect, useState } from 'react';
import { RotateCcw } from '@cluaiz/ui/icon';
import { Card, CardContent } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { flowsApi, type FlowRun, type RunDetail } from '../../api/engine/automation';
import { errorMessage } from '../../api/client/errors';
import { formatDuration } from '../chat/hooks/useChatTelemetry';
import { RunStatusBadge, when } from './RunStatusBadge';

const finished = new Set(['succeeded', 'failed', 'cancelled']);

function RunSteps({ record, busy, onRerun }: { record: FlowRun; busy: boolean; onRerun: (record: FlowRun, step: string) => void }) {
    const runId = record.run_id;
    const [detail, setDetail] = useState<RunDetail | null>(null);
    const [error, setError] = useState('');
    useEffect(() => {
        const controller = new AbortController();
        flowsApi.runGet(runId, controller.signal).then(setDetail)
            .catch(reason => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
        return () => controller.abort();
    }, [runId, record.status]);

    if (error) return <p role="alert" className="text-sm text-[var(--status-error)]">{error}</p>;
    if (!detail) return <p role="status" className="text-sm text-[var(--text-secondary)]">Reading steps…</p>;
    if (!detail.steps.length) return <p className="text-sm text-[var(--text-secondary)]">No steps recorded.</p>;
    return <ol className="space-y-1.5 border-t border-[var(--border-color)] pt-md">
        {detail.steps.map(step => {
            const last = step.attempts?.at(-1);
            return <li key={step.id} className="flex flex-wrap items-center gap-sm text-sm">
                <RunStatusBadge status={step.status} />
                <span className="font-mono text-[var(--text-primary)]">{step.id}</span>
                <span className="text-[var(--text-muted)]">{step.kind}</span>
                {last?.ms !== undefined && <span className="text-[var(--text-muted)]">{formatDuration(last.ms)}</span>}
                {(step.attempts?.length ?? 0) > 1 && <span className="text-[var(--text-muted)]">{step.attempts!.length} attempts</span>}
                {finished.has(record.status) && <Button size="sm" variant="ghost" className="ml-auto" disabled={busy}
                    title="Start a new run from this step" onClick={() => onRerun(record, step.id)}>
                    <RotateCcw className="w-3.5 h-3.5 mr-xs" /> Run from here
                </Button>}
                {last?.error?.message && <span className="w-full text-[var(--status-error)]">{last.error.message}</span>}
            </li>;
        })}
    </ol>;
}

export function RunList({ runs, busy, onRerun, onMore, loadingMore }: { runs: FlowRun[]; busy: string | null; onRerun: (record: FlowRun, step: string) => void;
    /** Adds the next older page (the Engine answers 20 runs a page); left out when every run is shown */
    onMore?: () => void; loadingMore?: boolean }) {
    const [open, setOpen] = useState<string | null>(null);
    const more = onMore && <div className="flex justify-end">
        <Button variant="outline" disabled={loadingMore} onClick={onMore}>{loadingMore ? 'Reading older runs…' : 'Show older runs'}</Button>
    </div>;
    if (!runs.length) return <div className="space-y-sm"><p className="text-base text-[var(--text-secondary)]">No runs yet.</p>{more}</div>;
    return <div className="space-y-sm">
        {runs.map(run => <Card key={run.run_id}>
            <CardContent className="space-y-md py-md">
                <button type="button" className="flex w-full flex-wrap items-center gap-md text-left cursor-pointer"
                    aria-expanded={open === run.run_id} onClick={() => setOpen(open === run.run_id ? null : run.run_id)}>
                    <RunStatusBadge status={run.status} />
                    <span className="font-medium text-[var(--text-primary)]">{run.automation}</span>
                    <span className="text-sm text-[var(--text-muted)]">{run.trigger?.kind ?? 'call'}{run.dry_run ? ' · dry run' : ''}</span>
                    <span className="ml-auto text-sm text-[var(--text-secondary)]">
                        {when(run.started_at ?? run.created_at)}
                        {run.running_ms !== undefined && ` · ${formatDuration(run.running_ms)}`}
                    </span>
                </button>
                {run.waiting_for && <p className="text-sm text-[var(--text-secondary)]">
                    Waiting for {run.waiting_for.kind}{run.waiting_for.step ? ` at ${run.waiting_for.step}` : ''}
                    {run.waiting_for.until ? ` until ${when(run.waiting_for.until)}` : ''}
                </p>}
                {run.error?.message && <p role="alert" className="text-sm text-[var(--status-error)]">{run.error.message}</p>}
                {open === run.run_id && <RunSteps record={run} busy={Boolean(busy)} onRerun={onRerun} />}
            </CardContent>
        </Card>)}
        {more}
    </div>;
}
