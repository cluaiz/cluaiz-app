import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Lucide } from '@cluaiz/ui/icon';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Tooltip } from '@cluaiz/ui/feedback';
import { Dropdown } from '@cluaiz/ui/select';
import type { FlowRun, RunDetail, RunStep } from '../../../api/engine/automation';
import type { StepStatus } from '../canvas/canvasContext';
import { when } from '../RunStatusBadge';
import { startOrder } from './runPlayback';
import { RunData, type DataMode } from './RunData';
import { ApprovalRow, ofRun, useAutomationApprovals } from '../approvals/RunApprovals';

const HEIGHT = { closed: 36, start: 300, least: 160 };
const ms = (record?: RunStep) => record?.attempts?.reduce((sum, attempt) => sum + (attempt.ms ?? 0), 0);
const duration = (value: number) => value < 1000 ? `${Math.round(value)}ms` : `${(value / 1000).toFixed(1)}s`;

function StatusIcon({ status }: { status?: string }) {
    if (status === 'running' || status === 'waiting' || status === 'queued') return <Lucide.Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent-color)]" />;
    if (status === 'succeeded') return <Lucide.CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--status-success)]" />;
    if (status === 'failed') return <Lucide.AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--status-error)]" />;
    return <Lucide.Minus className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />;
}

const toggle = (label: string, on: boolean, onPress: () => void) =>
    <Button size="sm" variant={on ? 'secondary' : 'ghost'} aria-pressed={on} onClick={event => { event.stopPropagation(); onPress(); }}>{label}</Button>;

/**
 * The run shown, under the canvas as n8n's logs panel (`LogsPanel.vue`, `LogsOverviewPanel.vue`, `LogDetailsPanel.vue`):
 * pick a run; its result and time; each step it reached in the order they started (while a run plays, only the steps
 * it got to) with its time from the start, how long it took, its tries and rounds; the picked step's input and output
 * (`RunData`: table, JSON or schema, search, copy) with each round of a loop and the error in full. Arrow keys walk the
 * steps, a step opens its settings or runs again from it, the panel grows taller or fills the editor.
 */
export const RunLogs = memo(({ detail, runs, shownRun, statuses, titles, picked, open, onOpen, onPick, onShowRun, onOpenStep, onRerun, onClear, pinned, onPin, onMoreRuns }: {
    detail: RunDetail | null;
    runs: FlowRun[];
    /** Adds the next older page of this automation's runs to the run list; left out when every run is listed */
    onMoreRuns?: () => void;
    shownRun: string | null;
    statuses: Record<string, StepStatus>;
    titles: Record<string, string>;
    picked: string | null;
    open: boolean;
    onOpen: (open: boolean) => void;
    onPick: (id: string) => void;
    onShowRun: (id: string | null) => void;
    onOpenStep: (id: string) => void;
    onRerun: (id: string) => void;
    onClear: () => void;
    /** Steps whose output is pinned */
    pinned: Record<string, boolean>;
    /** Pins this output of a step (runs started here then use it and skip the step), or takes the pin away (undefined) */
    onPin: (id: string, output: unknown) => void;
}) => {
    const [height, setHeight] = useState(HEIGHT.start);
    const [full, setFull] = useState(false);
    const [panes, setPanes] = useState({ input: true, output: true });
    const [mode, setMode] = useState<DataMode>('table');
    const [round, setRound] = useState<number | null>(null);
    const drag = useRef<{ y: number; height: number } | null>(null);
    const order = useMemo(() => startOrder(detail?.steps ?? []).filter(id => statuses[id]), [detail, statuses]);
    const shown = picked && order.includes(picked) ? picked : order[order.length - 1] ?? null;
    const records = useMemo(() => shown ? detail?.steps.filter(step => step.id === shown) ?? [] : [], [detail, shown]);
    useEffect(() => setRound(null), [shown, detail?.run.run_id]);
    const index = round === null || round >= records.length ? records.length - 1 : round;
    const record = records[index];
    const run = detail?.run;
    const started = run?.started_at ? Date.parse(run.started_at) : null;
    const total = run?.running_ms ?? (started !== null && run?.finished_at ? Date.parse(run.finished_at) - started : undefined);
    const moving = Object.values(statuses).some(status => status === 'running' || status === 'waiting');
    // A request this run waits on (an HTTP request that writes or uses a connection or a file, a database write, an approval step): answered here, in the bar
    const approvals = useAutomationApprovals(Boolean(run) && (moving || run?.status === 'running' || run?.status === 'waiting'));
    const asked = run ? approvals.items.find(item => ofRun(item, run.run_id)) : undefined;
    const summary = !run ? '' : moving ? 'Running' : `${run.status === 'succeeded' ? 'Success' : run.status === 'failed' ? 'Failed' : run.status}${total !== undefined ? ` in ${duration(total)}` : ''}`;
    const walk = (event: KeyboardEvent) => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        event.preventDefault();
        const at = shown ? order.indexOf(shown) : -1, next = order[Math.max(0, Math.min(order.length - 1, at + (event.key === 'ArrowDown' ? 1 : -1)))];
        if (next) onPick(next);
    };
    const size = !open ? HEIGHT.closed : full ? '70vh' : height;
    const tries = record?.attempts?.length ?? 0;
    const error = record?.error?.message ? `${record.error.kind ? `${record.error.kind}: ` : ''}${record.error.message}${tries > 1 ? ` (after ${tries} tries)` : ''}` : undefined;
    return <div className="relative flex shrink-0 flex-col border-t border-[var(--border-color)] bg-[var(--bg-secondary)]" style={{ height: size }} data-run-logs>
        {open && !full && <div className="absolute inset-x-0 -top-1 z-10 h-2 cursor-row-resize" title="Drag to make the logs taller or shorter"
            onPointerDown={(event: PointerEvent<HTMLDivElement>) => { drag.current = { y: event.clientY, height }; event.currentTarget.setPointerCapture(event.pointerId); }}
            onPointerMove={event => { if (drag.current) setHeight(Math.max(HEIGHT.least, Math.min(window.innerHeight * 0.75, drag.current.height + drag.current.y - event.clientY))); }}
            onPointerUp={() => { drag.current = null; }} />}
        <div className="flex h-9 shrink-0 cursor-pointer items-center gap-2 px-3" onClick={() => onOpen(!open)}>
            <span className="text-sm font-semibold text-[var(--text-primary)]">Logs</span>
            {run && <span className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]" data-run-summary><StatusIcon status={moving ? 'running' : run.status} />{summary}</span>}
            {asked ? <div className="min-w-0 flex-1" onClick={event => event.stopPropagation()}><ApprovalRow inline item={asked} onDecide={approved => void approvals.decide(asked, approved)} /></div>
                : <span className="flex-1" />}
            {open && <div className="flex items-center gap-1.5" onClick={event => event.stopPropagation()}>
                {runs.length > 0 && <div className="shrink-0"><Dropdown size="sm" value={shownRun ?? ''} placeholder="Pick a run"
                    options={[{ value: '', label: 'No run shown' }, ...runs.map(item => ({ value: item.run_id, label: `${item.status} · ${when(item.created_at)}` }))]}
                    onChange={value => onShowRun(value || null)} /></div>}
                {onMoreRuns && <Tooltip title="Add older runs to the list"><IconButton size="xs" aria-label="Show older runs" onClick={() => onMoreRuns()}><Lucide.History /></IconButton></Tooltip>}
                {toggle('Input', panes.input, () => setPanes(now => ({ ...now, input: !now.input })))}
                {toggle('Output', panes.output, () => setPanes(now => ({ ...now, output: !now.output })))}
                {run && <Tooltip title="Clear the run from the canvas"><IconButton size="xs" aria-label="Clear the run" onClick={onClear}><Lucide.Eraser /></IconButton></Tooltip>}
                <Tooltip title={full ? 'Back to its height' : 'Make the logs tall'}>
                    <IconButton size="xs" aria-label={full ? 'Make the logs smaller' : 'Make the logs tall'} onClick={() => setFull(on => !on)}>{full ? <Lucide.Minimize2 /> : <Lucide.Maximize2 />}</IconButton></Tooltip>
            </div>}
            <IconButton size="xs" aria-label={open ? 'Close the logs' : 'Open the logs'}>{open ? <Lucide.ChevronDown /> : <Lucide.ChevronUp />}</IconButton>
        </div>
        {open && <div className="flex min-h-0 flex-1 border-t border-[var(--border-color)]">
            <ul className="custom-scrollbar w-72 shrink-0 overflow-y-auto p-1.5 outline-none" tabIndex={0} aria-label="Steps of the run" onKeyDown={walk}>
                {!run && <li className="px-2 py-1.5 text-xs text-[var(--text-muted)]">Run the automation, or pick a run, to see each step here.</li>}
                {order.map(id => {
                    const all = detail?.steps.filter(item => item.id === id) ?? [], last = all.at(-1), time = all.reduce((sum, item) => sum + (ms(item) ?? 0), 0);
                    const first = all[0]?.attempts?.[0]?.started_at, from = started !== null && first ? Date.parse(first) - started : null;
                    const retried = Math.max(0, ...all.map(item => item.attempts?.length ?? 0)) > 1;
                    return <li key={id} className="group/row relative">
                        <button type="button" onClick={() => onPick(id)} onDoubleClick={() => onOpenStep(id)}
                            className={`flex w-full items-center gap-2 rounded-[var(--radius-md)] px-2 py-1.5 text-left text-sm ${id === shown ? 'bg-[var(--state-hover)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--state-hover)]'}`}>
                            <StatusIcon status={statuses[id]} />
                            <span className="min-w-0 flex-1 truncate">{titles[id] ?? id}</span>
                            {all.length > 1 && <span className="shrink-0 rounded bg-[var(--bg-primary)] px-1 text-2xs text-[var(--text-muted)]" title={`${all.length} rounds`}>×{all.length}</span>}
                            {retried && <Lucide.RotateCcw className="h-3 w-3 shrink-0 text-[var(--status-warning)]" aria-label="tried again" />}
                            {from !== null && <span className="shrink-0 text-2xs tabular-nums text-[var(--text-muted)] group-hover/row:hidden" title="From the start of the run">+{duration(Math.max(0, from))}</span>}
                            {statuses[id] !== 'running' && last && <span className="shrink-0 text-2xs tabular-nums text-[var(--text-muted)] group-hover/row:hidden">{duration(time)}</span>}
                        </button>
                        <span className="absolute right-1 top-1/2 hidden -translate-y-1/2 items-center group-hover/row:flex">
                            <Tooltip title="Open its settings"><IconButton size="xs" aria-label={`Open ${titles[id] ?? id}`} onClick={() => onOpenStep(id)}><Lucide.SlidersHorizontal /></IconButton></Tooltip>
                            <Tooltip title="Run again from this step"><IconButton size="xs" aria-label={`Run again from ${titles[id] ?? id}`} disabled={moving} onClick={() => onRerun(id)}><Lucide.Play /></IconButton></Tooltip>
                        </span>
                    </li>;
                })}
            </ul>
            {record && statuses[record.id] !== 'running' ? <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex shrink-0 items-center gap-2 border-b border-l border-[var(--border-color)] px-3 py-1 text-xs text-[var(--text-secondary)]">
                    <StatusIcon status={record.status} />
                    <span className="font-semibold text-[var(--text-primary)]">{titles[record.id] ?? record.id}</span>
                    <span>{record.status}{ms(record) !== undefined ? ` in ${duration(ms(record)!)}` : ''}{tries > 1 ? ` · ${tries} tries` : ''}</span>
                    <Tooltip title={pinned[record.id] ? 'Unpin: runs started here run this step again' : 'Pin this output: runs started here use it and skip the step, as n8n\'s pinned data'}>
                        <IconButton size="xs" aria-label={pinned[record.id] ? 'Unpin the output' : 'Pin the output'} aria-pressed={Boolean(pinned[record.id])}
                            disabled={!pinned[record.id] && (record.status !== 'succeeded' || record.output === undefined)}
                            className={pinned[record.id] ? '!text-[var(--accent-color)]' : ''}
                            onClick={() => onPin(record.id, pinned[record.id] ? undefined : record.output)}>{pinned[record.id] ? <Lucide.PinOff /> : <Lucide.Pin />}</IconButton>
                    </Tooltip>
                    {records.length > 1 && <span className="ml-auto flex items-center gap-1">
                        <IconButton size="xs" aria-label="Round before" disabled={index === 0} onClick={() => setRound(index - 1)}><Lucide.ChevronLeft /></IconButton>
                        <span className="tabular-nums">Round {index + 1} of {records.length}</span>
                        <IconButton size="xs" aria-label="Next round" disabled={index === records.length - 1} onClick={() => setRound(index + 1)}><Lucide.ChevronRight /></IconButton>
                    </span>}
                </div>
                <div className="flex min-h-0 flex-1">
                    {panes.input && <RunData title="Input" value={record.input} mode={mode} onMode={setMode} />}
                    {panes.output && <RunData title="Output" value={record.output} error={error} base={`steps.${record.id}.output`} mode={mode} onMode={setMode} />}
                    {!panes.input && !panes.output && <p className="flex-1 border-l border-[var(--border-color)] p-3 text-xs text-[var(--text-muted)]">Turn on Input or Output above to see the data.</p>}
                </div>
            </div> : <p className="flex-1 border-l border-[var(--border-color)] p-3 text-xs text-[var(--text-muted)]">{record ? 'This step is running.' : ''}</p>}
        </div>}
    </div>;
});
