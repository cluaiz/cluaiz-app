import { valueAt, type FlowPath, type FlowValue } from './flowDoc';

/** Which steps a step can count on, as the Engine reads it (`validate/graph.rs`): those that finish before it starts */

const isObject = (value: unknown): value is FlowValue => value !== null && typeof value === 'object' && !Array.isArray(value);
const isList = (value: unknown): value is unknown[] => Array.isArray(value);

export interface InnerList { path: FlowPath; steps: unknown[] }

/** The step lists inside a step: its branches, its loop, its error steps */
export function innerLists(step: unknown): InnerList[] {
    if (!isObject(step)) return [];
    const out: InnerList[] = [];
    for (const part of ['then', 'else', 'do', 'repeat', 'default', 'on_error']) if (isList(step[part])) out.push({ path: [part], steps: step[part] });
    if (isObject(step.parallel)) for (const [name, steps] of Object.entries(step.parallel)) if (isList(steps)) out.push({ path: ['parallel', name], steps });
    if (isList(step.switch)) step.switch.forEach((branch, index) => { if (isObject(branch) && isList(branch.do)) out.push({ path: ['switch', index, 'do'], steps: branch.do }); });
    return out;
}

/** Every step of a list and of the lists inside its steps, in file order */
export const everyStep = (list: unknown): FlowValue[] => !isList(list) ? []
    : list.filter(isObject).flatMap(step => [step, ...innerLists(step).flatMap(inner => everyStep(inner.steps))]);

/** The places in a list of the steps that finish before the step at `index` starts: those it `needs`, else the one above
 * it, and all that those wait for */
export function stepsBefore(list: unknown[], index: number): Set<number> {
    const waits = (at: number) => {
        const step = list[at];
        if (!isObject(step) || !isList(step.needs)) return at > 0 ? [at - 1] : [];
        return step.needs.map(id => list.findIndex(other => isObject(other) && other.id === id)).filter(found => found >= 0);
    };
    const seen = new Set<number>(), queue = waits(index);
    while (queue.length) {
        const at = queue.pop()!;
        if (at === index || seen.has(at)) continue;
        seen.add(at);
        queue.push(...waits(at));
    }
    return seen;
}

/** The step lists a place goes through, outermost first, with the step it takes in each */
export function listsAlong(flow: FlowValue, at: FlowPath): { path: FlowPath; steps: unknown[]; index: number }[] {
    const out: { path: FlowPath; steps: unknown[]; index: number }[] = [];
    for (let end = 1; end < at.length; end += 1) {
        const path = at.slice(0, end), steps = valueAt(flow, path);
        // A `switch` is a list of branches and `loose` one of chains, not of steps
        if (isList(steps) && typeof at[end] === 'number' && path[end - 1] !== 'switch' && path[end - 1] !== 'loose') out.push({ path, steps, index: at[end] as number });
    }
    return out;
}
