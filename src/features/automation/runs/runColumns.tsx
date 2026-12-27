import type { DataColumn } from '@cluaiz/ui/table';
import type { FlowRun } from '../../../api/engine/automation';
import { formatDuration } from '../../chat/hooks/useChatTelemetry';
import { PlaceLabel } from '../places/PlaceChooser';
import { placeName, placeOfRun, type Place } from '../places/places';
import { RunStatusBadge, shortWhen, when } from '../RunStatusBadge';
import { startedBy } from './runFilters';

/** What a person needs to know about a run without opening it: where it failed and why, or what it waits for */
export function RunNote({ run }: { run: FlowRun }) {
    if (run.status === 'failed') return <span className="truncate" title={run.error?.message}>
        {run.error?.step && <span className="font-medium text-[var(--text-primary)]">{run.error.step}: </span>}<span className="text-[var(--status-error)]">{run.error?.message ?? 'It failed without a reason'}</span></span>;
    if (run.waiting_for) return <span className="truncate text-[var(--text-secondary)]">{waitText(run)}</span>;
    if (run.rerun_of) return <span className="truncate text-[var(--text-muted)]">Started again from an earlier run</span>;
    return <span className="text-[var(--text-muted)]">{run.dry_run ? 'Test run' : ''}</span>;
}
export function waitText(run: FlowRun): string {
    const wait = run.waiting_for;
    if (!wait) return '';
    if (wait.kind === 'approval') return `Waits for your yes: ${wait.question ?? wait.step ?? ''}`;
    return `Waits for ${wait.kind === 'event' ? 'an event' : 'the time to go on'}${wait.until ? `, until ${shortWhenAhead(wait.until)}` : ''}`;
}
const shortWhenAhead = (value: string) => new Date(value).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const started = (run: FlowRun) => <span className="truncate tabular-nums text-[var(--text-secondary)]" title={when(run.started_at ?? run.created_at)}>{shortWhen(run.started_at ?? run.created_at)}</span>;
const place = (run: FlowRun, places: Place[]) => <PlaceLabel name={placeName(run, places)} personal={placeOfRun(run, places)?.home === null} />;

export function runColumns(places: Place[] | null): DataColumn<FlowRun>[] {
    return [
        { id: 'status', label: 'Status', width: 110, render: run => <RunStatusBadge status={run.status} /> },
        { id: 'automation', label: 'Automation', width: 190, render: run => <span className="truncate font-medium text-[var(--text-primary)]" title={run.automation}>{run.automation}</span> },
        ...(places ? [{ id: 'place', label: 'Place', width: 150, render: (run: FlowRun) => place(run, places) }] : []),
        { id: 'trigger', label: 'Started by', width: 120, render: run => <span className="truncate text-[var(--text-secondary)]">{startedBy(run.trigger?.kind)}</span> },
        { id: 'started', label: 'Started', width: 130, render: started },
        { id: 'took', label: 'Took', width: 80, render: run => <span className="tabular-nums text-[var(--text-secondary)]">{run.running_ms != null ? formatDuration(run.running_ms) : ''}</span> },
        { id: 'note', label: 'What happened', width: 300, render: run => <RunNote run={run} /> },
    ];
}

/** Two lines for a narrow screen */
export function narrowRunColumns(places: Place[] | null): DataColumn<FlowRun>[] {
    return [{ id: 'run', label: 'Run', width: 300, render: run => <span className="flex min-w-0 flex-1 flex-col gap-xs">
        <span className="flex min-w-0 items-center gap-sm"><span className="min-w-0 flex-1 truncate font-medium text-[var(--text-primary)]">{run.automation}</span><RunStatusBadge status={run.status} /></span>
        <span className="flex min-w-0 items-center gap-sm text-sm">{started(run)}{run.status === 'failed' || run.waiting_for ? <span className="flex min-w-0 flex-1"><RunNote run={run} /></span> : places && place(run, places)}</span>
    </span> }];
}
