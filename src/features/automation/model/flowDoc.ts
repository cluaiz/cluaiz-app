import { isMap, isScalar, isSeq, LineCounter, parseDocument, stringify, visit, type Document, type YAMLSeq } from 'yaml';
import type { FlowFormat } from '../../../api/engine/automation';

/** A place in the flow file: keys and list indexes from the top (`['steps', 1, 'then', 0]`) */
export type FlowPath = (string | number)[];
export type FlowValue = Record<string, unknown>;

/** Where a new step goes: a step list of the file and the index in it */
export interface InsertAt {
    list: FlowPath; index: number;
    /** The node the new step waits for, when a line from it was let go on empty canvas (n8n opens its nodes panel then) */
    after?: string;
    /** Where that line was let go: the new step stays there */
    pin?: { x: number; y: number };
    /** The branch output of `after` the line came from (then, else, a case…): the new step starts with that branch */
    handle?: string;
    /** The steps the new one waits for, when they are not just the step above its place: every end of the list a "+" is drawn from */
    waits?: string[];
    /** Not a place for a step but an input of one (`model/slots.ts`): the nodes panel shows only what goes into it */
    slot?: { step: string; id: 'model' | 'tools' | 'data' | 'answer' | 'notify' };
}

/** Steps kept apart in the App's part of the file, each list a chain with no line in: the Engine never reads `ui`, so
 * they do not run, as n8n does not run a node no line reaches. A line drawn to the first one moves the chain into the flow. */
export const LOOSE: FlowPath = ['ui', 'cluaiz', 'loose'];

/** Lines from a step kept apart to a step of the flow. No run reaches the first one, so the Engine is told nothing: the line
 * is kept here, drawn, and written as a real one once a line reaches the step it comes from. */
export const LINES: FlowPath = ['ui', 'cluaiz', 'lines'];
export interface KeptLine { from: string; to: string; handle?: string }
export const keptLines = (flow: FlowValue): KeptLine[] => {
    const read = valueAt(flow, LINES);
    return (Array.isArray(read) ? read : []).filter((line): line is KeptLine => isObject(line) && typeof line.from === 'string' && typeof line.to === 'string');
};
/** Sets a node, with its keys as the parser makes them: `setIn` leaves a new key a plain string, and a later edit of the same
 * change that looks for it among the scalars wrote it a second time (a file with `needs` twice does not read) */
function put(doc: Document, path: FlowPath, node: unknown) {
    doc.setIn(path, node);
    path.forEach((key, at) => {
        const holder = at ? doc.getIn(path.slice(0, at), true) : doc.contents;
        if (isMap(holder)) holder.items.forEach(pair => { if ((pair.key as unknown) === key) pair.key = doc.createNode(key); });
    });
}
const lineKey = (line: KeptLine) => `${line.from} ${line.handle ?? ''} ${line.to}`;
/** Each line once, and none to or from a step that is not there: a step made later with that name would get it. Lines that stay
 * are left as they are written. */
export const setLines = (lines: KeptLine[]) => (doc: Document) => {
    const ids = stepIds(doc.toJS()), wanted = new Map(lines.filter(line => ids.has(line.from) && ids.has(line.to)).map(line => [lineKey(line), line]));
    const list = doc.getIn(LINES, true);
    if (!wanted.size) { if (doc.hasIn(LINES)) doc.deleteIn(LINES); return; }
    if (!isSeq(list)) { put(doc, LINES, doc.createNode([...wanted.values()])); return; }
    list.items = list.items.filter(item => { const line = isMap(item) ? item.toJS(doc) as KeptLine : null; return line !== null && wanted.delete(lineKey(line)); });
    list.items.push(...[...wanted.values()].map(line => doc.createNode(line)));
};

const isObject = (value: unknown): value is FlowValue => value !== null && typeof value === 'object' && !Array.isArray(value);

/** The file read as data, or why it cannot be (JSON is read as YAML 1.2, which it is) */
export function readFlow(text: string): { value: FlowValue | null; error: string } {
    const doc = parseDocument(text);
    if (doc.errors.length) return { value: null, error: doc.errors[0].message };
    const value = doc.toJS();
    return isObject(value) ? { value, error: '' } : { value: null, error: 'The file is not an automation: it must be an object' };
}

const write = (doc: Document, format: FlowFormat) =>
    format === 'json' ? `${JSON.stringify(doc.toJS(), null, 2)}\n` : doc.toString({ lineWidth: 0 });

/** One change to the file. YAML keeps its comments and order; JSON is written again, as JSON has no comments. */
export function editFlow(text: string, format: FlowFormat, change: (doc: Document) => void): string {
    const doc = parseDocument(text);
    if (doc.errors.length) throw new Error(doc.errors[0].message);
    change(doc);
    return write(doc, format);
}

/** Sets a value; `undefined` removes it */
export const setValue = (path: FlowPath, value: unknown) => (doc: Document) => {
    if (value === undefined) doc.deleteIn(path);
    else put(doc, path, doc.createNode(value));
};

/** Puts a step into a list, making the list when it is not there yet */
export const insertStep = (at: InsertAt, step: unknown) => (doc: Document) => {
    if (doc.hasIn(LINES)) setLines(keptLines(doc.toJS() as FlowValue))(doc);
    const list = doc.getIn(at.list, true);
    if (isSeq(list)) list.items.splice(Math.min(at.index, list.items.length), 0, doc.createNode(step));
    else put(doc, at.list, doc.createNode([step]));
};

export const removeAt = (path: FlowPath) => (doc: Document) => { doc.deleteIn(path); };

/** What a moved step gets: its `needs` set, taken out (undefined) or left */
export interface StepFix { needs: string[] | undefined | 'keep' }
const keyAt = (step: { items: { key: unknown }[] }, key: string) => step.items.findIndex(pair => isScalar(pair.key) && pair.key.value === key);
function fixStep(doc: Document, step: unknown, fix: StepFix) {
    if (!isMap(step)) return;
    if (fix.needs === 'keep') return;
    const at = keyAt(step, 'needs');
    if (fix.needs === undefined) { if (at >= 0) step.items.splice(at, 1); return; }
    const pair = doc.createPair('needs', fix.needs);
    if (at >= 0) step.items[at] = pair; else step.items.splice(keyAt(step, 'id') + 1, 0, pair);
}

/** Moves the steps at these places of a list, in the order given and as they are written (comments and style go with them), to the end of the
 * list `to`, or into a new chain kept apart (`LOOSE`) when there is none. Both lists are found before anything moves:
 * the one they go to may sit inside a later step of the same list. A chain kept apart that is left empty goes away. */
export const moveSteps = (from: FlowPath, places: number[], to: FlowPath | null, fixes: StepFix[]) => (doc: Document) => {
    const source = doc.getIn(from, true);
    if (!isSeq(source)) return;
    const seq = (items: unknown[]) => { const made = doc.createNode([]) as YAMLSeq; made.items = items; return made; };
    const found = to && doc.getIn(to, true), target = isSeq(found) ? found : seq([]);
    const chains = doc.getIn(LOOSE, true);
    // A new list is put in first: taking steps out changes the places its path names
    if (to && target !== found) put(doc, to, target);
    else if (!to) { if (isSeq(chains)) chains.items.push(target); else put(doc, LOOSE, seq([target])); }
    const moved = places.map(place => source.items[place]);
    source.items = source.items.filter((_, index) => !places.includes(index));
    moved.forEach((step, index) => fixStep(doc, step, fixes[index] ?? { needs: 'keep' }));
    if (!target.items.length) target.flow = false;
    target.items.push(...moved);
    if (!isSeq(chains) || source.items.length || !chains.items.includes(source)) return;
    chains.items = chains.items.filter(chain => chain !== source);
    if (!chains.items.length) doc.deleteIn(LOOSE);
};

/** Moves a list item up (-1) or down (+1) inside its list */
export const moveAt = (path: FlowPath, delta: number) => (doc: Document) => {
    const list = doc.getIn(path.slice(0, -1), true);
    const from = Number(path[path.length - 1]), to = from + delta;
    if (!isSeq(list) || to < 0 || to >= list.items.length) return;
    const [item] = list.items.splice(from, 1);
    list.items.splice(to, 0, item);
};

/** Gives a step an id first in its keys, as people write them */
export const setStepId = (path: FlowPath, id: string) => (doc: Document) => {
    const step = doc.getIn(path, true);
    if (!isMap(step)) return;
    step.delete('id');
    step.items.unshift(doc.createPair('id', id));
};

/** An id the Engine accepts (`format/check.rs` `valid_id`) */
export const ID_PATTERN = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

/**
 * A step's new id everywhere the file names it: its own `id`, every `needs` entry, every `steps.<id>` in a text, and
 * its moved place in `ui.cluaiz.positions`, its pinned output in `ui.cluaiz.pins`, its group in `ui.cluaiz.groups`, and
 * the same for the steps inside it that have no id (the Engine names them after it: `<id>.then.0`); comments and order stay. Only whole names change (`steps.b` not `steps.bb`).
 */
export const renameId = (path: FlowPath, from: string, to: string) => (doc: Document) => {
    setStepId(path, to)(doc);
    const refs = new RegExp(`(?<![\\w.])steps\\.${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`, 'g');
    visit(doc, {
        Pair(_, pair) {
            if (isScalar(pair.key) && pair.key.value === 'needs' && isSeq(pair.value))
                pair.value.items.forEach(item => { if (isScalar(item) && item.value === from) item.value = to; });
        },
        Scalar(_, node) { if (typeof node.value === 'string' && node.value.includes(`steps.${from}`)) node.value = node.value.replace(refs, `steps.${to}`); },
    });
    const under = (name: unknown, id: string) => name === id || (typeof name === 'string' && name.startsWith(`${id}.`));
    const follow = (node: unknown) => { if (isScalar(node) && under(node.value, from)) node.value = to + String(node.value).slice(from.length); };
    for (const part of ['positions', 'pins']) {
        const places = doc.getIn(['ui', 'cluaiz', part], true);
        if (!isMap(places)) continue;
        // A step deleted outside the canvas can leave its entry behind: two entries of one name make a file that does not read
        places.items = places.items.filter(pair => !under(isScalar(pair.key) ? pair.key.value : pair.key, to));
        places.items.forEach(pair => follow(pair.key));
    }
    const lines = doc.getIn(LINES, true);
    if (isSeq(lines)) lines.items.forEach(line => { if (isMap(line)) { follow(line.get('from', true)); follow(line.get('to', true)); } });
    const groups = doc.getIn(['ui', 'cluaiz', 'groups'], true);
    if (isSeq(groups)) groups.items.forEach(group => {
        const members = isMap(group) ? group.get('nodes', true) : null;
        if (isSeq(members)) members.items.forEach(follow);
    });
};

/** What the App keeps about steps that are gone (place, pinned output, group) goes too, so a later step that gets the same
 * id does not take it over; a group left empty goes away */
export const forgetSteps = (ids: string[]) => (doc: Document) => {
    const kept = (part: string) => doc.getIn(['ui', 'cluaiz', part], true), gone = new Set<unknown>(ids);
    const named = (node: unknown) => gone.has(isScalar(node) ? node.value : node);
    for (const part of ['positions', 'pins']) {
        const places = kept(part);
        if (!isMap(places)) continue;
        const count = places.items.length;
        places.items = places.items.filter(pair => !named(pair.key));
        if (count && !places.items.length) doc.deleteIn(['ui', 'cluaiz', part]);
    }
    const lines = kept('lines');
    if (isSeq(lines)) {
        lines.items = lines.items.filter(line => !isMap(line) || !(named(line.get('from')) || named(line.get('to'))));
        if (!lines.items.length) doc.deleteIn(LINES);
    }
    const groups = kept('groups');
    if (!isSeq(groups)) return;
    groups.items = groups.items.filter(group => {
        const members = isMap(group) ? group.get('nodes', true) : null;
        if (!isSeq(members) || !members.items.some(named)) return true;
        members.items = members.items.filter(item => !named(item));
        return members.items.length > 0;
    });
    if (!groups.items.length) doc.deleteIn(['ui', 'cluaiz', 'groups']);
};

/** Every id written in the file, so a new one never repeats one */
export function stepIds(value: unknown, into = new Set<string>()): Set<string> {
    if (Array.isArray(value)) value.forEach(item => stepIds(item, into));
    else if (isObject(value)) {
        if (typeof value.id === 'string') into.add(value.id);
        Object.values(value).forEach(item => stepIds(item, into));
    }
    return into;
}

/** An id the Engine accepts (letters, digits, _; a letter first) that the flow does not use yet */
export function freshId(base: string, used: Set<string>): string {
    const stem = base.replace(/[^A-Za-z0-9_]/g, '_').replace(/^[^A-Za-z]+/, '') || 'step';
    if (!used.has(stem)) return stem;
    let n = 2;
    while (used.has(`${stem}_${n}`)) n += 1;
    return `${stem}_${n}`;
}

/** A copy of a step with ids of its own, for every step inside it too */
export function copyWithIds(step: unknown, used: Set<string>): unknown {
    if (Array.isArray(step)) return step.map(item => copyWithIds(item, used));
    if (!isObject(step)) return step;
    const copy: FlowValue = {};
    for (const [key, value] of Object.entries(step)) {
        if (key === 'id' && typeof value === 'string') { const id = freshId(value, used); used.add(id); copy.id = id; }
        else copy[key] = copyWithIds(value, used);
    }
    return copy;
}

export const valueAt = (value: unknown, path: FlowPath): unknown =>
    path.reduce<unknown>((at, key) => (at !== null && typeof at === 'object' ? (at as Record<string | number, unknown>)[key] : undefined), value);

/** One part of the file as YAML text, for its editor */
export const toYaml = (value: unknown) => value === undefined ? '' : stringify(value, { lineWidth: 0 });

/** The lines a place of the file covers (`L12-L20`), so the chat can be pointed at them */
export function lineRange(text: string, path: FlowPath): string | null {
    const lines = new LineCounter();
    const doc = parseDocument(text, { lineCounter: lines });
    const node = doc.getIn(path, true) as { range?: [number, number, number] } | undefined;
    if (!node?.range) return null;
    const start = lines.linePos(node.range[0]).line;
    const end = lines.linePos(Math.max(node.range[0], node.range[1] - 1)).line;
    return start === end ? `L${start}` : `L${start}-L${end}`;
}

/** The pointer the Engine reports problems at (`/steps/1/with`) */
export const pointerOf = (path: FlowPath) => `/${path.map(part => String(part).replace(/~/g, '~0').replace(/\//g, '~1')).join('/')}`;
