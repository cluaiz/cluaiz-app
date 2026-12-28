import { useEffect, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { FactList } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { ChevronRight, MessageSquare, Pencil, RotateCcw, Square } from '@cluaiz/ui/icon';
import { Dialog } from '@cluaiz/ui/overlay';
import { flowsApi, type FlowRun, type RunDetail as Detail, type RunStep } from '../../../api/engine/automation';
import { errorMessage } from '../../../api/client/errors';
import { formatDuration } from '../../chat/hooks/useChatTelemetry';
import { LoadProblem } from '../listParts';
import { STEP_KINDS } from '../model/kinds';
import { RunData, type DataMode } from '../studio/RunData';
import { RunStatusBadge, when } from '../RunStatusBadge';
import { moving } from '../useFlows';
import { callerOf, startedBy } from './runFilters';
import { useChatStore } from '../../../store/chat/useChatStore';
import { openChat } from '../../chat/origins/openChat';
import { waitText } from './runColumns';

const WATCH_MS = 2_000;
/** Steps drawn at once: a loop can leave thousands of records */
const STEPS = 100;
const ended = (run: FlowRun) => run.status === 'succeeded' || run.status === 'failed' || run.status === 'cancelled';

function Step({ step, open, onOpen, onRerun }: { step: RunStep; open: boolean; onOpen: () => void; onRerun?: () => void }) {
    const [mode, setMode] = useState<DataMode>('table');
    const last = step.attempts?.at(-1), error = step.error?.message ?? last?.error?.message, tries = step.attempts?.length ?? 0;
    return <li className="border-b border-[var(--border-color)] p-xs last:border-b-0">
        <button type="button" aria-expanded={open} onClick={onOpen} className="flex min-h-10 w-full items-center gap-sm rounded-[calc(var(--radius-md)-var(--space-xs))] px-sm py-xs text-left text-sm hover:bg-[var(--state-hover)] cursor-pointer">
            <ChevronRight className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform ${open ? 'rotate-90' : ''}`} aria-hidden="true" />
            <span className="min-w-0 flex-1"><span className="block truncate font-medium text-[var(--text-primary)]">{step.id}</span>
                <span className="block truncate text-xs text-[var(--text-muted)]">{STEP_KINDS[step.kind]?.label ?? step.kind}{last?.ms !== undefined ? `, ${formatDuration(last.ms)}` : ''}{tries > 1 ? `, tried ${tries} times` : ''}</span></span>
            <RunStatusBadge status={step.status} />
        </button>
        {error && <p className="px-sm pb-sm pl-[30px] text-sm text-[var(--status-error)] [overflow-wrap:anywhere]">{error}</p>}
        {open && <div className="space-y-sm px-sm pb-sm">
            {onRerun && <Button size="sm" variant="outline" onClick={onRerun}><RotateCcw className="h-3.5 w-3.5" />Run again from here</Button>}
            {(['Input', 'Output'] as const).map(title => <div key={title} className={`flex overflow-hidden rounded-[var(--radius-md)] border border-l-0 border-[var(--border-color)] ${mode === 'json' ? 'h-64' : 'max-h-64'}`}>
                <RunData title={title} value={title === 'Input' ? step.input : step.output ?? undefined} base={title === 'Output' ? `steps.${step.id}.output` : undefined} mode={mode} onMode={setMode} />
            </div>)}
        </div>}
    </li>;
}

/** The chat a run was started from; it opens where it belongs */
function ChatLink({ chatId }: { chatId: string }) {
    const chat = useChatStore(state => state.sessions[chatId]);
    if (!chat) return <>A chat that is not here any more</>;
    return <button type="button" onClick={() => void openChat(chatId)} className="inline-flex max-w-full cursor-pointer items-center gap-xs text-left text-[var(--accent-color)] hover:underline">
        <MessageSquare size={14} aria-hidden="true" /><span className="truncate">{chat.title?.trim() || 'Untitled chat'}</span></button>;
}

/** One run: how it went, each step with what went in and came out, run it again, stop it, open its automation */
export function RunDetail({ runId, listed, placeText, busy, onOpenAutomation, onRerun, onStop, actions }: {
    runId: string; /** The run as the list has it; without it (a link to an older run) it is read here */ listed?: FlowRun;
    placeText: (run: FlowRun) => string; busy: boolean;
    onOpenAutomation?: (run: FlowRun) => void; onRerun: (run: FlowRun, step: string) => void; onStop: (run: FlowRun) => void;
    /** What this run asks the person now (Approve and Deny) */
    actions?: React.ReactNode;
}) {
    const [detail, setDetail] = useState<Detail | null>(null);
    const [error, setError] = useState('');
    const [round, setRound] = useState(0);
    const [open, setOpen] = useState<string | null>(null);
    const [count, setCount] = useState(STEPS);
    const [stopping, setStopping] = useState(false);
    const run = listed ?? detail?.run;
    useEffect(() => { setDetail(null); setOpen(null); setCount(STEPS); }, [runId]);
    useEffect(() => {
        const controller = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined;
        flowsApi.runGet(runId, controller.signal).then(answer => {
            setDetail(answer); setError('');
            if (moving(answer.run)) timer = setTimeout(() => setRound(now => now + 1), WATCH_MS);
        }).catch(reason => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
        return () => { controller.abort(); clearTimeout(timer); };
    }, [runId, listed?.status, round]);

    if (!run) return error ? <LoadProblem text={error} onAgain={() => { setError(''); setRound(round + 1); }} /> : <PageSkeleton variant="workspace" label="Reading the run" />;
    const caller = callerOf(detail?.trigger);
    const steps = detail?.steps ?? [], first = steps[0]?.id, can = ended(run) && !busy;
    return <div className="custom-scrollbar h-full space-y-lg overflow-y-auto p-md">
        <div className="space-y-sm">
            <RunStatusBadge status={run.status} />
            {run.status === 'failed' && <p role="alert" className="text-sm text-[var(--text-primary)] [overflow-wrap:anywhere]">{run.error?.step && <b>Failed at {run.error.step}: </b>}<span className="text-[var(--status-error)]">{run.error?.message ?? 'No reason was given.'}</span></p>}
            {run.waiting_for && <p className="text-sm text-[var(--text-primary)]">{waitText(run)}</p>}
            {actions}
        </div>
        <div><FactList items={[
            { label: 'Place', value: placeText(run) },
            { label: 'Started by', value: caller?.chatId ? <ChatLink chatId={caller.chatId} /> : caller?.text ?? startedBy(run.trigger?.kind) },
            { label: 'Started', value: when(run.started_at ?? run.created_at) },
            ...(run.running_ms != null ? [{ label: 'Took', value: formatDuration(run.running_ms) }] : []),
            ...(run.rerun_of ? [{ label: 'Started again', value: run.rerun_of.from_step ? `from the step ${run.rerun_of.from_step} of an earlier run` : 'from an earlier run' }] : []),
        ]} /></div>
        <div className="flex flex-wrap gap-sm">
            {ended(run) && first && <Button size="sm" variant="outline" disabled={!can} title="A new run with the same start data" onClick={() => onRerun(run, first)}><RotateCcw className="h-3.5 w-3.5" />Run again</Button>}
            {!ended(run) && run.task_id && <Button size="sm" variant="outline" disabled={busy} onClick={() => setStopping(true)}><Square className="h-3.5 w-3.5" />Stop</Button>}
            {onOpenAutomation && <Button size="sm" variant="ghost" onClick={() => onOpenAutomation(run)}><Pencil className="h-3.5 w-3.5" />Open automation</Button>}
        </div>
        <section aria-label="Steps" className="space-y-xs">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Steps</h3>
            {error ? <LoadProblem small text={error} onAgain={() => { setError(''); setRound(round + 1); }} />
                : !detail ? <p role="status" className="text-sm text-[var(--text-muted)]">Reading the steps…</p>
                : !steps.length ? <p className="text-sm text-[var(--text-muted)]">No step has begun yet.</p>
                : <ol className="list-none rounded-[var(--radius-md)] border border-[var(--border-color)] p-0">
                    {steps.slice(0, count).map((step, at) => { const key = `${step.id}/${step.place ?? ''}/${at}`; return <Step key={key} step={step} open={open === key} onOpen={() => setOpen(open === key ? null : key)} onRerun={can ? () => onRerun(run, step.id) : undefined} />; })}
                </ol>}
            {steps.length > count && <Button size="sm" variant="ghost" onClick={() => setCount(count + STEPS)}>Show {Math.min(STEPS, steps.length - count)} more of {steps.length - count} steps</Button>}
        </section>
        <Dialog open={stopping} size="sm" tone="danger" title={`Stop ${run.automation}?`} description="The step it is at is cut off. What it did already stays." onClose={() => setStopping(false)}
            actions={[{ label: 'Keep running', onClick: () => setStopping(false) }, { label: 'Stop', danger: true, onClick: () => { setStopping(false); onStop(run); } }]} />
    </div>;
}
