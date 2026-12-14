import { useState } from 'react';
import { Caption, Feel, Pair, Sandbox } from './sandbox';

/** The state steps (tokens.css). `how` is what the class reacts to. */
export const STATE_STEPS: { name: string; value: string; how: string; use: string }[] = [
    { name: '--state-hover', value: 'text colour 6%', how: ':hover', use: 'the pointer is over the item' },
    { name: '--state-pressed', value: 'text colour 10%', how: ':active', use: 'the mouse button is held down' },
    { name: '--state-selected', value: 'same as hover', how: 'aria-selected, aria-current="page", aria-pressed, data-selected', use: 'the open chat, the active tab, a picked option' },
    { name: '--opacity-disabled', value: '0.5', how: ':disabled, aria-disabled', use: 'the item cannot be used now' },
];

const ROW = 'state-layer flex w-full items-center rounded-[var(--radius-md)] px-[var(--space-md)] py-[var(--space-sm)] text-left text-[length:var(--text-sm)] text-[var(--text-secondary)]';
const CHATS = ['Trip plan', 'Invoice draft', 'Model notes', 'Old export'];

/** Each state on its own, live: hover and press the first two, the third is selected, the fourth disabled. */
export function StepsDemo() {
    return (
        <Sandbox className="flex flex-wrap justify-center gap-[var(--space-xl)]">
            {STATE_STEPS.map((step, index) => (
                <div key={step.name} className="flex w-40 flex-col gap-[var(--space-sm)]">
                    <button className={ROW}
                        aria-selected={index === 2 ? true : undefined}
                        disabled={index === 3}>
                        {['Point at me', 'Press and hold', 'Selected', 'Disabled'][index]}
                    </button>
                    <Caption name={step.name} note={`${step.value}. ${step.use}.`} />
                </div>
            ))}
        </Sandbox>
    );
}

/** A real list: click a row to select it; the last row is disabled. Same classes on every theme. */
export function ListDemo({ theme }: { theme: string }) {
    const [open, setOpen] = useState(CHATS[0]);
    return (
        <Sandbox settings={{ theme }} className="flex justify-center">
            <div className="flex w-56 flex-col gap-[var(--space-xs)] rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] p-[var(--space-sm)]">
                {CHATS.map((chat, index) => (
                    <button key={chat} className={ROW}
                        aria-current={open === chat ? 'page' : undefined}
                        disabled={index === CHATS.length - 1}
                        onClick={() => setOpen(chat)}>
                        {chat}
                    </button>
                ))}
            </div>
        </Sandbox>
    );
}

/** Icon buttons with the same layer: square, a toggle that stays pressed, and a disabled one. */
export function IconButtonsDemo() {
    const [pinned, setPinned] = useState(false);
    const icon = (path: string) => (
        <svg viewBox="0 0 24 24" className="size-[var(--icon-md)]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
    );
    const BTN = 'state-layer inline-flex size-[var(--control-h-xs)] items-center justify-center rounded-[var(--radius-md)] text-[var(--text-secondary)]';
    return (
        <Sandbox className="flex flex-wrap items-center justify-center gap-[var(--space-xl)]">
            <div className="flex flex-col items-center gap-[var(--space-sm)]">
                <button className={BTN} aria-label="Copy">{icon('M8 8h12v12H8zM4 16V4h12')}</button>
                <Caption name="state-layer" note="hover and press" />
            </div>
            <div className="flex flex-col items-center gap-[var(--space-sm)]">
                <button className={BTN} aria-label="Pin" aria-pressed={pinned} onClick={() => setPinned(!pinned)}>{icon('M12 17v5M5 17h14l-2-5V4H7v8z')}</button>
                <Caption name='aria-pressed' note={pinned ? 'on: click to turn off' : 'off: click to pin'} />
            </div>
            <div className="flex flex-col items-center gap-[var(--space-sm)]">
                <button className={BTN} aria-label="Delete" disabled>{icon('M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3')}</button>
                <Caption name="disabled" note="faded, no hover" />
            </div>
        </Sandbox>
    );
}

const BAD_ROW = 'flex w-full items-center rounded-[var(--radius-md)] px-[var(--space-md)] py-[var(--space-sm)] text-left text-[length:var(--text-sm)] text-[var(--text-secondary)] transition-colors hover:bg-white/5';

export function StatesFeel() {
    const list = (cls: string) => (
        <div className="flex w-44 flex-col rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] p-[var(--space-xs)]">
            {CHATS.slice(0, 3).map(chat => <button key={chat} className={cls}>{chat}</button>)}
        </div>
    );
    return (
        <Feel>
            <Pair settings={{ theme: 'light' }}
                good={list(ROW)}
                bad={list(BAD_ROW)}
                goodNote="Light theme. The hover is made from the text colour, so it shows on any theme."
                badNote="Light theme. hover:bg-white/5 is white on white: point at the rows, nothing happens." />
            <Pair
                good={<div className="flex w-44 flex-col">{CHATS.slice(0, 3).map((chat, i) => <button key={chat} className={ROW} aria-current={i === 0 ? 'page' : undefined}>{chat}</button>)}</div>}
                bad={<div className="flex w-44 flex-col">{CHATS.slice(0, 3).map((chat, i) => <button key={chat} className={`${ROW} ${i === 0 ? '!bg-[var(--accent-color)] !text-[var(--accent-contrast,white)]' : ''}`}>{chat}</button>)}</div>}
                goodNote="The open chat is a faint accent. It is clearly picked and still calm."
                badNote="A solid accent row shouts louder than the Send button." />
            <Pair
                good={<button className={`${ROW} w-44 justify-center`} disabled>Export</button>}
                bad={<button className={`w-44 rounded-[var(--radius-md)] px-[var(--space-md)] py-[var(--space-sm)] text-[length:var(--text-sm)] text-[var(--text-muted)] opacity-30 transition-colors hover:bg-[var(--state-hover)]`}>Export</button>}
                goodNote="Disabled: half faded, no hover, the not-allowed pointer."
                badNote="opacity-30 and a hover: it reacts like it works, then does nothing." />
        </Feel>
    );
}
