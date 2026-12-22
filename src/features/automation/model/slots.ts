import type { Hint } from './hints';
import { setValue, valueAt, type FlowPath, type FlowValue } from './flowDoc';
import { isAlias, isMap, isScalar, isSeq, type Document } from 'yaml';

/**
 * What a step takes besides the line it runs on, as n8n gives its AI nodes inputs of their own (`Agent/V2/utils.ts`
 * `getInputs`: chat model, memory, tool, output parser): each input takes only certain things, some just one. Here each is a
 * field of the step that the Engine reads (`format/tables.rs` `ASK_FIELDS`, `AGENT_FIELDS`, `approve`), so nothing new is
 * written for it. An `ask` may have tools (up to 3 rounds); an agent needs its list. A chat to keep the exchange in
 * (`session`) is a field of the node window, not an input: it is one chat, picked or named.
 */
export type SlotId = 'model' | 'tools' | 'data' | 'answer' | 'notify';
export interface Slot {
    id: SlotId; label: string; field: string;
    /** Takes more than one */
    many?: boolean;
    /** The Engine refuses the step without it */
    required?: boolean;
    /** What happens without it */
    empty: string;
}
const MODEL: Slot = { id: 'model', label: 'Model', field: 'model', empty: 'The default chat model answers' };
const DATA: Slot = { id: 'data', label: 'Data', field: 'with', many: true, empty: 'The model gets no data, only its instruction' };
const ANSWER: Slot = { id: 'answer', label: 'Answer', field: 'output_schema', empty: 'The answer is free text' };
export const SLOTS: Record<string, Slot[]> = {
    ask: [MODEL, { id: 'tools', label: 'Tools', field: 'tools', many: true, empty: 'The model answers without tools' }, DATA, ANSWER],
    agent: [MODEL, { id: 'tools', label: 'Tools', field: 'tools', many: true, required: true, empty: 'An agent needs at least one tool to work with' }, DATA, ANSWER],
    approve: [{ id: 'notify', label: 'Notify', field: 'notify', empty: 'The question shows in the App only' }],
};

/** One thing in an input: a model, a tool, a value */
export interface SlotItem { title: string; detail: string }
export interface SlotView extends Slot { items: SlotItem[] }

const isObject = (value: unknown): value is FlowValue => value !== null && typeof value === 'object' && !Array.isArray(value);
const short = (value: unknown) => { const text = typeof value === 'string' ? value : JSON.stringify(value) ?? ''; return text.replace(/^\$\{\{\s*|\s*\}\}$/g, ''); };
/** A list of tools; one written as a text counts as a list of that one, so it is seen and not lost */
const listOf = (value: unknown): unknown[] => Array.isArray(value) ? value : value === undefined || value === null || value === '' ? [] : [value];
const lastPart = (name: string) => name.split(/[/:]/).filter(Boolean).pop() ?? name;

function itemsOf(slot: Slot, value: unknown): SlotItem[] {
    if (value === undefined || value === null || value === '') return [];
    if (slot.id === 'tools') return listOf(value).map(tool => ({ title: lastPart(String(tool)), detail: String(tool) }));
    if (slot.id === 'data') return isObject(value) ? Object.entries(value).map(([key, item]) => ({ title: key, detail: short(item) })) : [{ title: 'data', detail: short(value) }];
    if (slot.id === 'answer') {
        const fields = isObject(value) && isObject(value.properties) ? Object.keys(value.properties) : [];
        return [{ title: fields.length ? fields.join(', ') : 'JSON', detail: `JSON${fields.length ? ` with ${fields.join(', ')}` : ''}` }];
    }
    return [{ title: lastPart(String(value)), detail: String(value) }];
}

/** The inputs of a step and what is in each; none for a kind that takes only its line */
export const slotsOf = (kind: string, step: FlowValue): SlotView[] => (SLOTS[kind] ?? []).map(slot => ({ ...slot, items: itemsOf(slot, step[slot.field]) }));

/** Where the inputs and what is in them are drawn, from the card's corner: the inputs along its lower side, under them one row of
 * what they hold with a "+" for each that takes more. The card and its layout share it. */
export const SLOT = { step: 72, card: 100, row: 158, size: 56, item: 88, plus: 36, height: 256 };
export interface SlotPlaces {
    /** The card's own width */
    card: number;
    /** With the row under it */
    width: number;
    dots: number[];
    items: { slot: number; index: number; x: number }[];
    plus: { slot: number; x: number }[];
}
export function slotPlaces(slots: Pick<SlotView, 'many' | 'items'>[]): SlotPlaces {
    const card = Math.max(200, slots.length * SLOT.step), gap = card / slots.length;
    const items: SlotPlaces['items'] = [], plus: SlotPlaces['plus'] = [];
    let x = 0;
    slots.forEach((slot, at) => {
        // An input's first thing or "+" stands under its dot, or right after those of the input before it
        const first = slot.items.length ? SLOT.item : SLOT.plus;
        x = Math.max(x, gap * (at + 0.5) - first / 2);
        slot.items.forEach((_, index) => { items.push({ slot: at, index, x: x + SLOT.item / 2 }); x += SLOT.item; });
        if (slot.many || !slot.items.length) { plus.push({ slot: at, x: x + SLOT.plus / 2 }); x += SLOT.plus; }
    });
    return { card, width: Math.max(card, x), dots: slots.map((_, at) => gap * (at + 0.5)), items, plus };
}

/** What can be put into an input */
export type SlotPick = { type: 'model'; model: string } | { type: 'tool'; ref: string } | { type: 'data'; name: string; ref: string } | { type: 'answer'; title: string; schema: FlowValue };
type Edit = (doc: Document) => void;
/** Whether an input takes this kind of thing, also when it holds it already */
export const takes = (slot: SlotId, item: SlotPick) => slot === 'notify' || slot === 'tools' ? item.type === 'tool' : slot === item.type;

/** A field written as an alias (`with: *shared`) gets a copy of its own first, so a change stays in this step */
const own = (path: FlowPath, value: unknown): Edit => doc => { if (isAlias(doc.getIn(path, true))) doc.setIn(path, doc.createNode(value)); };

/** The tools of a step: only what changes is written, so comments between the others stay */
export const setTools = (flow: FlowValue, path: FlowPath, tools: unknown[]): Edit => doc => {
    const at = [...path, 'tools'], now = valueAt(flow, at);
    own(at, now)(doc);
    const list = doc.getIn(at, true);
    if (!isSeq(list) || !Array.isArray(now)) { setValue(at, tools)(doc); return; }
    const kept = list.items.filter((_, index) => tools.includes(now[index]));
    list.items = [...kept, ...tools.filter(tool => !now.includes(tool)).map(tool => doc.createNode(tool))];
};

export function fillSlot(flow: FlowValue, path: FlowPath, slot: SlotId, item: SlotPick): Edit | null {
    const now = (field: string) => valueAt(flow, [...path, field]);
    if (slot === 'model' && item.type === 'model') return setValue([...path, 'model'], item.model);
    if (slot === 'notify' && item.type === 'tool') return setValue([...path, 'notify'], item.ref);
    if (slot === 'answer' && item.type === 'answer') return setValue([...path, 'output_schema'], item.schema);
    if (slot === 'tools' && item.type === 'tool') {
        const list = listOf(now('tools'));
        return list.includes(item.ref) ? null : setTools(flow, path, [...list, item.ref]);
    }
    if (slot === 'data' && item.type === 'data') {
        const data = now('with'), kept: FlowValue = isObject(data) ? data : data === undefined || data === null || data === '' ? {} : { data }, ref = `\${{ ${item.ref} }}`;
        if (Object.values(kept).includes(ref)) return null;
        let name = item.name, count = 2;
        while (name in kept) name = `${item.name}_${count++}`;
        return doc => {
            own([...path, 'with'], data)(doc);
            if (isObject(data)) setValue([...path, 'with', name], ref)(doc); else setValue([...path, 'with'], { ...kept, [name]: ref })(doc);
        };
    }
    return null;
}

/** Takes one thing out of an input; a list of tools stays, as the Engine asks for one */
export function clearSlot(flow: FlowValue, path: FlowPath, slot: SlotId, index: number): Edit {
    const field = [...Object.values(SLOTS).flat()].find(item => item.id === slot)!.field, value = valueAt(flow, [...path, field]);
    if (slot === 'tools') return setTools(flow, path, listOf(value).filter((_, at) => at !== index));
    if (slot === 'data' && isObject(value) && Object.keys(value).length > 1) return doc => {
        own([...path, field], value)(doc);
        const map = doc.getIn([...path, field], true), key = Object.keys(value)[index];
        // Found by its text: a key can be written as a number
        if (isMap(map)) map.items = map.items.filter(pair => String(isScalar(pair.key) ? pair.key.value : pair.key) !== key);
    };
    return setValue([...path, field], undefined);
}

/** What the Data input can take in a step: the results of the steps before it, what started the run, kept values and loop items
 * (`expressionHints` lists only what the Engine lets this step read) */
export function dataChoices(hints: Hint[]): { name: string; ref: string; detail: string }[] {
    const whole = (text: string) => /^steps(\.\w+|\["[^"]+"\])\.output$/.test(text) || text === 'trigger' || /^(inputs|vars)\.\w+$/.test(text) || !/^(steps|trigger|inputs|vars|run|now)\b/.test(text);
    // A value kept by a step that has not run by then is not there yet
    const ran = (hint: Hint) => { const by = /^kept by (\w+)$/.exec(hint.detail)?.[1]; return !hint.text.startsWith('vars.') || !by || hints.some(other => other.text === `steps.${by}.output`); };
    return hints.filter(hint => whole(hint.text) && ran(hint)).map(hint => ({ ref: hint.text, name: /^steps\.(\w+)\.output$/.exec(hint.text)?.[1] ?? hint.text.split('.').pop()!.replace(/\W+/g, '_'),
        detail: hint.text.endsWith('.output') ? `What the step ${hint.text.slice(6, -7)} gave` : hint.detail }));
}

/** Answer shapes to start from: the model is asked again until its answer fits, and later steps read its fields */
const shape = (properties: Record<string, FlowValue>): FlowValue => ({ type: 'object', properties, required: Object.keys(properties) });
export const ANSWER_SHAPES: { title: string; detail: string; schema: FlowValue }[] = [
    { title: 'Yes or no', detail: 'yes (true or false) and the reason: for an If step after it', schema: shape({ yes: { type: 'boolean' }, reason: { type: 'string' } }) },
    { title: 'Title and summary', detail: 'title and summary', schema: shape({ title: { type: 'string' }, summary: { type: 'string' } }) },
    { title: 'List', detail: 'items, a list of texts: for a For each step after it', schema: shape({ items: { type: 'array', items: { type: 'string' } } }) },
    { title: 'Label', detail: 'label and confidence from 0 to 1: for a Switch step after it', schema: shape({ label: { type: 'string' }, confidence: { type: 'number' } }) },
];
