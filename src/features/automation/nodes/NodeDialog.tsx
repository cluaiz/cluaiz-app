import { useMemo, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Tooltip } from '@cluaiz/ui/feedback';
import { SchemaForm, type Schema } from '@cluaiz/ui/form';
import { Maximize2, Minimize2, Play, Settings2 } from '@cluaiz/ui/icon';
import { SplitView } from '@cluaiz/ui/layout';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dialog } from '@cluaiz/ui/overlay';
import type { FlowNodeRef, FlowProblem, FlowSummary, JsonSchema, RunStep } from '../../../api/engine/automation';
import { setValue, valueAt, type FlowPath, type FlowValue } from '../model/flowDoc';
import type { GraphNode } from '../model/flowGraph';
import { expressionHints } from '../model/hints';
import { STEP_KINDS, TRIGGER_KINDS, triggerKind } from '../model/kinds';
import { webViewOf } from '../model/webViews';
import type { FlowDocument } from '../studio/useFlowDocument';
import { resolveRef } from '../studio/useFlowCatalog';
import { ExpressionHints } from '../studio/ExpressionHints';
import { Section, YamlPart } from './fields';
import { NodeInput, NodeOutput } from './NodePanes';
import { NodeParameters } from './NodeParameters';
import { NodeSettings } from './NodeSettings';
import { NEVER, portsText } from './ports';
import type { NodeContext } from './types';

type Tab = 'parameters' | 'settings' | 'yaml';
const TABS: { id: Tab; label: string }[] = [{ id: 'parameters', label: 'Parameters' }, { id: 'settings', label: 'Settings' }, { id: 'yaml', label: 'YAML' }];
/** Flow fields drawn on the canvas or kept for the App, not in the flow's settings */
const FLOW_ELSEWHERE = ['automation', 'steps', 'on', 'on_error', 'ui', 'meta'];
/** The window's size is kept for the next node: 70% of the screen, or the whole screen */
const FULL_KEY = 'cluaiz_automation_node_window_full';
const readFull = () => { try { return localStorage.getItem(FULL_KEY) === '1'; } catch { return false; } };
const object = (value: unknown): value is FlowValue => value !== null && typeof value === 'object' && !Array.isArray(value);

/** A folder the automation already lists in `permissions.folders`, or one inside it */
const covered = (folders: unknown[], folder: string) => folders.some(item => typeof item === 'string'
    && (folder === item || folder.startsWith(`${item.replace(/[\\/]+$/, '')}/`) || folder.startsWith(`${item.replace(/[\\/]+$/, '')}\\`)));

interface Props {
    doc: FlowDocument; node: GraphNode | 'flow'; schema: JsonSchema; nodes: FlowNodeRef[]; flows: FlowSummary[] | null; current?: string;
    problems: FlowProblem[];
    /** This step's records in the run shown (one per round of a loop) */
    records: RunStep[];
    /** Every step of the run shown: the Input pane and the reference list read them */
    runSteps?: RunStep[];
    /** What the trigger of the run shown brought, with its `id`: shown in that trigger's Output */
    runTrigger?: Record<string, unknown>;
    pinned?: boolean;
    onPin?: () => void;
    onRunUpTo?: () => void;
    onClose: () => void;
}

/**
 * A node's window, as n8n's node details view (`NodeDetailsView.vue`: a dialog over the editor with INPUT, the node's
 * parameters and settings, and OUTPUT): it fills the screen, the canvas waits behind it. The middle holds the node's
 * form (Parameters), the settings every step shares (Settings) and its YAML; the sides hold the data of the run shown.
 * Every change goes into the file at once, so Ctrl+Z on the canvas takes it back. The flow's own settings use the
 * middle only.
 */
/** Whether this trigger started the run: the Engine names a trigger without an id by its kind and place in `on`
 * (`trigger/mod.rs`); a run started by hand (Run, `automations.run`) has no id, and the first trigger of its kind shows it */
function startedBy(data: Record<string, unknown>, flow: FlowValue | null, kind: string, index: number, id: unknown) {
    if (typeof data.id === 'string') return data.id === (typeof id === 'string' ? id : `${kind}_${index}`);
    const on = flow && Array.isArray(flow.on) ? flow.on : [];
    return data.kind === kind && on.findIndex(item => triggerKind(item) === kind) === index;
}

export function NodeDialog({ doc, node, schema, nodes, flows, current, problems, records, runSteps, runTrigger, pinned, onPin, onRunUpTo, onClose }: Props) {
    const [tab, setTab] = useState<Tab>('parameters');
    const [full, setFull] = useState(readFull);
    const toggleFull = () => setFull(now => { try { localStorage.setItem(FULL_KEY, now ? '0' : '1'); } catch { /* private mode: the size is not kept */ } return !now; });
    const flow = doc.value;
    const path: FlowPath = node === 'flow' ? [] : node.type === 'step' || node.type === 'trigger' ? node.data.path : [];
    const value = (path.length ? valueAt(flow, path) : flow) as FlowValue | undefined;
    const set = (field: FlowPath, next: unknown) => doc.change(setValue([...path, ...field], next), `${path.join('.')}:${field.join('.')}`);
    const hints = useMemo(() => expressionHints(flow, runSteps, path.length ? path : null), [flow, runSteps, path.join('/')]); // eslint-disable-line react-hooks/exhaustive-deps
    if (!flow || !value || (node !== 'flow' && node.type !== 'step' && node.type !== 'trigger')) return null;

    if (node === 'flow') {
        const root = { ...schema, properties: object(schema.properties) ? schema.properties : {} };
        return <Dialog open size="lg" className="flow-inspector" onClose={onClose} title={String(flow.name ?? 'Automation')} description="The automation's own settings: name, inputs, permissions, limits."
            icon={<Settings2 className="h-4 w-4" />}>
            <ExpressionHints hints={hints}>
                <SchemaForm schema={root} value={value} resolve={(part: Schema) => resolveRef(schema, part)} onChange={(name, next) => set([name], next)}
                    exclude={[...FLOW_ELSEWHERE, ...(doc.isNew ? [] : ['name'])]} />
            </ExpressionHints>
        </Dialog>;
    }

    const trigger = node.type === 'trigger';
    const kind = node.data.kind;
    // A web and data node goes by its own name; its tool form says what to install, so the Engine's "not installed" is not repeated
    const web = !trigger && kind === 'tool' ? webViewOf(value) : null;
    const view = web ?? (trigger ? TRIGGER_KINDS[kind] : STEP_KINDS[kind]);
    const Icon = view?.icon ?? Settings2;
    const shown = web ? problems.filter(problem => problem.code !== 'unknown_node') : problems;
    const ctx: NodeContext = {
        kind, trigger, value, path, flow, set, nodes, flows, current,
        edit: edit => doc.change(edit),
        setPaths: (fields, next, folder) => doc.change(file => {
            fields.forEach(field => setValue([...path, ...field], next)(file));
            const folders = valueAt(flow, ['permissions', 'folders']);
            const list = Array.isArray(folders) ? folders : [];
            if (folder && !folder.includes('${{') && !covered(list, folder)) setValue(['permissions', 'folders'], [...list, folder])(file);
        }, `${path.join('.')}:${fields[0].join('.')}`),
    };
    const stepId = node.type === 'step' ? node.data.stepId : undefined;

    const middle = <div className="flex h-full min-h-0 flex-col bg-[var(--bg-secondary)]">
        <div className="shrink-0 px-lg pt-sm"><Tabs variant="underline" size="sm" aria-label="Node sections" items={TABS} value={tab} onChange={setTab} /></div>
        {shown.length > 0 && <ul className="mx-lg mt-sm space-y-xs rounded-[var(--radius-md)] bg-[var(--status-error)]/5 px-md py-sm">
            {shown.map((problem, index) => <li key={index} className={`text-xs ${problem.severity === 'error' ? 'text-[var(--status-error)]' : 'text-[var(--status-warning)]'}`}>
                <span className="font-mono opacity-70">{problem.path.split('/').slice(path.length + 1).join('.') || problem.code}</span> {problem.message}
            </li>)}
        </ul>}
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable] px-lg py-md">
            <ExpressionHints hints={hints}>
                {tab === 'parameters' && <NodeParameters key={path.join('/')} ctx={ctx} schema={schema} />}
                {tab === 'settings' && <div className="space-y-6">
                    <NodeSettings key={path.join('/')} ctx={ctx} schema={schema} />
                    <Section title="Lines">
                        <ul className="list-disc space-y-0.5 pl-md text-xs text-[var(--text-secondary)]">{[...portsText(kind, trigger), ...NEVER].map(line => <li key={line}>{line}</li>)}</ul>
                    </Section>
                </div>}
            </ExpressionHints>
            {tab === 'yaml' && <YamlPart object value={value} height={480} onChange={next => doc.change(file => {
                // Only the fields that changed are written, so the comments on the others stay in the file
                const now = object(next) ? next : {};
                for (const key of Object.keys(value)) if (!(key in now)) setValue([...path, key], undefined)(file);
                for (const [key, item] of Object.entries(now)) if (JSON.stringify(item) !== JSON.stringify(value[key])) setValue([...path, key], item)(file);
            }, `yaml:${path.join('.')}`)}
                refuse={next => object(next) && !(kind in next) ? `The "${kind}" field must stay: it says what this ${trigger ? 'trigger' : 'step'} is`
                    : !trigger && object(next) && next.id !== value.id ? 'Rename the step on the canvas (F2 or its menu), so the steps that read it change too' : null} />}
        </div>
    </div>;

    // 70% of the screen at first, so the canvas shows around it and the window is easy to close; the button makes it whole
    return <Dialog open size={full ? 'full' : 'xl'} onClose={onClose} scrollBody={false} bodyClassName="!p-0 flex-1 min-h-0 flex"
        className={`flow-inspector ${full ? '' : 'h-[70vh] w-[70vw] max-w-[70vw]'}`}
        title={web && typeof value.name !== 'string' ? web.label : node.data.title}
        description={<>{web ? (typeof value.name === 'string' ? web.label : '') : trigger ? `Trigger · ${view?.label ?? kind}` : view?.label ?? kind}{stepId && <span className={`${web && typeof value.name !== 'string' ? '' : 'ml-sm '}font-mono`}>id: {stepId}</span>}</>}
        icon={<Icon className={`h-4 w-4 ${view?.tint ?? ''}`} />}
        headerExtra={<div className="flex items-center gap-1.5">
            {onRunUpTo && <Button size="sm" variant="outline" onClick={onRunUpTo}><Play className="h-3.5 w-3.5" />Run up to here</Button>}
            <Tooltip title={full ? 'Smaller window' : 'Whole screen'}>
                <IconButton size="sm" aria-label={full ? 'Smaller window' : 'Whole screen'} onClick={toggleFull}>{full ? <Minimize2 /> : <Maximize2 />}</IconButton>
            </Tooltip>
        </div>}>
        <div className="flex min-h-0 w-full flex-1 border-t border-[var(--border-color)]">
            {trigger
                ? <SplitView className="flex-1" defaultSize={68} minSize={40} maxSize={85} primary={middle}
                    secondary={<NodeOutput records={[]} trigger kind={kind}
                        triggerData={runTrigger && startedBy(runTrigger, flow, kind, Number(path[1]), value.id) ? runTrigger : undefined} />} />
                : <SplitView className="flex-1" defaultSize={26} minSize={12} maxSize={45}
                    primary={<NodeInput flow={flow} path={path} runSteps={runSteps} onRunUpTo={onRunUpTo} />}
                    secondary={<SplitView className="h-full" defaultSize={62} minSize={35} maxSize={85} primary={middle}
                        secondary={<NodeOutput stepId={stepId} records={records} trigger={false} pinned={pinned} onPin={onPin} />} />} />}
        </div>
    </Dialog>;
}
