import { stepIds, type FlowPath, type FlowValue } from '../model/flowDoc';
import { runMocks } from '../model/pins';
import { innerLists, stepsBefore } from '../model/reach';

const isObject = (value: unknown): value is FlowValue => value !== null && typeof value === 'object' && !Array.isArray(value);
/** The file read from YAML is plain JSON data */
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const samePlace = (a: FlowPath, b: FlowPath) => a.length <= b.length && a.every((part, index) => String(part) === String(b[index]));

/**
 * "Run up to here", as n8n's "Execute step": a copy of the file with this step and the steps it waits for, started by hand,
 * without the file's outputs and error steps. Inside a branch or a loop the same holds for that list, and the other
 * branches are empty, so no step after or beside it runs. Steps before it give the output they gave in the run shown,
 * as n8n reuses the data its parent nodes already have, and pinned outputs win over both. A `set` runs again (it
 * costs nothing and keeps `vars`), and so does a step whose output is secret (the run shows only `***`).
 * Returns why it cannot run instead when the step is kept apart (no line reaches it).
 */
export function copyUpTo(flow: FlowValue, path: FlowPath, shown?: { id: string; status: string; output?: unknown }[]):
    { copy: FlowValue; mocks?: Record<string, unknown> } | string {
    if (path[0] !== 'steps' || !Array.isArray(flow.steps)) return 'No line reaches this step yet, so no run gets to it. Connect it first.';
    const copy: FlowValue = { ...clone(flow), on: [{ manual: {} }] };
    for (const part of ['outputs', 'on_error', 'ui']) delete copy[part];
    /** The list at the end of `rest`, cut to the step the path takes in it and those it waits for; then into that step */
    const cut = (holder: FlowValue, key: string | number, rest: FlowPath) => {
        const list = holder[key] as unknown[], index = Number(rest[0]), keep = stepsBefore(list, index).add(index), step = list[index];
        holder[key] = list.filter((_, at) => keep.has(at));
        if (rest.length < 2 || !isObject(step)) return;
        delete step.output;
        for (const inner of innerLists(step)) {
            const parent = inner.path.slice(0, -1).reduce<unknown>((at, part) => (at as Record<string | number, unknown>)[part], step) as FlowValue, last = inner.path[inner.path.length - 1];
            if (samePlace(inner.path, rest.slice(1))) cut(parent, last, rest.slice(1 + inner.path.length));
            else if (last !== 'on_error') parent[last] = [];
        }
    };
    cut(copy, 'steps', path.slice(1));
    const steps = copy.steps as unknown[], target = clone(flow.steps[Number(path[1])]);
    const again = (step: unknown) => !isObject(step) || 'set' in step || Boolean(step.secret_output) || (isObject(target) && step.id === target.id);
    const earlier = new Set(steps.flatMap(step => !again(step) ? [(step as FlowValue).id] : []));
    const reused = Object.fromEntries((shown ?? []).filter(step => earlier.has(step.id) && step.status === 'succeeded' && step.output !== undefined)
        .map(step => [step.id, step.output]));
    const mocks = { ...reused, ...runMocks(flow, stepIds(steps)) };
    return { copy, ...(Object.keys(mocks).length && { mocks }) };
}
