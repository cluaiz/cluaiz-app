import { useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent, type ReactNode, type SyntheticEvent } from 'react';
import { createPortal } from 'react-dom';
import { toCssPx } from '@cluaiz/ui/utils';
import { matchHints, openReference, type Hint } from '../model/hints';
import { REFERENCE_TYPE } from './RunData';

type Field = HTMLInputElement | HTMLTextAreaElement;
const textField = (target: EventTarget | null): Field | null =>
    target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && ['text', 'search', 'url', ''].includes(target.type)) ? target : null;

/** Writes into a field React draws, as typing would: React reads the change from the input event */
function typeInto(field: Field, value: string, caret: number) {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')?.set;
    setter?.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.setSelectionRange(caret, caret);
}

interface Open { field: Field; start: number; matches: Hint[]; at: number; place: CSSProperties }
/** The tallest the list gets, in the App's pixels */
const LIST_HEIGHT = 256;

/** Under the field, or over it when there is more room there, in the App's own pixels (it can be zoomed) */
function placeOf(field: Field): CSSProperties {
    const box = field.getBoundingClientRect(), view = { width: toCssPx(window.innerWidth), height: toCssPx(window.innerHeight) };
    const width = Math.max(toCssPx(box.width), 260), top = toCssPx(box.top), below = view.height - toCssPx(box.bottom);
    const over = below < LIST_HEIGHT && top > below;
    return { left: Math.max(4, Math.min(toCssPx(box.left), view.width - width - 4)), width, maxHeight: Math.min(LIST_HEIGHT, (over ? top : below) - 6),
        ...(over ? { bottom: view.height - top + 2 } : { top: toCssPx(box.bottom) + 2 }) };
}

/**
 * The names a reference can use, listed under any text field inside it while a `${{` is open before the caret, as n8n's
 * expression editor completes `$json.` from the data it saw: arrow keys move, Enter or Tab takes one, Escape closes.
 * Taking a name ends the reference with ` }}` when it is not closed yet; typing `.` after it lists its fields.
 */
export function ExpressionHints({ hints, children }: { hints: Hint[]; children: ReactNode }) {
    const [open, setOpen] = useState<Open | null>(null);
    const latest = useRef(open);
    latest.current = open;

    const look = (event: SyntheticEvent) => {
        const field = textField(event.target);
        if (!field || field.selectionStart !== field.selectionEnd) { setOpen(null); return; }
        const caret = field.selectionStart ?? field.value.length;
        const reference = openReference(field.value.slice(0, caret));
        const matches = reference ? matchHints(hints, reference.query) : [];
        if (!reference || !matches.length) { setOpen(null); return; }
        setOpen(now => ({ field, start: reference.start, matches, at: now?.field === field && now.matches[now.at]?.text === matches[now.at]?.text ? now.at : 0, place: placeOf(field) }));
    };

    const take = (hint: Hint) => {
        const now = latest.current;
        if (!now) return;
        const { field, start } = now, caret = field.selectionStart ?? field.value.length;
        const after = field.value.slice(caret), closed = /^\s*}}/.test(after);
        const value = `${field.value.slice(0, start)}${hint.text}${closed ? '' : ' }}'}${after}`;
        setOpen(null);
        typeInto(field, value, start + hint.text.length);
        field.focus();
    };

    const keys = (event: KeyboardEvent) => {
        const now = latest.current;
        if (!now || event.target !== now.field) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault(); event.stopPropagation();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setOpen({ ...now, at: (now.at + step + now.matches.length) % now.matches.length });
        } else if (event.key === 'Enter' || event.key === 'Tab') {
            event.preventDefault(); event.stopPropagation(); take(now.matches[now.at]);
        } else if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setOpen(null); }
    };

    /** A field dragged from the logs, let go on a text field: its reference goes in at the caret (at the end when the
     * field was not being written in), as n8n maps a dragged field into the parameter it is dropped on */
    const drop = (event: DragEvent) => {
        const field = textField(event.target);
        const text = event.dataTransfer.getData(REFERENCE_TYPE);
        if (!field || !text) return;
        event.preventDefault();
        const at = document.activeElement === field ? field.selectionStart ?? field.value.length : field.value.length;
        const end = document.activeElement === field ? field.selectionEnd ?? at : at;
        field.focus();
        typeInto(field, `${field.value.slice(0, at)}${text}${field.value.slice(end)}`, at + text.length);
        delete document.body.dataset.mapping;
    };

    return <div className="contents" onDrop={drop} onDragOver={event => { if (textField(event.target) && event.dataTransfer.types.includes(REFERENCE_TYPE)) { event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; } }} onInput={look} onClick={look} onKeyUp={event => { if (!['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(event.key)) look(event); }}
        onKeyDownCapture={keys} onBlur={() => setTimeout(() => { if (latest.current && document.activeElement !== latest.current.field) setOpen(null); }, 120)}>
        {children}
        {open && createPortal(<ul role="listbox" aria-label="Names a reference can use" className="fixed z-[1000] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-primary)] py-1 shadow-[var(--shadow-overlay)]"
            style={open.place} onMouseDown={event => event.preventDefault()}>
            {open.matches.map((hint, index) => <li key={hint.text} role="option" aria-selected={index === open.at}
                className={`flex cursor-pointer items-baseline gap-2 px-2 py-1 text-xs ${index === open.at ? 'bg-[var(--state-hover)]' : ''}`}
                onMouseEnter={() => setOpen({ ...open, at: index })} onClick={() => take(hint)}>
                <span className="shrink-0 font-mono text-[var(--text-primary)]">{hint.text}</span>
                <span className="min-w-0 truncate text-[var(--text-muted)]">{hint.detail}</span>
            </li>)}
        </ul>, document.body)}
    </div>;
}
