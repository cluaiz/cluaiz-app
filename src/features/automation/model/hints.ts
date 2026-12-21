import { valueAt, type FlowPath, type FlowValue } from './flowDoc';
import { stepKind } from './kinds';
import { everyStep, listsAlong, stepsBefore } from './reach';

/** A name a `${{ }}` reference can use here, and what it holds */
export interface Hint { text: string; detail: string }

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
/** A field name as a reference writes it: `.name`, or `["odd name"]` */
const field = (key: string | number) => typeof key === 'number' ? `[${key}]` : /^[A-Za-z_]\w*$/.test(key) ? `.${key}` : `[${JSON.stringify(key)}]`;
const kindOf = (value: unknown) => value === null ? 'null' : Array.isArray(value) ? `list of ${value.length}` : typeof value === 'object' ? 'object' : typeof value;
const sample = (value: unknown) => { const text = typeof value === 'string' ? value : JSON.stringify(value); return text.length > 40 ? `${text.slice(0, 40)}…` : text; };

/** What each trigger kind brings in `trigger` (docs/automation/triggers.md, webhooks.md) */
export const TRIGGER_FIELDS: Record<string, string[]> = {
    schedule: ['scheduled_for'], every: ['scheduled_for'], webhook: ['method', 'headers', 'query', 'body', 'remote'],
    poll: ['output', 'previous', 'new_items'], file: ['path', 'name', 'extension', 'size', 'event'], engine: ['event', 'data'],
    event: ['event', 'data', 'from', 'hops'], tool: ['caller', 'arguments'], manual: [], startup: [],
};

/** Fields of a value a run gave, three levels deep (a list by its first item), as n8n completes from the data it saw */
function fieldsOf(base: string, value: unknown, depth: number, out: Hint[]) {
    if (depth > 3) return;
    const entries: [string | number, unknown][] = Array.isArray(value) ? value.slice(0, 1).map((item, index) => [index, item])
        : isObject(value) ? Object.entries(value).slice(0, 40) : [];
    for (const [key, item] of entries) {
        const text = `${base}${field(key)}`;
        out.push({ text, detail: isObject(item) || Array.isArray(item) ? kindOf(item) : `${kindOf(item)} · ${sample(item)}` });
        fieldsOf(text, item, depth + 1, out);
    }
}

/** The steps a step at `at` can read, nearest list last, as the Engine checks them (`validate/graph.rs` `not_reachable`): in
 * each list around it the steps that finish before it; after a failure every top-level step; a `repeat`'s rounds also
 * that repeat (its round before). The file's own fields (no `at`) read every top-level step. */
function readable(flow: FlowValue, at: FlowPath | null): Record<string, unknown>[] {
    const top = Array.isArray(flow.steps) ? flow.steps : [];
    const along = at ? listsAlong(flow, at).filter(list => list.path[0] !== 'on') : [];
    const out = !along.length || along[0].path[0] === 'on_error' ? [...top] : [];
    along.forEach(({ steps, index, path }, depth) => {
        if (depth && path[path.length - 1] === 'repeat') out.push(valueAt(flow, path.slice(0, -1)));
        const before = stepsBefore(steps, index);
        out.push(...steps.filter((_, place) => before.has(place)));
    });
    return out.filter(isObject);
}

/** The ids of the steps the step at `at` can read */
export const readableIds = (flow: FlowValue, at: FlowPath) => new Set(readable(flow, at).map(step => step.id).filter((id): id is string => typeof id === 'string'));

/** The names loops and error steps around a place add, innermost last (`validate/graph.rs` `inner_locals`) */
function localsAround(flow: FlowValue, at: FlowPath): Hint[] {
    const out: Hint[] = [];
    for (const { path } of listsAlong(flow, at)) {
        const around = path.length > 1 ? valueAt(flow, path.slice(0, -1)) : null, part = path[path.length - 1];
        if (part === 'on_error') out.push({ text: 'error', detail: 'the error being handled' });
        else if (part === 'repeat') out.push({ text: 'round', detail: 'the round going on, from 0' });
        else if (part === 'do' && isObject(around) && 'each' in around) out.push(
            { text: typeof around.as === 'string' && around.as ? around.as : 'item', detail: 'the item of this loop' },
            { text: 'index', detail: 'the item\'s place in the list, from 0' }, { text: 'items', detail: 'the list this loop goes through' });
    }
    return out;
}

/**
 * What a `${{ }}` reference in the step at `at` can read, as the Engine reads it (`run/context.rs` `read_path`): the run's
 * inputs, the trigger's data, the record of every step that ran before (`output`, `status`, `error`, `attempts`, `ms`, `tokens`), `vars` kept with
 * `set`, the run, `now`, and inside a loop its item and `index`. Fields come from the run shown when there is one.
 */
export function expressionHints(flow: FlowValue | null, runSteps: { id: string; output?: unknown }[] | undefined, at: FlowPath | null): Hint[] {
    if (!flow) return [];
    const out: Hint[] = [
        { text: 'inputs', detail: 'What the run was started with' }, { text: 'trigger', detail: 'What the trigger brought' },
        { text: 'steps', detail: 'Each step\'s result' }, { text: 'vars', detail: 'Values kept with set' },
        { text: 'run', detail: 'The run\'s id, start time and automation' }, { text: 'now', detail: 'The time now' },
    ];
    if (isObject(flow.inputs)) for (const [name, spec] of Object.entries(flow.inputs))
        out.push({ text: `inputs${field(name)}`, detail: isObject(spec) && typeof spec.description === 'string' ? spec.description : isObject(spec) && typeof spec.type === 'string' ? spec.type : 'input' });
    for (const name of ['id', 'automation', 'started_at', 'attempt', 'webhook_url']) out.push({ text: `run.${name}`, detail: 'run' });
    // Every trigger gives `id`, `kind`, `at`, `by`; each kind its own fields (docs/automation/triggers.md, webhooks.md)
    const kinds = new Set((Array.isArray(flow.on) ? flow.on : []).filter(isObject).flatMap(trigger => Object.keys(trigger).filter(key => key in TRIGGER_FIELDS)));
    for (const name of ['id', 'kind', 'at', 'by', ...[...kinds].flatMap(kind => TRIGGER_FIELDS[kind])])
        if (!out.some(hint => hint.text === `trigger.${name}`)) out.push({ text: `trigger.${name}`, detail: 'from the trigger' });
    const runs = new Map((runSteps ?? []).map(step => [step.id, step]));
    for (const step of readable(flow, at)) {
        if (typeof step.id !== 'string') continue;
        const base = `steps${field(step.id)}`, kind = stepKind(step), seen = runs.get(step.id);
        out.push({ text: base, detail: kind ? `${kind} step` : 'step' }, { text: `${base}.output`, detail: 'its result' });
        for (const part of ['status', 'error', 'attempts', 'ms', 'tokens']) out.push({ text: `${base}.${part}`, detail: part });
        if (seen && seen.output !== undefined) fieldsOf(`${base}.output`, seen.output, 1, out);
    }
    for (const step of everyStep(flow.steps)) if (isObject(step.set)) for (const name of Object.keys(step.set))
        if (!out.some(hint => hint.text === `vars${field(name)}`)) out.push({ text: `vars${field(name)}`, detail: typeof step.id === 'string' ? `kept by ${step.id}` : 'kept by a set step' });
    if (at) for (const local of localsAround(flow, at)) if (!out.some(hint => hint.text === local.text)) out.push(local);
    return out;
}

/** The reference being written at the caret: the text after an open `${{` with no `}}` yet, or null */
export function openReference(before: string): { start: number; query: string } | null {
    const open = before.lastIndexOf('${{');
    if (open < 0 || before.lastIndexOf('}}') > open) return null;
    const raw = before.slice(open + 3);
    const query = raw.trimStart();
    if (/[\s}]/.test(query)) return null;
    return { start: before.length - query.length, query };
}

/** The names that go on from what was written, one level at a time, as an editor's member list: `st` gives `steps`,
 * `steps.` gives each step, `steps.a.` its record */
export function matchHints(hints: Hint[], query: string, limit = 12): Hint[] {
    const depth = (text: string) => text.split(/\.|\[/).length;
    const want = depth(query), lower = query.toLowerCase();
    return hints.filter(hint => hint.text !== query && hint.text.toLowerCase().startsWith(lower) && depth(hint.text) === want).slice(0, limit);
}
