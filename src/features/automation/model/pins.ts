import type { Document } from 'yaml';
import { setValue, valueAt, type FlowPath, type FlowValue } from './flowDoc';
import { listsAlong } from './reach';

/** Pinned outputs, step id → output, kept in the App's part of the file. As n8n's pinned data, they are used only for
 * runs started in the editor: the App sends them as the run's `mocks`, so those steps give this output and do not run.
 * A trigger's run never reads `ui`, so it runs every step. */
export const PINS: FlowPath = ['ui', 'cluaiz', 'pins'];

const isObject = (value: unknown): value is FlowValue => value !== null && typeof value === 'object' && !Array.isArray(value);

export function pinsOf(flow: FlowValue | null): Record<string, unknown> {
    const stored = valueAt(flow, PINS);
    return isObject(stored) ? stored : {};
}

/** The longest output that can be pinned: the Engine reads a file of at most 1 MB, and every change reads all of it */
export const MAX_PIN = 200_000;

/** Why this step's output cannot be pinned, or null */
export function pinProblem(flow: FlowValue, path: FlowPath, output: unknown): string | null {
    const step = valueAt(flow, path), around = listsAlong(flow, path).slice(0, -1).map(list => valueAt(flow, [...list.path, list.index]));
    if (isObject(step) && step.secret_output) return 'This step\'s output is secret, so it is not kept in the file';
    if (around.some(outer => isObject(outer) && ('each' in outer || 'repeat' in outer))) return 'A step in a loop gives one output for each item, so one output cannot stand for it. Pin the loop instead.';
    const size = JSON.stringify(output)?.length ?? 0;
    return size > MAX_PIN ? `This output is too large to keep in the file (${Math.round(size / 1000)} KB; at most ${MAX_PIN / 1000} KB)` : null;
}

/** Pins a step's output, or takes its pin away (undefined); the last pin taken away takes the map away */
export function setPin(flow: FlowValue, step: string, output: unknown): (doc: Document) => void {
    const next = { ...pinsOf(flow) };
    if (output === undefined) delete next[step];
    else next[step] = output;
    return Object.keys(next).length ? setValue([...PINS, step], output) : setValue(PINS, undefined);
}

/** The pins a run of this file may use: only steps the file still has */
export function runMocks(flow: FlowValue | null, ids: Set<string>): Record<string, unknown> | undefined {
    const pins = Object.entries(pinsOf(flow)).filter(([id]) => ids.has(id));
    return pins.length ? Object.fromEntries(pins) : undefined;
}
