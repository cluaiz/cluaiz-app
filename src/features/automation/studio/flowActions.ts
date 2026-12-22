import { isMap, isScalar, type Document } from 'yaml';
import { copyWithIds, forgetSteps, keptLines, setLines, type KeptLine, freshId, ID_PATTERN, insertStep, LOOSE, moveAt, moveSteps, type StepFix, readFlow, removeAt, renameId, setStepId, setValue, stepIds, toYaml, valueAt, type FlowPath, type FlowValue, type InsertAt } from '../model/flowDoc';
import { flowGraph, type FlowGraph, type GraphEdge, type GraphNode } from '../model/flowGraph';
import { readableIds } from '../model/hints';
import { STEP_KINDS, TRIGGER_KINDS } from '../model/kinds';
import type { PaletteItem } from './NodePalette';
import { fillBefore, needsBefore, presetSteps } from '../model/presets';
import { copiedNotes, NOTE_PREFIX, notesOf, pasteNotes, splitNoteIds } from '../model/notes';

type Edit = (doc: Document) => void;
const all = (...edits: Edit[]): Edit => doc => edits.forEach(edit => edit(doc));
const isObject = (value: unknown): value is FlowValue => value !== null && typeof value === 'object' && !Array.isArray(value);
const pathOf = (node?: GraphNode) => node && (node.type === 'step' || node.type === 'trigger') ? node.data.path : null;

/** A new step or trigger from the palette, with an id no other step has */
export function paletteValue(item: Exclude<PaletteItem, { type: 'data' | 'answer' }>, flow: FlowValue): { trigger: boolean; value: FlowValue; more?: FlowValue[] } {
    if (item.type === 'trigger') return { trigger: true, value: structuredClone(TRIGGER_KINDS[item.kind].template) };
    const used = stepIds(flow);
    // A preset: one or a few steps in a row, the first one drawn where it is put and the others after it
    if (item.type === 'preset') { const [value, ...more] = presetSteps(item.preset, used); return { trigger: false, value, more }; }
    if (item.type === 'step') return { trigger: false, value: { id: freshId(item.kind, used), ...structuredClone(STEP_KINDS[item.kind].template) } };
    const name = item.node.ref.split(/[/.:]/).filter(Boolean).pop() ?? item.node.step;
    return { trigger: false, value: { id: freshId(name, used), [item.node.step]: item.node.ref, with: {} } };
}

/** Where a picked step goes: the "+" pressed (not one of an input, which takes no step), else after the selected step, else at the end */
export function insertPlace(target: InsertAt | null, selected: GraphNode | undefined, flow: FlowValue): InsertAt {
    if (target && !target.slot) return target;
    const path = selected?.type === 'step' ? selected.data.path : null;
    if (path) return { list: path.slice(0, -1), index: Number(path[path.length - 1]) + 1 };
    return { list: ['steps'], index: Array.isArray(flow.steps) ? flow.steps.length : 0 };
}

const lengthAt = (flow: FlowValue, list: FlowPath) => { const items = valueAt(flow, list); return Array.isArray(items) ? items.length : 0; };

/**
 * Where a step that waits for this node goes (a line from it let go on empty canvas): the end of its list, waiting for
 * it with `needs`, so no other line changes. A trigger's line gives a step that starts with the list (`needs: []`).
 */
export function placeAfter(graph: FlowGraph, flow: FlowValue, sourceId: string, handle: string | null, pin: { x: number; y: number }): InsertAt | null {
    const source = graph.nodes.find(node => node.id === sourceId);
    if (source?.id === 'flow:failure') return { list: ['on_error'], index: lengthAt(flow, ['on_error']), after: sourceId, pin };
    if (source?.type === 'trigger' || source?.type === 'start') return { list: ['steps'], index: lengthAt(flow, ['steps']), after: sourceId, pin };
    if (source?.type !== 'step') return null;
    if (handle && handle !== 'done') {
        // A branch output (then, else, a case, a loop's body, on error): the end of that branch's list, starting with it
        const branch = source.data.outlets.find(outlet => outlet.id === handle)?.list;
        return branch ? { list: branch, index: lengthAt(flow, branch), after: sourceId, handle, pin } : null;
    }
    const list = source.data.path.slice(0, -1);
    return { list, index: lengthAt(flow, list), after: sourceId, pin };
}

export function addItem(at: InsertAt, item: { trigger: boolean; value: FlowValue; more?: FlowValue[] }, flow: FlowValue, graph: FlowGraph): Edit {
    if (item.trigger) return all(insertStep({ list: ['on'], index: Array.isArray(flow.on) ? flow.on.length : 0 }, item.value), listSecrets(item.value, flow));
    const used = stepIds(flow), edits: Edit[] = [];
    const steps = [item.value, ...item.more ?? []];
    steps.forEach(step => used.add(String(step.id)));
    const needs = waitFor(at, flow, graph, used, edits);
    // A preset that reads the step before it gets what is there to read (the trigger's data at the start of the flow)
    const [first, ...rest] = needsBefore(steps) ? fillBefore(steps, readFrom(at, flow, graph, used, edits)?.ref ?? null) : steps;
    const reads = readsBefore(first, at, flow, graph, used, edits);
    if (reads) first.with = reads;
    return all(...edits, insertStep({ list: at.list, index: at.index }, needs ? { id: first.id, needs, ...first } : first),
        ...rest.map((step, index) => insertStep({ list: at.list, index: at.index + 1 + index }, step)));
}

/** The Engine reads only the secrets an automation lists (`secrets`): a new node that names one (`env:NAME`, as the
 * webhook's) lists it, so the file stays valid */
function listSecrets(value: FlowValue, flow: FlowValue): Edit {
    const listed = Array.isArray(flow.secrets) ? flow.secrets : [];
    const named = [...new Set([...JSON.stringify(value).matchAll(/"env:([A-Za-z0-9_]+)"/g)].map(match => match[1]))].filter(name => !listed.includes(name));
    return named.length ? setValue(['secrets'], [...listed, ...named]) : () => undefined;
}

/** A new model step reads what the step before it gave (what the trigger brought, as the first step): the line in n8n carries
 * that data by itself, here the step names it in `with`, and its Data input shows it. A step no run reaches reads nothing. */
function readsBefore(step: FlowValue, at: InsertAt, flow: FlowValue, graph: FlowGraph, used: Set<string>, edits: Edit[]): FlowValue | null {
    if (!('ask' in step || 'agent' in step) || step.with !== undefined || at.list[0] === LOOSE[0]) return null;
    const from = readFrom(at.waits?.length && !at.after ? { ...at, after: at.waits[0] } : at, flow, graph, used, edits);
    if (from) return { [from.name]: `\${{ ${from.ref} }}` };
    const brings = (Array.isArray(flow.on) ? flow.on : []).filter(isObject).some(trigger => !('manual' in trigger || 'startup' in trigger));
    return brings && at.list[0] === 'steps' ? { trigger: '${{ trigger }}' } : null;
}

/** What a new step can read where it goes: the step it joins from, else the one above it. As the first step of an inner list the
 * step around it has not finished (`validate/graph.rs` refuses it): in a loop's body the item, in error steps the error,
 * else what that step itself waits for. */
function readFrom(at: InsertAt, flow: FlowValue, graph: FlowGraph, used: Set<string>, edits: Edit[]): { name: string; ref: string } | null {
    const steps = graph.nodes.filter((node): node is StepNode => node.type === 'step');
    const result = (node: StepNode) => { const id = ensureId(node, flow, used, edits)!; return { name: id, ref: `steps.${id}.output` }; };
    const source = at.after ? graph.nodes.find(node => node.id === at.after) : undefined;
    if (!at.handle) {
        const node = source?.type === 'step' ? source : source ? undefined : above(graph, [...at.list, at.index]);
        if (node) return result(node);
    }
    for (let list = at.list; ;) {
        const part = list[list.length - 1];
        if (part === 'on_error') return { name: 'error', ref: 'error' };
        const around = steps.filter(node => node.data.path.length < list.length && node.data.path.every((key, index) => list[index] === key))
            .sort((one, other) => other.data.path.length - one.data.path.length)[0];
        if (!around) return null;
        if (part === 'do' && around.data.kind === 'each') {
            const named = valueAt(flow, [...around.data.path, 'as']), item = typeof named === 'string' && named ? named : 'item';
            return { name: item, ref: item };
        }
        const [first] = waitsFor(graph, flow, around.data.path), before = steps.find(node => node.id === first);
        if (before) return result(before);
        list = around.data.path.slice(0, -1);
    }
}

/** The `needs` of a step put at this place: nothing right after the step it waits for (the Engine reads no `needs` so);
 * from a branch output the branch's first step needs nothing and a later one starts with the branch (`needs: []`) */
function waitFor(at: InsertAt, flow: FlowValue, graph: FlowGraph, used: Set<string>, edits: Edit[]): string[] | undefined {
    if (at.handle) return at.index > 0 ? [] : undefined;
    if (at.waits?.length) {
        const upper = above(graph, [...at.list, at.index]);
        if (at.waits.length === 1 && at.waits[0] === upper?.id) return undefined;
        return at.waits.map(id => { const node = graph.nodes.find(item => item.id === id); return node ? ensureId(node, flow, used, edits) : null; }).filter((id): id is string => Boolean(id));
    }
    const source = at.after ? graph.nodes.find(node => node.id === at.after) : undefined;
    const last = above(graph, [...at.list, at.index]);
    if (!source || (last && last.id === source.id)) return undefined;
    const key = source.type === 'step' ? ensureId(source, flow, used, edits) : null;
    return plainNeeds(key ? [key] : [], [...at.list, at.index], last?.id);
}

/** A step's id as written, writing one first when the Engine made it from its place */
const writtenIds = new WeakMap<Edit[], Map<string, string>>();
function ensureId(node: GraphNode, flow: FlowValue, used: Set<string>, edits: Edit[]): string | null {
    if (node.type !== 'step') return null;
    const step = valueAt(flow, node.data.path);
    if (isObject(step) && typeof step.id === 'string') return step.id;
    // Asked twice in one change (the line and a preset's reference), the step gets one id
    const made = writtenIds.get(edits) ?? new Map<string, string>();
    writtenIds.set(edits, made);
    if (made.has(node.id)) return made.get(node.id)!;
    const id = freshId(node.data.kind, used);
    used.add(id);
    made.set(node.id, id);
    // What the App keeps under the old name (place, pinned output, group) follows it
    edits.push(renameId(node.data.path, node.id, id));
    return id;
}

type StepNode = Extract<GraphNode, { type: 'step' }>;
const listOf = (path: FlowPath) => path.slice(0, -1).join('/');
const indexOf = (path: FlowPath) => Number(path[path.length - 1]);
const written = (flow: FlowValue, path: FlowPath): string[] | null => {
    const step = valueAt(flow, path);
    return isObject(step) && Array.isArray(step.needs) ? step.needs.filter((id): id is string => typeof id === 'string') : null;
};
/** The step drawn just above this one in its list */
const above = (graph: FlowGraph, path: FlowPath) => graph.nodes.find((node): node is Extract<GraphNode, { type: 'step' }> =>
    node.type === 'step' && listOf(node.data.path) === listOf(path) && indexOf(node.data.path) === indexOf(path) - 1);
/** `needs` as the file should keep it: left out when it says what no `needs` says already (the step above, or nothing for the first) */
const plainNeeds = (needs: string[], path: FlowPath, aboveId: string | undefined) =>
    (indexOf(path) > 0 ? needs.length === 1 && needs[0] === aboveId : needs.length === 0) ? undefined : needs;

/** What a step waits for, as the Engine reads it (`run/step.rs`): its `needs`, else the step above */
function waitsFor(graph: FlowGraph, flow: FlowValue, path: FlowPath): string[] {
    const step = above(graph, path);
    return written(flow, path) ?? (step ? [step.id] : []);
}

/** This step and every step of its list that comes after it by a line, as places in the list: they move together */
function withFollowers(graph: FlowGraph, flow: FlowValue, path: FlowPath): number[] {
    const row = graph.nodes.filter((node): node is StepNode => node.type === 'step' && listOf(node.data.path) === listOf(path));
    const waits = new Map(row.map(node => [node.id, waitsFor(graph, flow, node.data.path)]));
    const moving = new Set(row.filter(node => indexOf(node.data.path) === indexOf(path)).map(node => node.id));
    for (let count = 0; count !== moving.size;) {
        count = moving.size;
        row.forEach(node => { if (waits.get(node.id)!.some(id => moving.has(id))) moving.add(node.id); });
    }
    return row.filter(node => moving.has(node.id)).map(node => indexOf(node.data.path)).sort((x, y) => x - y);
}

/** The steps that leave with this one when it goes apart: those that wait only for steps that leave. One that waits for
 * another step too stays in the run with that wait, as in n8n. */
function onlyAfter(graph: FlowGraph, flow: FlowValue, path: FlowPath): number[] {
    const row = graph.nodes.filter((node): node is StepNode => node.type === 'step' && listOf(node.data.path) === listOf(path));
    const waits = new Map(row.map(node => [node.id, waitsFor(graph, flow, node.data.path)]));
    const moving = new Set(row.filter(node => indexOf(node.data.path) === indexOf(path)).map(node => node.id));
    for (let count = 0; count !== moving.size;) {
        count = moving.size;
        row.forEach(node => { const on = waits.get(node.id)!; if (on.length && on.every(id => moving.has(id))) moving.add(node.id); });
    }
    return row.filter(node => moving.has(node.id)).map(node => indexOf(node.data.path)).sort((x, y) => x - y);
}

/** Lines that go when a step of the run moves into another list with its followers: a follower cannot wait for a step that stays.
 * As the end of a note. */
function cutWith(graph: FlowGraph, flow: FlowValue, path: FlowPath): string {
    const row = graph.nodes.filter((node): node is StepNode => node.type === 'step' && listOf(node.data.path) === listOf(path));
    const moving = withFollowers(graph, flow, path), goes = (node: StepNode) => moving.includes(indexOf(node.data.path));
    const cut = row.filter(node => goes(node) && indexOf(node.data.path) !== indexOf(path)).flatMap(node =>
        row.filter(other => !goes(other) && waitsFor(graph, flow, node.data.path).includes(other.id)).map(other => `"${other.data.title}" to "${node.data.title}"`));
    return cut.length ? `. What runs after it goes with it, so the line from ${cut.join(' and from ')} is gone too` : '';
}

/** Takes a step and its followers out of their list, to the end of another one or apart. The step goes first: a follower can
 * be written above it (`needs` may name a later step), and a follower that waited for the step above it without saying so
 * says so when another one is above it now. Every step from there on keeps its name: an Engine-made one (`_3`) says its
 * place, which changes. */
function relocate(graph: FlowGraph, flow: FlowValue, path: FlowPath, to: FlowPath | null, needs: string[] | undefined, used: Set<string>, edits: Edit[],
    { ownLine = true, tell }: { ownLine?: boolean; tell?: Tell } = {}): Edit {
    const list = path.slice(0, -1), leaves = !to && path[0] !== LOOSE[0], enters = Boolean(to) && path[0] === LOOSE[0] && to![0] !== LOOSE[0];
    const places = leaves ? onlyAfter(graph, flow, path) : withFollowers(graph, flow, path), ids = new Map<number, string>();
    const row = graph.nodes.filter((node): node is StepNode => node.type === 'step' && listOf(node.data.path) === listOf(path));
    /** A line between a step that goes and one that stays is kept by the App, so it is still drawn (`LINES`): when steps leave
     * the run, come into it, or move between chains kept apart. Not the line that is being removed (`ownLine`). */
    const kept: KeptLine[] = [], holds = (other: StepNode) => Boolean(to) && other.data.path.every((part, index) => to![index] === part);
    if (leaves || path[0] === LOOSE[0]) row.forEach(node => {
        const goes = places.includes(indexOf(node.data.path)), waits = waitsFor(graph, flow, node.data.path);
        const cut = row.filter(other => waits.includes(other.id) && places.includes(indexOf(other.data.path)) !== goes && !holds(other));
        if (!cut.length || goes === leaves || (!ownLine && indexOf(node.data.path) === indexOf(path))) return;
        const to = ensureId(node, flow, used, edits)!;
        cut.forEach(other => kept.push({ from: ensureId(other, flow, used, edits)!, to }));
        const gone = new Set(cut.map(other => other.id));
        if (leaves) edits.push(setValue([...node.data.path, 'needs'], waits.filter(id => !gone.has(id))));
    });
    for (const node of graph.nodes) {
        if (node.type !== 'step' || listOf(node.data.path) !== listOf(path) || indexOf(node.data.path) < places[0]) continue;
        const id = ensureId(node, flow, used, edits);
        if (id && places.includes(indexOf(node.data.path))) ids.set(indexOf(node.data.path), id);
    }
    const together = new Set(ids.values()), order = [indexOf(path), ...places.filter(place => place !== indexOf(path))];
    const fixes = order.map((place, at): StepFix => {
        if (!at) return { needs };
        const own = written(flow, [...list, place])?.filter(id => together.has(id));
        return { needs: own ?? (order[at - 1] === place - 1 ? 'keep' : [ids.get(place - 1)!]) };
    });
    edits.push(moveSteps(list, order, to, fixes));
    if (kept.length) edits.push(doc => setLines([...keptLines(doc.toJS() as FlowValue), ...kept])(doc));
    if (enters) edits.push(wakeLines(tell));
    return all(...edits);
}

/** Steps came into the run: the lines the App kept from them become real ones. A step that runs after the one the line
 * comes from anyway needs none. `tell` hears what else changes with such a line, or why it could not become one. */
const wakeLines = (tell?: Tell): Edit => doc => {
    for (let more = true; more;) {
        const flow = doc.toJS() as FlowValue, graph = flowGraph(flow), lines = keptLines(flow);
        const step = (id: string) => graph.nodes.find((node): node is StepNode => node.type === 'step' && node.id === id);
        const awake = lines.find(line => { const from = step(line.from); return from && !from.data.loose; });
        more = Boolean(awake);
        if (!awake) return;
        setLines(lines.filter(line => line !== awake))(doc);
        const from = step(awake.from)!, to = step(awake.to);
        if (!to) continue;
        const depth = to.data.path.length, holder = graph.nodes.find((node): node is StepNode => node.type === 'step'
            && node.data.path.length === depth && listOf(node.data.path) === listOf(to.data.path) && node.data.path.every((part, index) => from.data.path[index] === part));
        if (holder && holder !== from && withFollowers(graph, flow, holder.data.path).includes(indexOf(to.data.path))) continue;
        const now = doc.toJS() as FlowValue, made = link(flowGraph(now), now, awake.from, awake.to, awake.handle ?? null, tell);
        if (made.problem !== undefined) { tell?.(`The line from "${from.data.title}" to "${to.data.title}" is gone: ${made.problem}`); continue; }
        made.edit(doc);
        if (made.note) tell?.(made.note);
    }
};

type Tell = (note: string) => void;
/** What drawing a line does: the change, with a note when more changes than the line; or why it cannot be drawn */
export type Link = { edit: Edit; note?: string; problem?: undefined } | { problem: string };

/**
 * A line from any output to any step, as in n8n. What the Engine's file allows decides how it is written: a step sits
 * in one list and waits (`needs`) only for steps of that list, with no circle (`validate/graph.rs`). So:
 * - a plain output to a step of the same list: the step waits for that one too;
 * - an output that starts a list (a branch, a trigger) to a step of that list: the step starts with it;
 * - a step kept apart to a step in the flow: the App keeps the line (`LINES`), nothing else changes, and it becomes a real
 *   one when a line reaches the step it comes from;
 * - any other output: the step and those after it move behind that output, and the old line goes.
 * `tell` hears, while the change is made, what lines kept from the steps that come into the run change (`wakeLines`).
 */
export function link(graph: FlowGraph, flow: FlowValue, sourceId: string, targetId: string, handle?: string | null, tell?: Tell): Link {
    const source = graph.nodes.find(node => node.id === sourceId), target = graph.nodes.find(node => node.id === targetId);
    if (target?.type === 'trigger' || target?.type === 'start') return { problem: 'A trigger starts the run, so no line goes into it' };
    if (!source || source.type === 'add' || target?.type !== 'step') return { problem: 'A line goes from an output of one card to another card' };
    const to = target.data.path, from = source.type === 'step' ? source.data.path : null, name = `"${target.data.title}"`;
    if (source === target) return { problem: `${name} cannot wait for itself. To run it again, put it in a Repeat step` };
    const outlet = source.type === 'step' && handle ? source.data.outlets.find(item => item.id === handle)?.label : undefined;
    const title = source.type === 'step' || source.type === 'trigger' ? source.data.title : source.data.label;
    const origin = `"${title}${outlet ? ` · ${outlet}` : ''}"`;
    const within = (path: FlowPath | null, holder: FlowPath) => Boolean(path) && holder.every((part, index) => path![index] === part);
    if (within(from, to)) return { problem: target.data.loops ? `"${title}" is inside ${name} and goes back to it by itself`
        : `"${title}" is inside ${name}, so ${name} cannot run after it. Draw the line to a step that comes after ${name}` };
    const plain = source.type === 'step' && (!handle || handle === 'done');
    const sameList = from !== null && listOf(from) === listOf(to);
    if (graph.edges.some(edge => edge.source === sourceId && edge.target === targetId && (edge.sourceHandle ?? null) === (handle ?? null))
        || (plain && sameList && waitsFor(graph, flow, to).includes(sourceId))) return { problem: `${origin} is already connected to ${name}` };
    if (source.type === 'step' && source.data.ends) return { problem: `"${title}" ends the run, so nothing runs after it` };
    const at = placeAfter(graph, flow, sourceId, handle ?? null, { x: 0, y: 0 });
    if (!at) return { problem: `${origin} takes no line` };
    const list = to.slice(0, -1);
    if (from && withFollowers(graph, flow, to).some(place => within(from, [...list, place])))
        return { problem: `"${title}" already runs after ${name}, so this line would close a circle. To run steps again, put them in a Repeat step` };

    const used = stepIds(flow), edits: Edit[] = [];
    if (source.type === 'step' && source.data.loose && !target.data.loose) {
        const line: KeptLine = { from: ensureId(source, flow, used, edits)!, to: ensureId(target, flow, used, edits)!, ...(handle && handle !== 'done' && { handle }) };
        return { edit: all(...edits, doc => setLines([...keptLines(doc.toJS() as FlowValue), line])(doc)),
            note: `The line is drawn, but nothing starts "${title}" yet, so it does not run. Draw a line into "${title}" from a trigger or a step of the run` };
    }
    // Lines the App keeps lead on from a step kept apart: one that comes back to this source would close a circle
    if (from && target.data.loose) {
        const steps = graph.nodes.filter((node): node is StepNode => node.type === 'step'), lines = keptLines(flow);
        const after = (path: FlowPath) => withFollowers(graph, flow, path).map(place => [...path.slice(0, -1), place]);
        const seen = new Set([target.id]), queue: { step: StepNode; via: StepNode | null }[] = [{ step: target, via: null }];
        for (let item = queue.pop(); item; item = queue.pop()) {
            const reached = after(item.step.data.path);
            if (item.via && reached.some(path => within(from, path)))
                return { problem: `${name} leads back to "${item.step.data.title}", which runs before "${title}", so this line would close a circle. Remove that line first` };
            for (const line of lines) {
                const start = steps.find(step => step.id === line.from), end = steps.find(step => step.id === line.to);
                if (!start || !end || seen.has(end.id) || !reached.some(path => within(start.data.path, path))) continue;
                seen.add(end.id);
                queue.push({ step: end, via: start });
            }
        }
    }
    const joinedBy = (sourceKey: string): Edit => {
        const step = above(graph, to), own = written(flow, to);
        const stepKey = step ? (own ? step.id : ensureId(step, flow, used, edits) ?? undefined) : undefined;
        return setValue([...to, 'needs'], plainNeeds([...own ?? (stepKey ? [stepKey] : []), sourceKey], to, stepKey));
    };
    if (plain && sameList) {
        const edit = joinedBy(ensureId(source, flow, used, edits)!);
        // It started with its list until now; the file has no "with the list and after a step"
        const started = !target.data.loose && !waitsFor(graph, flow, to).length && graph.edges.some(item => item.target === targetId && item.kind !== 'loop' && !item.kept);
        return { edit: all(...edits, edit), ...(started && { note: `${name} now waits for ${origin}, so its line from the start is gone: a step starts first or after other steps, not both. Ctrl+Z takes it back` }) };
    }
    if (at.list.join('/') === list.join('/')) return { edit: setValue([...to, 'needs'], indexOf(to) ? [] : undefined),
        note: `${name} now starts with ${origin} and waits for no other step. Ctrl+Z takes it back` };
    // Between chains kept apart, and out of one, the lines of the row stay (`relocate`); in the run a step sits in one list
    const row = graph.nodes.filter((node): node is StepNode => node.type === 'step' && listOf(node.data.path) === list.join('/'));
    const stays = (id: string) => Boolean(target.data.loose) && row.some(node => node.id === id && !within(at.list, node.data.path));
    const wasIn = graph.edges.some(edge => edge.target === targetId && edge.kind !== 'loop' && !edge.kept && !stays(edge.source));
    const also = target.data.loose ? '' : cutWith(graph, flow, to);
    return { edit: relocate(graph, flow, to, at.list, waitFor(at, flow, graph, used, edits), used, edits, { tell }),
        ...((wasIn || also) && { note: `${name} now runs after ${origin}, and its old line is gone: a step has its place in one branch${also}. Ctrl+Z takes it back` }) };
}

/** What the App wrote into a model step's `with` (`readsBefore`: `a: ${{ steps.a.output }}`) follows its lines, as the data in n8n does:
 * when a change leaves the step unable to read that step (`not_reachable`, `unknown_step`), the value gives way to the step
 * it waits for now, or goes. A value written in any other form is the user's own and stays. */
export const followReads = (edit: Edit): Edit => doc => {
    type Lost = { step: StepNode; names: string[] };
    const lost = (flow: FlowValue, graph: FlowGraph): Lost[] => graph.nodes.filter((node): node is StepNode => node.type === 'step' && !node.data.loose && (node.data.kind === 'ask' || node.data.kind === 'agent')).flatMap(step => {
        const given = valueAt(flow, [...step.data.path, 'with']);
        if (!isObject(given)) return [];
        const ids = readableIds(flow, step.data.path);
        return [{ step, names: Object.keys(given).filter(name => given[name] === `\${{ steps.${name}.output }}` && !ids.has(name)) }];
    });
    const read = () => { const flow = doc.toJS() as FlowValue; return { flow, graph: flowGraph(flow) }; };
    const was = read(), broken = new Map(lost(was.flow, was.graph).map(({ step, names }) => [doc.getIn(step.data.path, true), names]));
    edit(doc);
    const { flow, graph } = read(), used = stepIds(flow);
    for (const { step, names } of lost(flow, graph)) {
        const wrong = names.filter(name => !broken.get(doc.getIn(step.data.path, true))?.includes(name)), at = [...step.data.path, 'with'];
        const given = doc.getIn(at, true);
        if (!wrong.length || !isMap(given)) continue;
        const naming: Edit[] = [], [first] = waitsFor(graph, flow, step.data.path), before = graph.nodes.find(node => node.id === first);
        const id = before ? ensureId(before, flow, used, naming) : null;
        naming.forEach(change => change(doc));
        const nameOf = (pair: { key: unknown }) => String(isScalar(pair.key) ? pair.key.value : pair.key);
        if (id && !given.items.some(pair => nameOf(pair) === id)) {
            const place = given.items.findIndex(pair => nameOf(pair) === wrong[0]);
            given.items[place] = doc.createPair(id, `\${{ steps.${id}.output }}`);
        }
        given.items = given.items.filter(pair => !wrong.includes(nameOf(pair)));
        if (!given.items.length) doc.deleteIn(at);
    }
};

/** A change that takes steps apart leaves their cards where they are drawn now, as n8n does when a line is removed: with no
 * line in, the layout would put them at the far left. A step is known again by its place in the parsed file, not by its id:
 * one without an id gets one in the change. `tell` hears the titles of the steps that ran before and are apart now. */
export const stayPut = (graph: FlowGraph, drawn: Record<string, { x: number; y: number }>, edit: Edit, tell?: (titles: string[]) => void): Edit => doc => {
    const stepsOf = (from: FlowGraph) => from.nodes.filter((node): node is StepNode => node.type === 'step');
    const chainOf = (path: FlowPath) => path[0] === LOOSE[0] ? doc.getIn(path.slice(0, LOOSE.length + 1), true) : null;
    const reached = (from: FlowGraph) => new Set(from.edges.filter(edge => edge.kind !== 'loop').map(edge => edge.target));
    const led = reached(graph);
    const were = new Map(stepsOf(graph).map(node => [doc.getIn(node.data.path, true), { node, chain: chainOf(node.data.path) }]));
    edit(doc);
    const flow = doc.toJS() as FlowValue, placed = pinnedPositions(flow), now = flowGraph(flow), leads = reached(now), apart: string[] = [];
    for (const node of stepsOf(now)) {
        const was = were.get(doc.getIn(node.data.path, true));
        if (!was || !node.data.loose) continue;
        if (!was.chain && node.data.path.length === LOOSE.length + 2) apart.push(was.node.data.title);
        const left = was.chain !== chainOf(node.data.path) || (led.has(was.node.id) && !leads.has(node.id)), at = drawn[was.node.id];
        if (left && at && !placed[node.id]) setValue(['ui', 'cluaiz', 'positions', node.id], at)(doc);
    }
    tell?.(apart);
};

/** Said when a change to one line takes steps out of the run */
export const apartNote = (titles: string[]): string => {
    const shown = titles.slice(0, 3).map(title => `"${title}"`).join(', '), more = titles.length - 3, one = titles.length === 1;
    return `${shown}${more > 0 ? ` and ${more} more` : ''} ${one ? 'is' : 'are'} not connected now, so ${one ? 'it does' : 'they do'} not run. Ctrl+Z takes it back`;
};

export const canConnect = (graph: FlowGraph, flow: FlowValue, sourceId: string, targetId: string, handle?: string | null): boolean =>
    link(graph, flow, sourceId, targetId, handle).problem === undefined;

export function connect(graph: FlowGraph, flow: FlowValue, sourceId: string, targetId: string, handle?: string | null): Edit | null {
    const made = link(graph, flow, sourceId, targetId, handle);
    return made.problem === undefined ? made.edit : null;
}

/** What else goes with a removed line, said to the user, or nothing. The ends of one step's branches lead on as one wait
 * (`needs: [judge]`), so the file cannot keep one of those lines without the others, but where they are all that meets in a step (`meeting`). */
export function removalNote(graph: FlowGraph, edge: GraphEdge, flow: FlowValue): string {
    const title = (id: string) => { const node = graph.nodes.find(item => item.id === id); return node?.type === 'step' ? node.data.title : id; };
    const path = edge.need?.path ?? edge.unlink, target = graph.nodes.find(node => node.id === edge.target);
    if (meeting(graph, edge)) { const cut = path && target?.type === 'step' && !target.data.loose ? cutWith(graph, flow, path) : ''; return cut && `"${title(edge.target)}" stays with the other branch${cut}`; }
    const same = graph.edges.filter(item => item !== edge && item.target === edge.target && item.kind !== 'loop'
        && (edge.kept ? item.kept === edge.kept : Boolean(edge.need) && !item.kept && item.need?.id === edge.need!.id));
    return same.length ? `The line from "${same.map(item => title(item.source)).join('" and "')}" to "${title(edge.target)}" is gone too: the ends of one step's branches lead on together` : '';
}

/** Why a line cannot be removed: a loop's way back is the loop itself */
export const lineProblem = (graph: FlowGraph, edge: GraphEdge): string => {
    const node = graph.nodes.find(item => item.id === edge.target);
    return `This line is the loop itself: the last step goes back to "${node?.type === 'step' ? node.data.title : 'it'}" by itself. Remove the line into a step to take that step out of the loop`;
};

const othersInto = (graph: FlowGraph, edge: GraphEdge) => graph.edges.filter(item => item !== edge && item.target === edge.target && item.kind !== 'loop' && !item.kept);
/** Two ends of the same branching step, and nothing else, meet where this line goes: the two lines say one wait together */
const meeting = (graph: FlowGraph, edge: GraphEdge) => {
    const others = othersInto(graph, edge);
    return !edge.kept && others.length === 1 && others[0].need?.id === edge.need?.id && graph.nodes.find(node => node.id === others[0].source)?.type === 'step';
};

/**
 * Removes one line. One of several `needs`: the step stops waiting for that step. Its only one, a plain or a branch line: the step and those
 * after it go apart (`LOOSE`), as removing a line in n8n leaves them unreached. When two branches meet in the step, the
 * other branch keeps it: it moves behind that branch's last step.
 */
export function removeEdge(graph: FlowGraph, edge: GraphEdge, flow: FlowValue): Edit | null {
    const others = othersInto(graph, edge);
    const meets = meeting(graph, edge);
    if (edge.kept) { const gone = edge.kept; return doc => setLines(keptLines(doc.toJS() as FlowValue).filter(line => line.from !== gone.from || line.to !== gone.to || line.handle !== gone.handle))(doc); }
    if (edge.need && !meets) {
        const rest = (written(flow, edge.need.path) ?? []).filter(id => id !== edge.need!.id);
        // With nothing left to wait for, `needs: []` would start it with its list: a line from the trigger that nobody drew
        if (rest.length) return setValue([...edge.need.path, 'needs'], plainNeeds(rest, edge.need.path, above(graph, edge.need.path)?.id));
    }
    const path = edge.need?.path ?? edge.unlink;
    if (!path) return null;
    const used = stepIds(flow), edits: Edit[] = [];
    const kept = meets
        ? placeAfter(graph, flow, others[0].source, others[0].sourceHandle ?? null, { x: 0, y: 0 }) : null;
    return kept ? relocate(graph, flow, path, kept.list, waitFor(kept, flow, graph, used, edits), used, edits, { ownLine: false })
        : relocate(graph, flow, path, null, undefined, used, edits, { ownLine: false });
}

/** A drawn line's end taken to another step: the line is removed and drawn again, as one change of the file; `tell` hears what
 * else changed with it (`link`'s note) */
export const relink = (graph: FlowGraph, edge: GraphEdge, flow: FlowValue, targetId: string, tell?: (note: string) => void): Edit => doc => {
    // Names first: taking a step out changes the Engine-made ones, and both cards are looked up again after it
    const used = stepIds(flow), naming: Edit[] = [];
    const [source, before, target] = [edge.source, edge.target, targetId].map(id => {
        const node = graph.nodes.find(item => item.id === id);
        return node?.type === 'step' ? ensureId(node, flow, used, naming) ?? id : id;
    });
    naming.forEach(edit => edit(doc));
    const read = () => { const now = doc.toJS() as FlowValue; return { now, drawn: flowGraph(now) }; };
    const first = read();
    const line = first.drawn.edges.find(item => item.source === source && item.target === before && item.sourceHandle === edge.sourceHandle && item.kind === edge.kind);
    if (line) removeEdge(first.drawn, line, first.now)?.(doc);
    const second = read();
    // Taking the step out can already have left this output leading to the other one
    if (second.drawn.edges.some(item => item.source === source && item.target === target && item.sourceHandle === edge.sourceHandle)) return;
    const made = link(second.drawn, second.now, source, target, edge.sourceHandle, tell);
    if (made.problem !== undefined) throw new Error(made.problem);
    made.edit(doc);
    if (made.note) tell?.(made.note);
};

/** Removes steps and triggers, the later ones of a list first so earlier places stay right, and what the App keeps about them
 * and the steps inside them. A step that waited for a removed one waits for what that one waited for, as n8n joins the
 * nodes around a deleted one; its `needs` names no step that is gone (`unknown_step`). */
export function removeNodes(graph: FlowGraph, flow: FlowValue, ids: string[]): Edit {
    const paths = ids.map(id => pathOf(graph.nodes.find(node => node.id === id))).filter((path): path is FlowPath => Boolean(path));
    paths.sort((a, b) => b.join('/').localeCompare(a.join('/'), undefined, { numeric: true }));
    const inside = (path: FlowPath) => paths.some(gone => gone.every((part, index) => path[index] === part));
    const lost = graph.nodes.flatMap(node => node.type === 'step' && inside(node.data.path) ? [node.id] : []);
    const steps = graph.nodes.filter((node): node is StepNode => node.type === 'step'), used = stepIds(flow), edits: Edit[] = [];
    const gone = new Map(steps.filter(node => paths.some(path => path.join('/') === node.data.path.join('/'))).map(node => [node.id, node]));
    const joined = (id: string, seen: string[]): string[] => { const step = gone.get(id); return !step ? [id] : seen.includes(id) ? [] : waitsFor(graph, flow, step.data.path).flatMap(next => joined(next, [...seen, id])); };
    for (const list of new Set([...gone.values()].map(node => listOf(node.data.path)))) {
        const row = steps.filter(node => listOf(node.data.path) === list && !gone.has(node.id));
        row.forEach((node, index) => {
            const waits = waitsFor(graph, flow, node.data.path);
            if (inside(node.data.path) || !waits.some(id => gone.has(id))) return;
            const next = [...new Set(waits.flatMap(id => joined(id, [])))], prior = row[index - 1]?.id;
            const plain = index ? next.length === 1 && next[0] === prior : !next.length;
            if (plain && !written(flow, node.data.path)) return;
            const named = next.map(id => { const step = steps.find(item => item.id === id); return step ? ensureId(step, flow, used, edits)! : id; });
            edits.push(setValue([...node.data.path, 'needs'], plain ? undefined : named));
        });
    }
    const chains: Edit = doc => { const left = items(valueAt(doc.toJS() as FlowValue, LOOSE)); for (let at = left.length - 1; at >= 0; at -= 1) if (!items(left[at]).length) doc.deleteIn(left.length > 1 ? [...LOOSE, at] : LOOSE); };
    return followReads(all(...edits, ...paths.map(removeAt), chains, forgetSteps(lost)));
}

export function duplicate(node: GraphNode, flow: FlowValue): Edit | null {
    const path = pathOf(node);
    if (!path) return null;
    const copy = node.type === 'step' ? copyWithIds(valueAt(flow, path), stepIds(flow)) : structuredClone(valueAt(flow, path));
    return insertStep({ list: path.slice(0, -1), index: Number(path[path.length - 1]) + 1 }, copy);
}

/** Steps and triggers in file order; a step inside another picked step comes with that one, not twice */
function picked(graph: FlowGraph, ids: string[]) {
    const nodes = ids.map(id => graph.nodes.find(node => node.id === id))
        .filter((node): node is Extract<GraphNode, { type: 'step' | 'trigger' }> => node?.type === 'step' || node?.type === 'trigger');
    const key = (node: typeof nodes[number]) => node.data.path.join('/');
    nodes.sort((a, b) => key(a).localeCompare(key(b), undefined, { numeric: true }));
    return nodes.filter(node => !nodes.some(other => other !== node && key(node).startsWith(`${key(other)}/`)));
}

/** The picked steps, triggers and notes as a piece of flow YAML (`on:`, `steps:`, `ui:`): what Ctrl+C and Ctrl+X put on the clipboard */
export function copyText(graph: FlowGraph, flow: FlowValue, ids: string[]): string | null {
    const nodes = picked(graph, ids);
    const on = nodes.filter(node => node.type === 'trigger').map(node => valueAt(flow, node.data.path));
    const steps = nodes.filter(node => node.type === 'step').map(node => valueAt(flow, node.data.path));
    const notes = copiedNotes(flow, splitNoteIds(ids).notes);
    return nodes.length || notes.length ? toYaml({ ...(on.length && { on }), ...(steps.length && { steps }), ...(notes.length && { ui: { cluaiz: { notes } } }) }) : null;
}

/** The place after the last picked step, where Ctrl+D puts the copies (n8n duplicates the whole selection) */
export function placeAfterAll(graph: FlowGraph, ids: string[]): InsertAt | null {
    const last = picked(graph, ids).filter(node => node.type === 'step').pop();
    return last ? { list: last.data.path.slice(0, -1), index: indexOf(last.data.path) + 1 } : null;
}

/**
 * Steps, triggers and notes from copied text (this editor's copy, or a whole flow file) into the file at `at`. Every id is new;
 * `needs` and `steps.<id>` references inside the copied group follow the new ids, and `needs` on steps outside it are
 * left out, as n8n keeps only the lines inside a copied group (such a step then waits for the step above it).
 */
export function pasteEdit(text: string, flow: FlowValue, at: InsertAt): { edit: Edit; first: string; ids: string[] } | null {
    const read = readFlow(/^\s*-/.test(text) ? `steps:\n${text}` : text).value;
    const steps = (Array.isArray(read?.steps) ? read.steps : []).filter(isObject), on = (Array.isArray(read?.on) ? read.on : []).filter(isObject);
    const notes = notesOf(read), pasted = notes.length ? pasteNotes(flow, notes) : null;
    if (!steps.length && !on.length) return pasted && { edit: pasted.edit, first: `${NOTE_PREFIX}${pasted.ids[0]}`, ids: pasted.ids.map(id => `${NOTE_PREFIX}${id}`) };
    const used = stepIds(flow), names = new Map<string, string>();
    for (const old of stepIds(steps)) { const id = freshId(old, used); used.add(id); names.set(old, id); }
    const alternatives = [...names.keys()].map(id => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') || '(?!)';
    const refs = new RegExp(`(?<![\\w.])steps\\.(${alternatives})(?![\\w])`, 'g');
    const rename = (value: unknown, key?: string): unknown => {
        if (typeof value === 'string') return key === 'id' ? names.get(value) ?? value : value.replace(refs, (_, id: string) => `steps.${names.get(id)}`);
        if (Array.isArray(value)) return key === 'needs' ? value.filter(id => names.has(id)).map(id => names.get(id)) : value.map(item => rename(item));
        if (!isObject(value)) return value;
        const out = Object.fromEntries(Object.entries(value).map(([name, item]) => [name, rename(item, name)]));
        if (Array.isArray(value.needs) && value.needs.length && !(out.needs as unknown[]).length) delete out.needs;
        return out;
    };
    const count = Array.isArray(flow.on) ? flow.on.length : 0;
    // The step that followed the place waited for the step above it; it keeps that wait, so no line already drawn changes
    const next = valueAt(flow, [...at.list, at.index]), prior = valueAt(flow, [...at.list, at.index - 1]);
    const keep: Edit[] = [];
    if (steps.length && isObject(next) && !Array.isArray(next.needs)) {
        const priorId = !isObject(prior) ? null : typeof prior.id === 'string' ? prior.id : freshId(String(Object.keys(prior).find(key => key !== 'with') ?? 'step'), used);
        if (isObject(prior) && typeof prior.id !== 'string' && priorId) { used.add(priorId); keep.push(setStepId([...at.list, at.index - 1], priorId)); }
        keep.push(setValue([...at.list, at.index, 'needs'], priorId ? [priorId] : []));
    }
    const edits = [...keep, ...steps.map((step, i) => insertStep({ list: at.list, index: at.index + i }, rename(step))),
        ...on.map((trigger, i) => insertStep({ list: ['on'], index: count + i }, rename(trigger))), ...(pasted ? [pasted.edit] : [])];
    const first = steps.length ? String(names.get(String(steps[0].id)) ?? '') : `trigger:${count}`;
    // Every pasted card is picked, as n8n selects all it pasted: steps by their new ids, triggers by their place, notes
    const ids = [...steps.map(step => names.get(String(step.id))).filter((id): id is string => Boolean(id)),
        ...on.map((_, i) => `trigger:${count + i}`), ...(pasted ? pasted.ids.map(id => `${NOTE_PREFIX}${id}`) : [])];
    return { edit: all(...edits), first, ids };
}

/** Why a step or trigger cannot take this name, or null when it can (F2; the Engine's id rule, no name used twice) */
export function renameProblem(node: GraphNode, flow: FlowValue, to: string): string | null {
    const now = node.type === 'step' ? node.data.stepId : node.type === 'trigger' ? valueAt(flow, [...node.data.path, 'id']) : null;
    if (to === now) return null;
    if (!ID_PATTERN.test(to)) return 'Use letters, digits and _, starting with a letter (at most 64)';
    return stepIds(flow).has(to) ? `Another step or trigger is called ${to}` : null;
}

/** A new name for a step (every place the file names it follows) or a trigger (its `id`) */
export function rename(node: GraphNode, flow: FlowValue, to: string): Edit | null {
    if (renameProblem(node, flow, to) || node.type !== 'step' && node.type !== 'trigger') return null;
    if (node.type === 'trigger') return setValue([...node.data.path, 'id'], to);
    return node.data.stepId === to ? null : renameId(node.data.path, node.data.stepId, to);
}

export const move = (node: GraphNode, delta: number): Edit | null => { const path = pathOf(node); return path ? moveAt(path, delta) : null; };

/** Forgets every place the owner moved a node to, so the layout places them all again */
export const tidy = (flow: FlowValue): Edit => {
    const ui = isObject(flow.ui) ? flow.ui : {};
    const mine = isObject(ui.cluaiz) ? ui.cluaiz : {};
    const keepsMine = Object.keys(mine).some(key => key !== 'positions');
    const keepsUi = Object.keys(ui).some(key => key !== 'cluaiz');
    return setValue(keepsMine ? ['ui', 'cluaiz', 'positions'] : keepsUi ? ['ui', 'cluaiz'] : ['ui'], undefined);
};

/** Places the owner moved nodes to, kept in the file's `ui.cluaiz.positions` */
export function pinnedPositions(flow: FlowValue | null): Record<string, { x: number; y: number }> {
    const stored = valueAt(flow, ['ui', 'cluaiz', 'positions']);
    if (!isObject(stored)) return {};
    return Object.fromEntries(Object.entries(stored).filter(([, at]) => isObject(at) && typeof at.x === 'number' && typeof at.y === 'number')
        .map(([id, at]) => [id, { x: (at as { x: number }).x, y: (at as { y: number }).y }]));
}

/** Turns a step or trigger off or on, as n8n's Deactivate: a step gets `when: false` (the Engine skips it), a trigger
 * `enabled: false`; turning on takes that field away again. A step with a `when` of its own is left alone. */
export function toggleOff(node: GraphNode): ((doc: Document) => void) | null {
    if (node.type === 'trigger') return node.data.off ? removeAt([...node.data.path, 'enabled']) : setValue([...node.data.path, 'enabled'], false);
    if (node.type !== 'step' || node.data.ownWhen) return null;
    return node.data.off ? removeAt([...node.data.path, 'when']) : setValue([...node.data.path, 'when'], false);
}

/** A named box around some steps and triggers, kept in the file's `ui.cluaiz.groups` (n8n's node groups): its icon or
 * emoji, and whether it is closed to its title bar */
export interface FlowGroup { name: string; description?: string; nodes: string[]; icon?: { type: 'icon' | 'emoji'; value: string }; collapsed?: boolean }

export function groupsOf(flow: FlowValue | null): FlowGroup[] {
    const stored = valueAt(flow, ['ui', 'cluaiz', 'groups']);
    return (Array.isArray(stored) ? stored : []).filter(isObject).map(group => {
        const icon = isObject(group.icon) && (group.icon.type === 'icon' || group.icon.type === 'emoji') && typeof group.icon.value === 'string'
            ? { type: group.icon.type as 'icon' | 'emoji', value: group.icon.value } : undefined;
        return { name: String(group.name ?? ''), nodes: (Array.isArray(group.nodes) ? group.nodes : []).map(String),
            ...(typeof group.description === 'string' && group.description && { description: group.description }), ...(icon && { icon }), ...(group.collapsed === true && { collapsed: true }) };
    });
}

export const groupProblem = (flow: FlowValue | null, name: string, except?: number) =>
    groupsOf(flow).some((group, index) => index !== except && group.name === name) ? 'A group has this name already' : null;

/** The picked nodes in a new group; a node leaves any group it was in, as a node sits in one group in n8n */
export const addGroup = (flow: FlowValue, name: string, ids: string[], icon?: FlowGroup['icon'], description?: string): Edit => {
    const kept = groupsOf(flow).map(group => ({ ...group, nodes: group.nodes.filter(id => !ids.includes(id)) })).filter(group => group.nodes.length);
    return setValue(['ui', 'cluaiz', 'groups'], [...kept, { name, ...(description && { description }), ...(icon && { icon }), nodes: ids }]);
};

/** A group's new name, description and icon, or it closed or opened */
export const changeGroup = (flow: FlowValue, index: number, change: Partial<Pick<FlowGroup, 'name' | 'description' | 'icon' | 'collapsed'>>): Edit =>
    setValue(['ui', 'cluaiz', 'groups'], groupsOf(flow).map((group, at) => {
        if (at !== index) return group;
        const next = { ...group, ...change };
        if (!next.collapsed) delete next.collapsed;
        if (!next.icon) delete next.icon;
        if (!next.description) delete next.description;
        return next;
    }));

export const removeGroup = (flow: FlowValue, index: number): Edit => {
    const rest = groupsOf(flow).filter((_, at) => at !== index);
    return setValue(['ui', 'cluaiz', 'groups'], rest.length ? rest : undefined);
};

/** An automation name the Engine accepts (`format/check.rs` `valid_name`) */
export const NAME_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/;
export const flowNameProblem = (name: string) =>
    NAME_PATTERN.test(name) ? null : 'Lowercase letters, digits, - and _ only, starting with a letter or digit';

/** The picked steps and triggers as a whole new automation file (n8n's "Convert to sub-workflow" makes a new workflow
 * of them): a manual trigger when none was picked, `needs` cut to the steps that came along, their moved places kept */
export function extractedFlow(graph: FlowGraph, flow: FlowValue, ids: string[], name: string): string | null {
    const nodes = picked(graph, ids);
    const steps = nodes.filter(node => node.type === 'step').map(node => structuredClone(valueAt(flow, node.data.path)));
    if (!steps.length) return null;
    const on = nodes.filter(node => node.type === 'trigger').map(node => structuredClone(valueAt(flow, node.data.path)));
    const kept = stepIds(steps);
    const cut = (value: unknown): unknown => {
        if (Array.isArray(value)) return value.map(cut);
        if (!isObject(value)) return value;
        return Object.fromEntries(Object.entries(value).filter(([key, item]) => key !== 'needs' || Array.isArray(item))
            .map(([key, item]) => [key, key === 'needs' ? (item as unknown[]).filter(id => kept.has(String(id))) : cut(item)])
            .filter(([key, item]) => key !== 'needs' || (item as unknown[]).length));
    };
    const places = pinnedPositions(flow), moved = Object.fromEntries(ids.filter(id => places[id] && kept.has(id)).map(id => [id, places[id]]));
    return toYaml({ automation: flow.automation, name, on: on.length ? on : [{ manual: {} }], steps: cut(steps),
        ...(Object.keys(moved).length && { ui: { cluaiz: { positions: moved } } }) });
}

/** Cards that leave their group (`to: null`) or go into one (its index); a group left empty goes away */
export const regroup = (flow: FlowValue, changes: { id: string; to: number | null }[]): Edit => {
    const moving = new Set(changes.map(change => change.id));
    const next = groupsOf(flow).map((group, index) => ({ ...group,
        nodes: [...group.nodes.filter(id => !moving.has(id)), ...changes.filter(change => change.to === index).map(change => change.id)] }));
    const kept = next.filter(group => group.nodes.length);
    return setValue(['ui', 'cluaiz', 'groups'], kept.length ? kept : undefined);
};

const items = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
/** A new chain kept apart, at the end: where a palette item let go away from every output goes (n8n adds it unconnected) */
export const looseAt = (flow: FlowValue): InsertAt => ({ list: [...LOOSE, items(valueAt(flow, LOOSE)).length], index: 0 });
