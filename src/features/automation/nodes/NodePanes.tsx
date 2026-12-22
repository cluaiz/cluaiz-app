import { useMemo, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Pin } from '@cluaiz/ui/icon';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import type { RunStep } from '../../../api/engine/automation';
import type { FlowPath, FlowValue } from '../model/flowDoc';
import { expressionHints, readableIds, TRIGGER_FIELDS } from '../model/hints';
import { RunData, type DataMode } from '../studio/RunData';

const Empty = ({ children }: { children: React.ReactNode }) => <div className="p-md text-xs text-[var(--text-muted)] space-y-sm">{children}</div>;
const Head = ({ title, children }: { title: string; children?: React.ReactNode }) => <div className="flex min-h-9 shrink-0 flex-wrap items-center gap-sm border-b border-[var(--border-color)] px-md py-1">
    <h3 className="text-2xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">{title}</h3>
    <span className="flex-1" />{children}
</div>;

/**
 * The left pane of a node's window, as n8n's INPUT: what the steps before this one gave in the run shown, one step at a
 * time. A field dragged from here into a setting writes its reference (`${{ steps.<id>.output.x }}`). Without a run it
 * says which names the step can read.
 */
export function NodeInput({ flow, path, runSteps, onRunUpTo }: { flow: FlowValue; path: FlowPath; runSteps?: RunStep[]; onRunUpTo?: () => void }) {
    const readable = useMemo(() => readableIds(flow, path), [flow, path]);
    const before = useMemo(() => (runSteps ?? []).filter(step => readable.has(step.id) && step.output !== undefined), [runSteps, readable]);
    const [chosen, setChosen] = useState<string | null>(null);
    const [mode, setMode] = useState<DataMode>('schema');
    const shown = before.find(step => step.id === chosen) ?? before[before.length - 1];
    const names = useMemo(() => expressionHints(flow, runSteps, path).filter(hint => !hint.text.includes('.') || /^steps\.[^.[]+$/.test(hint.text)), [flow, runSteps, path]);
    return <div className="flex h-full min-h-0 flex-col bg-[var(--bg-primary)]" aria-label="Input">
        <Head title="Input">
            {before.length > 1 && <Dropdown size="sm" aria-label="Which step's result" value={shown?.id ?? ''} options={before.map(step => ({ value: step.id, label: step.id, description: step.kind }))} onChange={setChosen} />}
        </Head>
        {shown ? <RunData title={shown.id} value={shown.output} base={`steps.${shown.id}.output`} mode={mode} onMode={setMode} />
            : <Empty>
                <p>No data yet. Run the automation{onRunUpTo ? ', or run it up to this step,' : ''} to see what comes in, then drag fields into the settings.</p>
                {onRunUpTo && <Button size="sm" variant="outline" onClick={onRunUpTo}>Run up to here</Button>}
                <p className="pt-sm">This step can read:</p>
                <ul className="space-y-0.5 font-mono text-[var(--text-secondary)]">{names.map(hint => <li key={hint.text}>{`\${{ ${hint.text} }}`} <span className="font-sans text-[var(--text-muted)]">· {hint.detail}</span></li>)}</ul>
            </Empty>}
    </div>;
}

/**
 * The right pane, as n8n's OUTPUT: this step's record in the run shown (each round of a loop), its output, the input it
 * was given and its error; its output can be pinned for test runs. A trigger says what a run reads from it.
 */
export function NodeOutput({ stepId, records, trigger, kind, triggerData, pinned, onPin }: { stepId?: string; records: RunStep[]; trigger: boolean;
    /** The trigger's kind: what a run reads from it differs by kind */
    kind?: string;
    /** What this trigger brought in the run shown, when that run started from it */
    triggerData?: Record<string, unknown>; pinned?: boolean; onPin?: () => void }) {
    const [round, setRound] = useState(0);
    const [part, setPart] = useState<'output' | 'input'>('output');
    const [mode, setMode] = useState<DataMode>('table');
    const record = records[Math.min(round, records.length - 1)];
    const fields = trigger ? ['id', 'kind', 'at', 'by', ...TRIGGER_FIELDS[kind ?? ''] ?? []] : [];
    if (trigger && triggerData) return <div className="flex h-full min-h-0 flex-col bg-[var(--bg-primary)]" aria-label="Output">
        <Head title="Output"><span className="text-2xs text-[var(--text-muted)]">From the run shown</span></Head>
        <div className="min-h-0 flex-1"><RunData title="Output" value={triggerData} base="trigger" mode={mode} onMode={setMode} /></div>
    </div>;
    if (trigger) return <div className="flex h-full min-h-0 flex-col bg-[var(--bg-primary)]" aria-label="Output">
        <Head title="Output" />
        <Empty>
            <p>A run started by this trigger reads:</p>
            <ul className="space-y-0.5 font-mono text-[var(--text-secondary)]">{fields.map(field => <li key={field}>{`\${{ trigger.${field} }}`}</li>)}</ul>
        </Empty>
    </div>;
    return <div className="flex h-full min-h-0 flex-col bg-[var(--bg-primary)]" aria-label="Output">
        <Head title="Output">
            {records.length > 1 && <Dropdown size="sm" aria-label="Which round" value={String(round)} options={records.map((_, index) => ({ value: String(index), label: `Round ${index + 1}` }))} onChange={next => setRound(Number(next))} />}
            {record && <Tabs variant="segment" size="sm" aria-label="Output or input" items={[{ id: 'output' as const, label: 'Output' }, { id: 'input' as const, label: 'Input it got' }]} value={part} onChange={setPart} overflow={false} />}
            {onPin && <Button size="sm" variant={pinned ? 'secondary' : 'outline'} onClick={onPin} title="A pinned output is used in test runs instead of running this step">
                <Pin className="h-3.5 w-3.5" />{pinned ? 'Unpin' : 'Pin'}</Button>}
        </Head>
        {record ? <>
            <p className="shrink-0 px-md pt-sm text-2xs text-[var(--text-muted)]">{record.status}
                {record.attempts?.length ? ` · ${record.attempts.length} attempt${record.attempts.length === 1 ? '' : 's'} · ${record.attempts.reduce((sum, attempt) => sum + (attempt.ms ?? 0), 0)} ms` : ''}</p>
            {part === 'output'
                ? <RunData title="Output" value={record.output} error={record.error?.message ? `${record.error.kind ? `${record.error.kind}: ` : ''}${record.error.message}` : undefined} base={stepId ? `steps.${stepId}.output` : undefined} mode={mode} onMode={setMode} />
                : <RunData title="Input" value={record.input} mode={mode} onMode={setMode} />}
        </> : <Empty><p>This step has no record in the run shown. Run the automation, or pick a run in the logs, to see what came out.</p></Empty>}
    </div>;
}
