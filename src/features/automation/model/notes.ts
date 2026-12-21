import type { Document } from 'yaml';
import { setValue, valueAt, type FlowPath, type FlowValue } from './flowDoc';

/** A sticky note on the canvas, kept in the App's part of the file: the Engine never reads `ui`, so a note changes no run */
export interface StickyNote { id: string; text: string; x: number; y: number; width: number; height: number; color: NoteColor }
/** One of the seven quick colours by its number, or any colour as `#rrggbb` */
export type NoteColor = number | string;

export const NOTES: FlowPath = ['ui', 'cluaiz', 'notes'];
/** A note's canvas node id starts with this, so it never meets a step id (step ids have no colon) */
export const NOTE_PREFIX = 'note:';
/** n8n's new sticky size and its smallest (`constants/nodes.ts` DEFAULT_STICKY_WIDTH/HEIGHT, `CanvasNodeStickyNote.vue` NodeResizer) */
export const NOTE_SIZE = { width: 240, height: 160 };
export const NOTE_MIN = { width: 150, height: 80 };
/** The quick colours, as n8n's seven sticky colours: yellow (1, the default), orange, red, green, blue, purple, grey */
export const NOTE_TINTS = ['#f59e0b', '#f97316', '#ef4444', '#22c55e', '#0ea5e9', '#a855f7', '#71717a'];
/** A note's colour as `#rrggbb` */
export const noteTint = (color: NoteColor) => typeof color === 'string' ? color : NOTE_TINTS[color - 1] ?? NOTE_TINTS[0];
/** A colour as it is kept: a quick colour by its number */
export const noteColor = (hex: string): NoteColor => NOTE_TINTS.indexOf(hex) + 1 || hex;
const readColor = (value: unknown): NoteColor => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? noteColor(value.toLowerCase())
    : Math.min(NOTE_TINTS.length, Math.max(1, Math.round(number(value, 1))));
/** The first text of a new note, as n8n's new sticky tells how to change it */
export const NOTE_TEXT = '## Note\n**Double-click** to change this text.';

type Edit = (doc: Document) => void;
const isObject = (value: unknown): value is FlowValue => value !== null && typeof value === 'object' && !Array.isArray(value);
const number = (value: unknown, fallback: number) => typeof value === 'number' && Number.isFinite(value) ? value : fallback;

/** The notes kept in the file; a note written by hand without some fields gets the defaults */
export function notesOf(flow: FlowValue | null): StickyNote[] {
    const stored = valueAt(flow, NOTES);
    return (Array.isArray(stored) ? stored : []).filter(isObject).map((note, index) => ({
        id: typeof note.id === 'string' && note.id ? note.id : `n${index + 1}`,
        text: typeof note.text === 'string' ? note.text : '',
        x: number(note.x, 0), y: number(note.y, 0),
        width: Math.max(NOTE_MIN.width, number(note.width, NOTE_SIZE.width)),
        height: Math.max(NOTE_MIN.height, number(note.height, NOTE_SIZE.height)),
        color: readColor(note.color),
    }));
}

/** A note as it is written: the default colour is left out */
const stored = (note: StickyNote) => {
    const { color, ...rest } = note;
    return color === 1 ? rest : { ...rest, color };
};
const write = (notes: StickyNote[]): Edit => setValue(NOTES, notes.length ? notes.map(stored) : undefined);

/** The first free `nN` */
const freeNoteId = (notes: StickyNote[]) => {
    const used = new Set(notes.map(note => note.id));
    let count = notes.length + 1;
    while (used.has(`n${count}`)) count += 1;
    return `n${count}`;
};

/** How far a pasted note stands from the one it was copied from, so both are seen */
const PASTE_SHIFT = 40;
/** Notes copied from a canvas (or a whole file) added to this one, each with a new id; a place already taken is stepped over */
export function pasteNotes(flow: FlowValue, copied: StickyNote[]): { edit: Edit; ids: string[] } {
    const notes = notesOf(flow), ids: string[] = [];
    for (const note of copied) {
        let { x, y } = note;
        while (notes.some(other => other.x === x && other.y === y)) { x += PASTE_SHIFT; y += PASTE_SHIFT; }
        const id = freeNoteId(notes);
        ids.push(id);
        notes.push({ ...note, id, x, y });
    }
    return { ids, edit: write(notes) };
}
/** These notes as they are written in a file: what Ctrl+C puts on the clipboard beside the steps */
export const copiedNotes = (flow: FlowValue, ids: string[]) => notesOf(flow).filter(note => ids.includes(note.id)).map(stored);

/** A new note with its top left corner here */
export function addNote(flow: FlowValue, at: { x: number; y: number }, text = NOTE_TEXT): { edit: Edit; id: string } {
    const notes = notesOf(flow), id = freeNoteId(notes);
    return { id, edit: write([...notes, { id, text, x: Math.round(at.x), y: Math.round(at.y), ...NOTE_SIZE, color: 1 }]) };
}

/** Changes to notes (text, colour, place, size) as one edit; a size below the smallest is raised to it */
export function changeNotes(flow: FlowValue, changes: Record<string, Partial<Omit<StickyNote, 'id'>>>): Edit {
    return write(notesOf(flow).map(note => {
        const change = changes[note.id];
        if (!change) return note;
        const next = { ...note, ...change };
        return { ...next, x: Math.round(next.x), y: Math.round(next.y),
            width: Math.max(NOTE_MIN.width, Math.round(next.width)), height: Math.max(NOTE_MIN.height, Math.round(next.height)) };
    }));
}

export const removeNotes = (flow: FlowValue, ids: string[]): Edit => write(notesOf(flow).filter(note => !ids.includes(note.id)));

/** The note ids among canvas node ids, and the other ids */
export function splitNoteIds(ids: string[]): { notes: string[]; rest: string[] } {
    return { notes: ids.filter(id => id.startsWith(NOTE_PREFIX)).map(id => id.slice(NOTE_PREFIX.length)), rest: ids.filter(id => !id.startsWith(NOTE_PREFIX)) };
}
