import { memo, useEffect, useRef, useState, type MouseEvent } from 'react';
import { NodeResizer, type Node, type NodeProps } from '@xyflow/react';
import { Lucide } from '@cluaiz/ui/icon';
import { IconButton } from '@cluaiz/ui/button';
import { Tooltip } from '@cluaiz/ui/feedback';
import { MarkdownRenderer } from '@cluaiz/ui/markdown';
import { ColorPicker } from '@cluaiz/ui/picker';
import { Dropdown } from '@cluaiz/ui/select';
import { noteColor, noteTint, NOTE_MIN, NOTE_PREFIX, NOTE_TINTS, type StickyNote } from '../model/notes';
import { useCanvas } from './canvasContext';

/** How long the picker rests before the colour goes into the file: a drag in it gives a colour on every move */
const COLOR_REST_MS = 200;

type NoteData = StickyNote & { editing?: boolean } & Record<string, unknown>;

/** Each note as a canvas node behind the cards, sized as it was saved */
export function noteNodes(notes: StickyNote[], selected: Set<string>, editing: string | null): Node[] {
    return notes.map(note => ({
        id: `${NOTE_PREFIX}${note.id}`, type: 'sticky', position: { x: note.x, y: note.y }, data: { ...note, editing: note.id === editing },
        width: note.width, height: note.height, zIndex: -2, selected: selected.has(`${NOTE_PREFIX}${note.id}`),
        deletable: true, draggable: note.id !== editing, dragHandle: undefined,
    }));
}

/** A sticky note, as n8n's (`CanvasNodeStickyNote.vue`): markdown text, a double-click edits it (Escape or a click
 * outside ends that), the corners and sides resize it, the bar over it changes its colour or deletes it */
export const StickyNode = memo(({ id, data, selected }: NodeProps<Node<NoteData>>) => {
    const { onNote } = useCanvas();
    const [editing, setEditing] = useState(false);
    const [text, setText] = useState(data.text);
    /** The colour being picked, shown at once and written when the picker rests */
    const [picked, setPicked] = useState<string | null>(null);
    const box = useRef<HTMLTextAreaElement>(null);
    useEffect(() => { if (!editing) setText(data.text); }, [data.text, editing]);
    useEffect(() => { if (editing) { box.current?.focus(); box.current?.select(); } }, [editing]);
    // A note just made opens for writing, as n8n's new sticky does
    useEffect(() => { if (data.editing) setEditing(true); }, [data.editing]);
    const noteId = id.slice(NOTE_PREFIX.length);
    const done = () => { setEditing(false); if (text !== data.text) onNote?.(noteId, { text }); else onNote?.(noteId, {}); };
    const tint = picked ?? noteTint(data.color);
    const write = useRef<() => void>(() => {});
    write.current = () => { if (picked && picked !== noteTint(data.color)) onNote?.(noteId, { color: noteColor(picked) }); };
    useEffect(() => {
        if (!picked) return;
        const timer = setTimeout(() => write.current(), COLOR_REST_MS);
        return () => clearTimeout(timer);
    }, [picked]);
    // The file has the last word: the colour just written, or the one an undo brings back
    useEffect(() => setPicked(null), [data.color]);
    const stop = (event: MouseEvent) => event.stopPropagation();
    return <>
        <NodeResizer isVisible={selected && !editing} minWidth={NOTE_MIN.width} minHeight={NOTE_MIN.height} lineClassName="flow-note-resize" handleClassName="flow-note-handle"
            onResizeEnd={(_, size) => onNote?.(noteId, { x: size.x, y: size.y, width: size.width, height: size.height })} />
        <div className={`flow-note group/note relative h-full w-full rounded-lg border ${selected ? 'is-selected' : ''}`} data-note={noteId}
            style={{ background: `color-mix(in oklab, ${tint} 16%, var(--bg-secondary))`, borderColor: `color-mix(in oklab, ${tint} 45%, var(--border-color))` }}
            onDoubleClick={event => { event.stopPropagation(); setEditing(true); }}>
            {editing
                ? <textarea ref={box} aria-label="Note text" value={text} onChange={event => setText(event.target.value)}
                    onBlur={done} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); done(); } event.stopPropagation(); }}
                    className="nodrag nowheel nopan h-full w-full resize-none rounded-lg bg-transparent p-3 text-sm text-[var(--text-primary)] outline-none" />
                : <div className="flow-note-text nowheel h-full w-full overflow-auto p-3 text-sm text-[var(--text-primary)]">
                    {data.text.trim() ? <MarkdownRenderer content={data.text} /> : <span className="text-[var(--text-muted)]">Double-click to write a note</span>}
                </div>}
            {!editing && <div className="flow-note-bar nodrag nopan absolute -top-9 right-0 flex items-center rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-primary)] px-0.5"
                onClick={stop} onDoubleClick={stop}>
                <Tooltip title="Change the text"><IconButton size="xs" aria-label="Change the note's text" onClick={() => setEditing(true)}><Lucide.Pencil /></IconButton></Tooltip>
                {/* Opens to the right, so the note it colours stays in sight */}
                <Dropdown popupRole="dialog" align="start" aria-label="Note colour"
                    trigger={<IconButton size="xs" title="Change the colour" aria-label="Change the note's colour"><Lucide.Palette /></IconButton>}>
                    <ColorPicker value={tint} onChange={setPicked} swatches={NOTE_TINTS} />
                </Dropdown>
                <Tooltip title="Delete the note"><IconButton size="xs" aria-label="Delete the note" onClick={() => onNote?.(noteId, 'delete')}><Lucide.Trash2 /></IconButton></Tooltip>
            </div>}
        </div>
    </>;
});
