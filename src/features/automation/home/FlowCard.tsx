import { useEffect, useState } from 'react';
import { Card, CardDescription, CardFooter, CardMedia, CardTitle, StepChain, type StepChainStep } from '@cluaiz/ui/display';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { flowsApi, type FlowSummary } from '../../../api/engine/automation';
import { readFlow } from '../model/flowDoc';
import { flowGraph } from '../model/flowGraph';
import { TRIGGER_KINDS } from '../model/kinds';
import { ago, errorsOf } from './homeText';
import { PlaceLabel } from '../places/PlaceChooser';
import { flowId, homeOfFlow } from '../useFlows';
import { TriggerNotes } from './TriggerNotes';
import { isAgent } from './WorkflowRow';

/** Previews already read, by name and file hash: a card reads its file once per change */
const previews = new Map<string, StepChainStep[]>();
const MAX_STEPS = 5;

/** The automation's triggers and steps in order, read from its file */
function useSteps(flow: FlowSummary): StepChainStep[] | null {
    const key = `${flow.path}:${flow.name}:${flow.hash ?? ''}`;
    const [steps, setSteps] = useState(() => previews.get(key) ?? null);
    useEffect(() => {
        if (previews.has(key)) { setSteps(previews.get(key)!); return; }
        const controller = new AbortController();
        flowsApi.get({ name: flow.name }, controller.signal, homeOfFlow(flow, null)).then(file => {
            const { value } = readFlow(file.text);
            const nodes = value ? flowGraph(value).nodes : [];
            const chain: StepChainStep[] = [];
            for (const node of nodes) {
                if (node.type === 'trigger' && !chain.length) chain.push({ label: TRIGGER_KINDS[node.data.kind]?.label ?? node.data.title, tone: 'start' });
                if (node.type === 'step') chain.push({ label: node.data.title, tone: node.data.kind === 'approve' ? 'wait' : undefined });
            }
            const shown = chain.length > MAX_STEPS ? [...chain.slice(0, MAX_STEPS - 1), { label: `+${chain.length - MAX_STEPS + 1} more` }] : chain;
            previews.set(key, shown);
            setSteps(shown);
        }).catch(() => { if (!controller.signal.aborted) setSteps([]); });
        return () => controller.abort();
    }, [key, flow.name]); // eslint-disable-line react-hooks/exhaustive-deps
    return steps;
}

/** One automation as a card: its steps as a picture, name, one line, what starts it, last run and on/off */
export function FlowCard({ flow, place, busy, onOpen, onToggle }: {
    flow: FlowSummary; /** Shown when the list holds more than one place */ place?: string; busy: string | null; onOpen: (flow: FlowSummary) => void; onToggle: (flow: FlowSummary, on: boolean) => void;
}) {
    const steps = useSteps(flow);
    const errors = errorsOf(flow);
    const start = isAgent(flow) ? 'Used in chat' : TRIGGER_KINDS[flow.triggers?.[0]?.kind ?? '']?.label ?? TRIGGER_KINDS.manual.label;
    return <Card interactive padding="none" onClick={() => onOpen(flow)} aria-label={`Open ${flow.name}`} className="flex flex-col overflow-hidden">
        <CardMedia ratio="16 / 5" className="flex items-center justify-center border-b border-[var(--border-color)] bg-[var(--bg-primary)]">
            {steps === null ? null : steps.length ? <StepChain steps={steps} /> : <span className="text-xs text-[var(--text-muted)]">No steps yet</span>}
        </CardMedia>
        <div className="flex flex-1 flex-col gap-xs p-lg">
            <CardTitle className="truncate">{flow.name}</CardTitle>
            <CardDescription className="line-clamp-2">
                {errors.length ? <span className="text-[var(--status-error)]">{errors[0].message}</span> : flow.description || 'No description'}
            </CardDescription>
            {place && <PlaceLabel name={place} personal={homeOfFlow(flow, null) === null} />}
            <TriggerNotes flow={flow} busy={Boolean(busy)} onAllow={() => onToggle(flow, true)} className="mt-xs" />
        </div>
        <CardFooter className="flex items-center gap-sm border-t border-[var(--border-color)] px-lg py-sm text-xs text-[var(--text-muted)]">
            <span className="rounded-[var(--radius-full)] border border-[var(--border-color)] px-sm py-0.5 text-[var(--text-secondary)]">{start}</span>
            <span className="min-w-0 flex-1 truncate">{flow.last_run ? `Last run ${ago(flow.last_run.finished_at) || flow.last_run.status}` : 'Never run'}</span>
            <span onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
                <ToggleSwitch size="sm" aria-label={`${flow.name} on`} active={flow.enabled} loading={busy === flowId(flow)} disabled={Boolean(busy) || errors.length > 0}
                    onToggle={() => onToggle(flow, !flow.enabled)} />
            </span>
        </CardFooter>
    </Card>;
}
