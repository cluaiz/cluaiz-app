import { STEP_KINDS, stepKind, TRIGGER_KINDS, triggerKind } from './kinds';
import { slotsOf, type SlotView } from './slots';
import { WEB_LABELS, webNode, type WebNode } from './webNodes';
import { keptLines, LOOSE, pointerOf, type KeptLine, valueAt, type FlowPath, type FlowValue, type InsertAt } from './flowDoc';

/** A source handle a step sends along: a branch of `if`/`switch`/`parallel`, a loop's body, or its error steps */
export interface Outlet { id: string; label: string; tone?: 'error' | 'loop';
    /** The step list this output starts (none for a loop's "done") */
    list?: FlowPath }

export interface StepData {
    kind: string; stepId: string; title: string; detail: string; path: FlowPath;
    /** A web and data node (`model/webNodes.ts`): its own name and icon */
    web: WebNode | null;
    /** Small facts shown under the title: retry, timeout, when, approval… */
    marks: string[];
    outlets: Outlet[];
    /** Its inputs besides the line it runs on: an agent's model, tools, data and answer (`model/slots.ts`) */
    slots: SlotView[];
    /** `each` and `repeat`: their body comes back to them */
    loops: boolean;
    /** `when: false`: the Engine skips the step (its Deactivate, as n8n's) */
    off: boolean;
    /** A `when` of its own (not `false`): turning the step off would replace it, so the toolbar does not */
    ownWhen: boolean;
    /** `return` and `fail` end the run: nothing runs after them, so they have no output (unless a `when` can skip them) */
    ends: boolean;
    /** Kept apart (`LOOSE`): no line reaches it and it does not run */
    loose?: boolean;
    [key: string]: unknown;
}
export interface TriggerData { kind: string; title: string; detail: string; path: FlowPath; off: boolean; [key: string]: unknown }

export type GraphNode =
    | { id: string; type: 'step'; data: StepData }
    | { id: string; type: 'trigger'; data: TriggerData }
    | { id: string; type: 'start'; data: { label: string } }
    | { id: string; type: 'add'; data: { at: InsertAt } };

export type EdgeKind = 'next' | 'needs' | 'branch' | 'loop' | 'error';
export interface GraphEdge {
    id: string; source: string; target: string; kind: EdgeKind;
    sourceHandle?: string; targetHandle?: string; label?: string;
    /** Where a step put on this edge goes */
    insert?: InsertAt;
    /** A `needs` edge: removing it takes this id out of that step's `needs` */
    need?: { path: FlowPath; id: string };
    /** A line the App keeps from a step no run reaches (`LINES`) */
    kept?: KeptLine;
    /** A plain or branch line into this step: removing it takes the step, and the steps after it in its list, apart
     * (`LOOSE`), as removing a line in n8n leaves the node and what follows it unreached */
    unlink?: FlowPath;
}

export interface FlowGraph {
    nodes: GraphNode[]; edges: GraphEdge[];
    /** The pointer of every step and trigger → its node, to place the Engine's problems */
    pointers: Map<string, string>;
}

/** Where a list hands on to whatever comes after it */
interface Exit { node: string; handle?: string; label?: string; insert: InsertAt;
    /** The run ends at this step (`return`, `fail`): nothing after it waits for it */
    over?: boolean }
/** The ends something can come after; all of them when the run ends at each, so a step written after them keeps its lines */
const going = (exits: Exit[]) => { const on = exits.filter(exit => !exit.over); return on.length ? on : exits; };
/** Whether the run ends at this step: not when a `when` can skip it, or its error lets the run go on */
const endsRun = (kind: string, step: FlowValue) => (kind === 'return' || kind === 'fail') && step.when === undefined && step.on_error === undefined;

const isObject = (value: unknown): value is FlowValue => value !== null && typeof value === 'object' && !Array.isArray(value);
const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const text = (value: unknown, max = 70): string => {
    const raw = typeof value === 'string' ? value : value === undefined ? '' : JSON.stringify(value);
    const flat = raw.replace(/\s+/g, ' ').trim();
    return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

/** The id the Engine gives a step without one (`format/mod.rs`: `_2`, `_on_error.0`, `parent.then.0`) */
export const generatedId = (parent: string | null, part: string, index: number) =>
    parent ? `${parent}.${part}.${index}` : part === 'steps' ? `_${index}` : `_${part}.${index}`;

function detail(kind: string, step: FlowValue): string {
    const value = step[kind];
    switch (kind) {
        case 'tool': case 'call': case 'code': case 'run': case 'emit': case 'approve': case 'fail': case 'ask': case 'agent':
            return text(value);
        case 'if': case 'return': return text(value);
        case 'each': return `${text(value, 40)} as ${typeof step.as === 'string' ? step.as : 'item'}`;
        case 'repeat': return `until ${text(step.until, 40)} · at most ${text(step.max)}`;
        case 'switch': return `${list(value).length} cases${step.default ? ' and a default' : ''}`;
        case 'parallel': return isObject(value) ? Object.keys(value).join(' · ') : '';
        case 'set': return isObject(value) ? Object.keys(value).join(', ') : '';
        case 'wait': return isObject(value) ? Object.entries(value).map(([key, item]) => `${key} ${text(item, 30)}`).join(' · ') : text(value);
        default: return '';
    }
}

function marks(step: FlowValue): string[] {
    const out: string[] = [];
    if (step.when !== undefined) out.push('when');
    if (isObject(step.retry)) out.push(`retry ×${text(step.retry.max)}`);
    if (step.timeout) out.push(`timeout ${text(step.timeout)}`);
    if (step.approve_before) out.push('asks first');
    if (step.on_error === 'continue') out.push('goes on after errors');
    if (step.secret_output) out.push('secret');
    return out;
}

function triggerDetail(kind: string, trigger: FlowValue): string {
    const value = trigger[kind];
    if (kind === 'webhook') return 'POST /v1/hooks/…';
    if (kind === 'file' && isObject(value)) return `${text(value.path, 40)}${value.glob ? ` · ${text(value.glob)}` : ''}`;
    if (kind === 'poll' && isObject(value)) return `${text(value.tool ?? value.call, 40)} · every ${text(value.every)}`;
    if (kind === 'tool' && isObject(value)) return text(value.title ?? value.description);
    return isObject(value) ? '' : text(value);
}

/** The flow as nodes and edges: triggers on top, each list top to bottom, branches side by side */
export function flowGraph(flow: FlowValue): FlowGraph {
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    const pointers = new Map<string, string>();
    /** Where each step hands on: a line that waits for a branching step starts at the ends of its branches, for a loop at "done" */
    const exitsOf = new Map<string, Exit[]>();
    const pendingNeeds: { target: string; path: FlowPath; ids: string[] }[] = [];
    /** The steps each list ends with: what a "+" at its end waits for */
    const lastOf = new Map<string, string[]>();
    let edgeCount = 0;
    const edge = (value: Omit<GraphEdge, 'id'>) => edges.push({ id: `e${edgeCount++}`, ...value });
    const join = (from: Exit[], target: string, kind: EdgeKind = 'next') => from.forEach(exit =>
        edge({ source: exit.node, target, kind: exit.handle && kind === 'next' ? 'branch' : kind, sourceHandle: exit.handle, label: exit.label,
            insert: exit.insert }));

    /** Walks a list; returns where it hands on. An empty list hands on its entry, so new steps go into it. */
    const walk = (steps: unknown[], path: FlowPath, parent: string | null, part: string, entry: Exit[]): Exit[] => {
        let previous = entry;
        let owner: string | null = null;
        /** Ends of steps the next step does not wait for (it names its own `needs`): they end the list, unless a later step needs them */
        const loose: { owner: string; exits: Exit[] }[] = [];
        const needed = new Set<string>();
        steps.forEach((raw, index) => {
            const kind = stepKind(raw);
            if (!kind || !isObject(raw)) return;
            const stepPath = [...path, index];
            const id = typeof raw.id === 'string' ? raw.id : generatedId(parent, part, index);
            const outlets: Outlet[] = [];
            const view = STEP_KINDS[kind];
            const web = kind === 'tool' ? webNode(raw.tool) : null;
            const node: GraphNode = { id, type: 'step', data: {
                kind, web, stepId: id, path: stepPath, outlets, slots: slotsOf(kind, raw), loops: kind === 'each' || kind === 'repeat', ends: endsRun(kind, raw), off: raw.when === false, loose: path[0] === LOOSE[0], ownWhen: raw.when !== undefined && raw.when !== false,
                marks: path[0] === LOOSE[0] ? ['not connected', ...marks(raw)] : marks(raw),
                title: typeof raw.name === 'string' ? raw.name : typeof raw.id === 'string' ? raw.id : view.label,
                detail: web ? WEB_LABELS[web] : detail(kind, raw),
            } };
            nodes.push(node);
            pointers.set(pointerOf(stepPath), id);
            /** `needs` written, even empty, replaces "the step above"; `needs: []` starts the step with its list (Engine `run/step.rs`) */
            const needs = Array.isArray(raw.needs) ? raw.needs.filter((need): need is string => typeof need === 'string') : null;
            // The first step starts with its list whether it says so or not
            if (needs && (index || needs.length)) {
                needs.forEach(need => needed.add(need));
                if (needs.length) pendingNeeds.push({ target: id, path: stepPath, ids: needs });
                else entry.forEach(exit => edge({ source: exit.node, target: id, kind: exit.handle ? 'branch' : 'next', sourceHandle: exit.handle, label: exit.label }));
                if (index && owner) loose.push({ owner, exits: previous });
            } else join(going(previous), id);

            const after: InsertAt = { list: path, index: index + 1 };
            const branch = (handle: string, label: string, field: FlowPath, steps: unknown, part: string, tone?: Outlet['tone']): Exit[] => {
                outlets.push({ id: handle, label, tone, list: [...stepPath, ...field] });
                const into: Exit = { node: id, handle, label, insert: { list: [...stepPath, ...field], index: 0 } };
                return walk(list(steps), [...stepPath, ...field], id, part, [into]);
            };
            let exits: Exit[] = [{ node: id, insert: after, ...(node.data.ends && { over: true }) }];
            if (kind === 'if') exits = [...branch('then', 'then', ['then'], raw.then, 'then'), ...branch('else', 'else', ['else'], raw.else, 'else')];
            else if (kind === 'switch') {
                exits = list(raw.switch).flatMap((item, at) => {
                    const name = isObject(item) && typeof item.name === 'string' ? item.name : `case ${at + 1}`;
                    return branch(`case-${at}`, name, ['switch', at, 'do'], isObject(item) ? item.do : [], `switch.${at}.do`);
                });
                exits.push(...branch('default', 'default', ['default'], raw.default, 'default'));
            } else if (kind === 'parallel' && isObject(raw.parallel)) {
                exits = Object.entries(raw.parallel).flatMap(([name, steps]) =>
                    branch(`branch-${name}`, name, ['parallel', name], steps, `parallel.${name}`));
            } else if (kind === 'each' || kind === 'repeat') {
                const field = kind === 'each' ? 'do' : 'repeat';
                const body = branch('do', kind === 'each' ? 'each item' : 'each round', [field], raw[field], field, 'loop');
                if (body.every(exit => exit.node === id)) {
                    const ghost = `add:${id}`;
                    nodes.push({ id: ghost, type: 'add', data: { at: body[0].insert } });
                    join(body, ghost);
                } else going(body).forEach(exit => edge({ source: exit.node, target: id, kind: 'loop', sourceHandle: exit.handle,
                    targetHandle: 'loop', insert: exit.insert }));
                outlets.push({ id: 'done', label: 'done' });
                exits = [{ node: id, handle: 'done', label: 'done', insert: after }];
            }
            if (Array.isArray(raw.on_error)) branch('error', 'on error', ['on_error'], raw.on_error, 'on_error', 'error');
            exitsOf.set(id, exits);
            previous = exits;
            owner = id;
        });
        // A step another one waits for is no end, also when it is the last one written
        const ends = [...owner && !needed.has(owner) ? [{ owner, exits: previous }] : [], ...loose.filter(end => !needed.has(end.owner))];
        lastOf.set(path.join('/'), ends.filter(end => end.exits.some(exit => !exit.over)).map(end => end.owner));
        return owner ? ends.flatMap(end => end.exits) : previous;
    };

    const triggers = list(flow.on);
    const entry: Exit[] = [];
    triggers.forEach((raw, index) => {
        const kind = triggerKind(raw);
        if (!kind || !isObject(raw)) return;
        const id = `trigger:${index}`;
        nodes.push({ id, type: 'trigger', data: {
            kind, path: ['on', index], off: raw.enabled === false, detail: triggerDetail(kind, raw),
            title: typeof raw.id === 'string' ? raw.id : TRIGGER_KINDS[kind].label,
        } });
        pointers.set(pointerOf(['on', index]), id);
        entry.push({ node: id, insert: { list: ['steps'], index: 0 } });
    });
    // A colon keeps these cards' ids apart from step ids (letters, digits, `_`): a step named `start` or `add` is its own card
    if (!entry.length) {
        nodes.push({ id: 'flow:start', type: 'start', data: { label: 'Started by hand' } });
        entry.push({ node: 'flow:start', insert: { list: ['steps'], index: 0 } });
    }
    const steps = list(flow.steps);
    const ends = walk(steps, ['steps'], null, 'steps', entry);
    const add: InsertAt = { list: ['steps'], index: steps.length, waits: lastOf.get('steps') };
    // A run that ends at every end (`return`, `fail`) has nothing after it, so no "+"
    const open = ends.filter(exit => !exit.over);
    if (open.length || !ends.length) nodes.push({ id: 'flow:add', type: 'add', data: { at: add } });
    join(open, 'flow:add');
    // Chains kept apart: walked with nothing before them, so no line comes in and their ends lead nowhere
    list(valueAt(flow, LOOSE)).forEach((chain, at) => walk(list(chain), [...LOOSE, at], null, `loose.${at}`, []));

    // Also with no step left in it: its last step can be taken away by its line, and drawn back in from this card
    if (Array.isArray(flow.on_error)) {
        nodes.push({ id: 'flow:failure', type: 'start', data: { label: 'When the run fails' } });
        walk(flow.on_error, ['on_error'], null, 'on_error', [{ node: 'flow:failure', insert: { list: ['on_error'], index: 0 } }]);
    }
    for (const { target, path, ids } of pendingNeeds) {
        ids.forEach(need => {
            exitsOf.get(need)?.forEach(exit => edge({ source: exit.node, target, kind: 'needs', sourceHandle: exit.handle, need: { path, id: need } }));
        });
    }
    // Lines from steps kept apart: drawn as they were made, though no run goes along them yet
    const drawn = new Map(nodes.flatMap(node => node.type === 'step' ? [[node.id, node.data] as const] : []));
    keptLines(flow).forEach(line => {
        if (!drawn.get(line.from)?.loose || !drawn.has(line.to)) return;
        const exits: Pick<Exit, 'node' | 'handle'>[] = line.handle ? [{ node: line.from, handle: line.handle }] : exitsOf.get(line.from) ?? [];
        exits.filter(exit => exit.node !== line.to && !edges.some(other => other.source === exit.node && other.target === line.to && other.sourceHandle === exit.handle)).forEach(exit =>
            edge({ source: exit.node, target: line.to, kind: 'needs', sourceHandle: exit.handle, kept: line }));
    });
    // A step the run ends at keeps its output dot only while a line leaves it
    nodes.forEach(node => { if (node.type === 'step' && node.data.ends && edges.some(line => line.source === node.id)) node.data.ends = false; });
    const stepPaths = new Map(nodes.flatMap(node => node.type === 'step' ? [[node.id, node.data.path] as const] : []));
    edges.forEach(line => { if (line.kind !== 'loop' && line.kind !== 'needs' && stepPaths.has(line.target)) line.unlink = stepPaths.get(line.target); });
    return { nodes, edges, pointers };
}

/** What the chat gets when asked about a step or trigger: the whole file as it is now, and which part is meant (the chat fences it) */
export function askContext(text: string, flow: string, node: GraphNode, lines: string | null): string {
    return askContextAll(text, flow, [{ node, lines }]);
}

/** The same for several picked steps and triggers at once (n8n's "Add N nodes to chat") */
export function askContextAll(text: string, flow: string, picked: { node: GraphNode; lines: string | null }[]): string {
    const what = picked.map(({ node, lines }) => (node.type === 'step' ? `the ${node.data.kind} step "${node.data.stepId}"` : node.type === 'trigger' ? `the ${node.data.kind} trigger` : 'the automation')
        + (lines ? ` at lines ${lines}` : '')).join(', ');
    return [`# The Cluaiz automation "${flow}" (cluaiz.automation/1). The question is about ${what}.`,
        '# To suggest a change, answer with the whole changed automation file in one yaml code block.', text.trimEnd()].join('\n');
}

export type ReviewMark = 'added' | 'changed';

/** A step's own part: the step lists inside it are left out, since their steps are compared on their own */
const ownPart = (key: string, value: unknown) =>
    key !== '' && Array.isArray(value) && value.some(item => stepKind(item)) ? 'steps' : value;
export interface Review { marks: Record<string, ReviewMark>; removed: string[] }

/** What a whole new file changes, step by step (by id; triggers by place), so the owner sees it before keeping it */
export function reviewChanges(before: FlowValue, after: FlowValue): Review {
    const steps = (flow: FlowValue) => new Map(flowGraph(flow).nodes
        .filter((node): node is Extract<GraphNode, { type: 'step' | 'trigger' }> => node.type === 'step' || node.type === 'trigger')
        .map(node => [node.id, { title: node.data.title, raw: JSON.stringify(valueAt(flow, node.data.path), ownPart) }]));
    const old = steps(before), now = steps(after);
    const marks: Record<string, ReviewMark> = {};
    for (const [id, step] of now) {
        const was = old.get(id);
        if (!was) marks[id] = 'added';
        else if (was.raw !== step.raw) marks[id] = 'changed';
    }
    return { marks, removed: [...old].filter(([id]) => !now.has(id)).map(([, step]) => step.title) };
}
