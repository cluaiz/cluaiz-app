import { useState, type ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Caption, Feel, Pair, Sandbox } from './sandbox';

/** The three border widths (tokens.css) and the three strengths (tokens.css). */
export const BORDER_WIDTHS: { name: string; size: string; cls: string; use: string }[] = [
    { name: '--border-w-hair', size: '0.5px', cls: 'border-hair', use: 'table rows and thin dividers in dense lists' },
    { name: '--border-w-1', size: '1px', cls: 'border', use: 'the default: inputs, cards, panels, menus' },
    { name: '--border-w-2', size: '2px', cls: 'border-2', use: 'rare: a selected card, a drop target' },
];

export const BORDER_STRENGTHS: { name: string; cls: string; use: string }[] = [
    { name: '--border-subtle', cls: 'border-subtle', use: 'dividers inside a card, table rows, disabled fields' },
    { name: '--border-color', cls: 'border-default', use: 'inputs, cards, panels, menus at rest' },
    { name: '--border-strong', cls: 'border-strong', use: 'a field under the pointer' },
];

const BOX = 'flex h-20 w-40 items-end rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] p-[var(--space-sm)]';

export function WidthsDemo() {
    return (
        <Sandbox className="flex flex-wrap justify-center gap-[var(--space-xl)]">
            {BORDER_WIDTHS.map(item => (
                <div key={item.name} className="flex flex-col gap-[var(--space-sm)]">
                    <div className={`${BOX} ${item.cls} border-default`} />
                    <Caption name={`${item.name}: ${item.size}`} note={item.use} />
                </div>
            ))}
        </Sandbox>
    );
}

export function StrengthsDemo() {
    return (
        <Sandbox className="flex flex-wrap justify-center gap-[var(--space-xl)]">
            {BORDER_STRENGTHS.map(item => (
                <div key={item.name} className="flex flex-col gap-[var(--space-sm)]">
                    <div className={`${BOX} border ${item.cls}`} />
                    <Caption name={item.name} note={item.use} />
                </div>
            ))}
        </Sandbox>
    );
}

const FIELD = 'motion-border h-[var(--control-h)] w-56 rounded-[var(--radius-md)] bg-[var(--bg-secondary)] px-[var(--space-md)] text-[length:var(--text-base)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]';

/** One labelled field. */
function Labelled({ label, note, children }: { label: string; note: string; children: ReactNode }) {
    return (
        <label className="flex flex-col gap-[var(--space-sm)]">
            <span className="text-[length:var(--text-sm)] text-[var(--text-secondary)]">{label}</span>
            {children}
            <span className="text-[length:var(--text-xs)] text-[var(--text-muted)]">{note}</span>
        </label>
    );
}

/** The field states, all live: point at the first, click it, press Play for the error, the last one is disabled. */
export function FieldStates() {
    const [error, setError] = useState(false);
    return (
        <Sandbox className="flex flex-col items-center gap-[var(--space-xl)]">
            <div className="flex flex-wrap justify-center gap-[var(--space-xl)]">
                <Labelled label="Name" note="Point at it, then click it."><input className={FIELD} placeholder="Your name" /></Labelled>
                <Labelled label="Email" note={error ? 'Enter a valid email.' : 'Press Play for the error.'}><input className={FIELD} aria-invalid={error} defaultValue="me@" /></Labelled>
                <Labelled label="Workspace" note="Disabled."><input className={FIELD} disabled defaultValue="Personal" /></Labelled>
            </div>
            <Button size="sm" variant="outline" onClick={() => setError(!error)}>{error ? 'Play: fix' : 'Play: error'}</Button>
        </Sandbox>
    );
}

/** A wrapper field like the chat composer: the border is on the box, the textarea inside has none. */
export function WrapperField() {
    return (
        <Sandbox className="flex justify-center">
            <div className="motion-border flex w-full max-w-md flex-col gap-[var(--space-sm)] rounded-[var(--radius-xl)] bg-[var(--bg-secondary)] p-[var(--space-md)]">
                <textarea rows={2} className="resize-none bg-transparent text-[length:var(--text-base)] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]" placeholder="Ask anything. Click here: the whole box gets the accent border." />
                <div className="flex justify-end"><Button size="sm">Send</Button></div>
            </div>
        </Sandbox>
    );
}

const ROWS = ['Projects', 'Chats', 'Memory'];

export function BorderFeel() {
    return (
        <Feel>
            <Pair
                good={<input className={FIELD} placeholder="Click me" />}
                bad={<input className="h-[var(--control-h)] w-56 rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-[var(--space-md)] text-[length:var(--text-base)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-color)] focus:ring-[3px] focus:ring-[var(--accent-color)]" placeholder="Click me" />}
                goodNote="Focus changes only the colour of the 1px border, smoothly. The field keeps its size."
                badNote="Border plus a thick ring: the field jumps and looks heavy." />
            <Pair
                good={<div className="flex w-44 flex-col">{ROWS.map(row => <button key={row} className="motion-hover rounded-[var(--radius-md)] px-[var(--space-md)] py-[var(--space-sm)] text-left text-[length:var(--text-sm)] text-[var(--text-secondary)]">{row}</button>)}</div>}
                bad={<div className="flex w-44 flex-col gap-[var(--space-xs)]">{ROWS.map(row => <span key={row} className="rounded-[var(--radius-md)] border border-default px-[var(--space-md)] py-[var(--space-sm)] text-[length:var(--text-sm)] text-[var(--text-secondary)]">{row}</span>)}</div>}
                goodNote="List rows have no border: the row under the pointer gets a background."
                badNote="A box around every row: lines everywhere, the words get lost." />
            <Pair
                good={<div className="flex w-48 flex-col gap-[var(--space-sm)] rounded-[var(--radius-lg)] border border-default bg-[var(--bg-secondary)] p-[var(--space-md)]">{['Model', 'Memory'].map(item => <span key={item} className="rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] px-[var(--space-md)] py-[var(--space-sm)] text-[length:var(--text-sm)]">{item}</span>)}</div>}
                bad={<div className="flex w-48 flex-col gap-[var(--space-sm)] rounded-[var(--radius-lg)] border border-default bg-[var(--bg-secondary)] p-[var(--space-md)]">{['Model', 'Memory'].map(item => <span key={item} className="rounded-[var(--radius-md)] border border-strong px-[var(--space-md)] py-[var(--space-sm)] text-[length:var(--text-sm)]">{item}</span>)}</div>}
                goodNote="Inside a bordered card, items are told apart by a darker surface, not another border."
                badNote="A border inside a border: the eye counts lines, not content." />
        </Feel>
    );
}
