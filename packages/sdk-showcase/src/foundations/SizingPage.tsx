import { useState, type CSSProperties } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Caption, Feel, Pair, Sandbox } from './sandbox';

/** Control heights (tokens.css --control-h-*): buttons, inputs and selects on one line take the same step. */
export const CONTROL_STEPS: { name: string; size: string; px: number; use: string }[] = [
    { name: '--control-h-xs', size: '1.75rem', px: 28, use: 'dense toolbars, icon buttons in rows and message actions' },
    { name: '--control-h-sm', size: '2rem', px: 32, use: 'buttons and inputs inside cards, menus and settings rows' },
    { name: '--control-h-md', size: '2.5rem', px: 40, use: 'the default: form inputs, selects, the main buttons of a dialog' },
    { name: '--control-h-lg', size: '2.75rem', px: 44, use: 'the one main action of a page, touch screens' },
];

/** Icon sizes (tokens.css --icon-*), each with the text size it sits next to. */
export const ICON_STEPS: { name: string; size: string; text: string; use: string }[] = [
    { name: '--icon-xs', size: '12px', text: '--text-2xs', use: 'badges, counters, meta text' },
    { name: '--icon-sm', size: '14px', text: '--text-sm', use: 'menus, list rows, small buttons' },
    { name: '--icon-md', size: '16px', text: '--text-base', use: 'buttons, inputs, the default icon' },
    { name: '--icon-lg', size: '20px', text: '--text-xl', use: 'titles, empty states, the sidebar rail' },
];

/** Layout widths: the sidebar (tokens.css) and the reading width (tokens.css). */
export const LAYOUT_SIZES: { name: string; size: string; use: string }[] = [
    { name: '--sidebar-w', size: '352px', use: 'sidebar open' },
    { name: '--sidebar-w-collapsed', size: '52px', use: 'sidebar closed to its icon rail' },
    { name: '--reading-w', size: '70ch', use: 'longest line of chat and docs text' },
];

/** Stripes in a theme colour: how the page marks the area a step measures (same as the Spacing page). */
const stripes = (color: string): CSSProperties => ({ backgroundImage: `repeating-linear-gradient(135deg, var(${color}) 0 1.5px, transparent 1.5px 6px)` });

/** A small icon drawn inline (a star), so the page needs no icon import. */
function Icon({ size }: { size: string }) {
    return (
        <svg style={{ width: `var(${size})`, height: `var(${size})` }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
        </svg>
    );
}

const FIELD = 'motion-border rounded-[var(--radius-md)] bg-[var(--bg-secondary)] px-[var(--space-md)] text-[length:var(--text-sm)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]';
const ACTION = 'rounded-[var(--radius-md)] bg-[var(--accent-color)] px-[var(--space-md)] text-[length:var(--text-sm)] font-medium text-[var(--accent-contrast)]';

/** One control height: an input and a button at exactly that height, with a ruler showing it. */
export function ControlStep({ name }: { name: string }) {
    const step = CONTROL_STEPS.find(item => item.name === name)!;
    const h = { height: `var(${name})` };
    return (
        <Sandbox className="flex flex-col items-center gap-[var(--space-lg)]">
            <div className="flex items-center gap-[var(--space-sm)]">
                <span className="w-1 rounded-[var(--radius-full)]" style={{ ...h, ...stripes('--accent-color') }} />
                <input className={`${FIELD} w-48`} style={h} placeholder="Search chats" />
                <button className={ACTION} style={h}>Search</button>
            </div>
            <Caption name={`${name}: ${step.size} (${step.px}px)`} note={step.use} />
        </Sandbox>
    );
}

export function IconsDemo() {
    return (
        <Sandbox className="flex flex-wrap justify-center gap-[var(--space-2xl)]">
            {ICON_STEPS.map(item => (
                <div key={item.name} className="flex flex-col items-start gap-[var(--space-sm)]">
                    <span className="flex items-center gap-[var(--space-sm)]" style={{ fontSize: `var(${item.text})` }}><Icon size={item.name} />Starred</span>
                    <Caption name={`${item.name}: ${item.size}`} note={`with ${item.text}: ${item.use}`} />
                </div>
            ))}
        </Sandbox>
    );
}

/** A 14px icon inside a 28px click area, the area striped. */
function Target({ area }: { area: boolean }) {
    return (
        <span className="flex items-center justify-center rounded-[var(--radius-md)] text-[var(--text-secondary)]"
            style={area ? { width: 'var(--control-h-xs)', height: 'var(--control-h-xs)', ...stripes('--accent-color') } : { width: 'var(--icon-sm)', height: 'var(--icon-sm)', outline: '1px dashed var(--text-muted)' }}>
            <Icon size="--icon-sm" />
        </span>
    );
}

export function TargetDemo() {
    return (
        <Sandbox className="flex flex-col items-center gap-[var(--space-lg)]">
            <div className="flex items-center gap-[var(--space-xs)] rounded-[var(--radius-md)] bg-[var(--bg-secondary)] p-[var(--space-xs)]">
                <Target area /><Target area /><Target area />
            </div>
            <Caption name="Click area: --control-h-xs (28px)" note="The striped square is what the pointer can hit. The icon is 14px, the area is 28px." />
        </Sandbox>
    );
}

const TEXT = 'Cluaiz keeps a short summary of each chat, so a new chat can start from what you already said. You can turn this off in Settings, or delete one summary at a time from the Memory page, and nothing else in the chat changes.';

export function ReadingDemo() {
    const [limit, setLimit] = useState(true);
    return (
        <Sandbox className="flex flex-col items-center gap-[var(--space-lg)]">
            <p className="text-[length:var(--text-base)] leading-relaxed transition-[max-width] duration-slow" style={{ maxWidth: limit ? 'var(--reading-w)' : '100%' }}>{TEXT}</p>
            <Button size="sm" variant="outline" onClick={() => setLimit(!limit)}>{limit ? 'Play: no limit' : 'Play: 70ch'}</Button>
        </Sandbox>
    );
}

export function SidebarDemo() {
    const [open, setOpen] = useState(true);
    return (
        <Sandbox className="flex flex-col items-center gap-[var(--space-lg)]">
            <div className="flex h-32 w-full max-w-2xl overflow-hidden rounded-[var(--radius-lg)] border border-default">
                <aside className="motion-width shrink-0 border-r border-default bg-[var(--bg-secondary)] p-[var(--space-sm)] font-mono text-[length:var(--text-xs)] text-[var(--text-muted)]"
                    style={{ width: open ? 'var(--sidebar-w)' : 'var(--sidebar-w-collapsed)' }}>{open ? '--sidebar-w: 352px' : '52'}</aside>
                <div className="flex-1 bg-[var(--bg-primary)]" />
            </div>
            <Button size="sm" variant="outline" onClick={() => setOpen(!open)}>{open ? 'Play: close' : 'Play: open'}</Button>
        </Sandbox>
    );
}

export function SizingFeel() {
    return (
        <Feel>
            <Pair
                good={<div className="flex items-center gap-[var(--space-sm)]"><input className={`${FIELD} w-40`} style={{ height: 'var(--control-h-md)' }} placeholder="Email" /><button className={ACTION} style={{ height: 'var(--control-h-md)' }}>Invite</button></div>}
                bad={<div className="flex items-center gap-[var(--space-sm)]"><input className={`${FIELD} w-40`} style={{ height: 'var(--control-h-md)' }} placeholder="Email" /><button className={ACTION} style={{ height: 'var(--control-h-xs)' }}>Invite</button></div>}
                goodNote="Input and button on one line take the same height step: one clean line."
                badNote="Different heights on one line: the row looks broken." />
            <Pair
                good={<div className="flex gap-[var(--space-xs)] rounded-[var(--radius-md)] bg-[var(--bg-secondary)] p-[var(--space-xs)]"><Target area /><Target area /><Target area /></div>}
                bad={<div className="flex gap-[var(--space-xs)] rounded-[var(--radius-md)] bg-[var(--bg-secondary)] p-[var(--space-xs)]"><Target area={false} /><Target area={false} /><Target area={false} /></div>}
                goodNote="Small icon, big enough area (28px): easy to hit. WCAG 2.2 asks for at least 24px."
                badNote="The area is only the 14px icon: easy to miss, easy to hit the wrong one." />
        </Feel>
    );
}
