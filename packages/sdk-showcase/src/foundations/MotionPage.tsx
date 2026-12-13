import { useState, type CSSProperties, type ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Caption, Feel, Pair, Sandbox } from './sandbox';

/** The three durations and the one curve (tokens.css; motionDuration and motionEase in @cluaiz/ui/motion). */
export const MOTION_VARS: { name: string; value: string; use: string }[] = [
    { name: '--motion-fast', value: '150ms', use: 'hover, press, switches, colour changes' },
    { name: '--motion-normal', value: '200ms', use: 'fades, menus, popovers, tooltips' },
    { name: '--motion-slow', value: '300ms', use: 'drawers, sidebar width, expand and collapse' },
    { name: '--ease-standard', value: 'cubic-bezier(0, 0, 0.2, 1)', use: 'things appearing or moving: starts fast, settles gently' },
    { name: '--ease-exit', value: 'cubic-bezier(0.4, 0, 1, 1)', use: 'things leaving: starts slow, speeds up and is gone' },
    { name: '--ease-spring', value: 'linear(...) spring', use: 'press and toggles: a small overshoot, then settles (ToggleSwitch spring)' },
];

const t = (props: string[], speed: string) => props.map(p => `${p} var(${speed}) var(--ease-standard)`).join(', ');


/** One motion's preview: the theme sandbox, the demo in the middle, and a Play button when it needs one. */
function Stage({ onPlay, label = 'Play', children }: { onPlay?: () => void; label?: string; children: ReactNode }) {
    return (
        <Sandbox className="flex flex-col items-center gap-[var(--space-lg)]">
            <div className="flex h-32 w-full items-center justify-center overflow-hidden">{children}</div>
            {onPlay && <Button size="sm" variant="outline" onClick={onPlay}>{label}</Button>}
        </Sandbox>
    );
}

/** A demo that plays when it appears: Play mounts it again, so its animate-* class runs again. */
function Replay({ children }: { children: ReactNode }) {
    const [run, setRun] = useState(0);
    return <Stage onPlay={() => setRun(run + 1)}><div key={run} className="contents">{children}</div></Stage>;
}

/** A demo with an open / closed state and a Play button that flips it. Starts open so the result shows. */
function Toggle({ children }: { children: (open: boolean) => ReactNode }) {
    const [open, setOpen] = useState(true);
    return <Stage onPlay={() => setOpen(!open)} label={open ? 'Play: close' : 'Play: open'}>{children(open)}</Stage>;
}

const MENU = ['Rename', 'Pin'];
const ROW = 'rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] px-[var(--space-md)] py-[var(--space-xs)] text-[length:var(--text-sm)]';

/** A menu box; the motion class comes from the caller. */
function Menu({ cls }: { cls: string }) {
    return (
        <div className={`flex w-32 flex-col rounded-[var(--radius-xl)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-xs)] shadow-[var(--shadow-overlay)] ${cls}`}>
            {MENU.map(item => <span key={item} className="px-[var(--space-sm)] py-[var(--space-xs)] text-[length:var(--text-sm)]">{item}</span>)}
        </div>
    );
}

/** Appear and leave on one button: open plays the enter class, close plays the exit class (key restarts it). */
function InOut({ enter, exit, children }: { enter: string; exit: string; children: (cls: string) => ReactNode }) {
    const [open, setOpen] = useState(true);
    const [run, setRun] = useState(0);
    return (
        <Stage onPlay={() => { setOpen(!open); setRun(run + 1); }} label={open ? 'Play: close' : 'Play: open'}>
            <div key={run} className="contents">{children(run === 0 ? '' : open ? enter : exit)}</div>
        </Stage>
    );
}

export function FadeOutDemo() {
    return <InOut enter="animate-fade" exit="animate-fade-out">{cls => <span className={`${ROW} ${cls}`}>Saved</span>}</InOut>;
}

export function PopOutDemo() {
    return <InOut enter="animate-pop" exit="animate-pop-out">{cls => <Menu cls={cls} />}</InOut>;
}

export function DropDemo() {
    return (
        <Replay>
            <div className="flex flex-col items-start gap-[var(--space-xs)]">
                <span className={ROW}>Model ▾</span>
                <Menu cls="animate-slide-down" />
            </div>
        </Replay>
    );
}

const STAGGER = ['stagger-1', 'stagger-2', 'stagger-3', 'stagger-4', 'stagger-5'];

export function StaggerDemo() {
    return (
        <Replay>
            <div className="flex w-44 flex-col gap-[var(--space-xs)]">
                {['Chats', 'Projects', 'Memory', 'Tools'].map((item, i) => <span key={item} className={`${ROW} animate-pop ${STAGGER[i]}`}>{item}</span>)}
            </div>
        </Replay>
    );
}

export function ShakeDemo() {
    return (
        <Replay>
            <span className="animate-shake rounded-[var(--radius-md)] border border-red-500 bg-[var(--bg-secondary)] px-[var(--space-md)] py-[var(--space-xs)] text-[length:var(--text-sm)] text-[var(--text-secondary)]">Wrong password</span>
        </Replay>
    );
}

export function ShimmerDemo() {
    return (
        <Stage>
            <div className="flex w-44 flex-col gap-[var(--space-sm)]">
                <span className="h-3 w-full animate-shimmer rounded-[var(--radius-sm)]" />
                <span className="h-3 w-2/3 animate-shimmer rounded-[var(--radius-sm)]" />
            </div>
        </Stage>
    );
}

export function RotateDemo() {
    return <Toggle>{open => (
        <div className="flex w-44 items-center justify-between rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-[var(--space-md)] py-[var(--space-xs)] text-[length:var(--text-sm)]">
            Advanced
            <svg className={`motion-rotate ${open ? 'rotate-180' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </div>
    )}</Toggle>;
}

/** Play moves the ring Cancel, then Save, then off, so it shows without a keyboard; Tab inside the preview shows the real one. */
export function FocusDemo() {
    const [at, setAt] = useState(-1);
    const items = ['Cancel', 'Save'];
    return (
        <Stage onPlay={() => setAt(at + 1 < items.length ? at + 1 : -1)} label="Play: move focus">
            <div className="flex gap-[var(--space-sm)]">
                {items.map((item, i) => <button key={item} data-focus-visible={i === at ? '' : undefined} className={`${ROW} motion-focus`}>{item}</button>)}
            </div>
        </Stage>
    );
}

/** The three curves side by side: Play moves three dots with the same duration, so only the curve differs. */
export function CurvesDemo() {
    const [on, setOn] = useState(false);
    return (
        <Sandbox className="flex flex-col gap-[var(--space-xl)]">
            <div className="flex w-full flex-col gap-[var(--space-md)]">
                {MOTION_VARS.slice(3).map(item => (
                    <div key={item.name} className="flex items-center gap-[var(--space-md)]">
                        <code className="w-32 shrink-0 font-mono text-[length:var(--text-xs)] text-[var(--text-secondary)]">{item.name}</code>
                        <span className="relative h-2 flex-1 rounded-[var(--radius-full)] bg-[var(--bg-tertiary)]">
                            <span className="absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-[var(--radius-full)] bg-[var(--accent-color)]"
                                style={{ left: on ? 'calc(100% - 1rem)' : '0', transition: `left 600ms var(${item.name})` }} />
                        </span>
                    </div>
                ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-[var(--space-lg)]">
                <Curve />
                <Button size="sm" variant="outline" onClick={() => setOn(!on)}>Play</Button>
            </div>
        </Sandbox>
    );
}

export function FadeDemo() {
    return <Replay><span className="animate-fade rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] px-[var(--space-md)] py-[var(--space-xs)] text-[length:var(--text-sm)]">Tooltip</span></Replay>;
}

export function PopDemo() {
    return (
        <Replay>
            <div className="flex w-32 animate-pop flex-col rounded-[var(--radius-xl)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-xs)] shadow-[var(--shadow-overlay)]">
                {MENU.map(item => <span key={item} className="px-[var(--space-sm)] py-[var(--space-xs)] text-[length:var(--text-sm)]">{item}</span>)}
            </div>
        </Replay>
    );
}

export function BlurDemo() {
    return <Replay><span className="animate-blur text-[length:var(--text-xl)] font-semibold">Hello</span></Replay>;
}

const SLIDE: Record<'left' | 'right' | 'bottom', { box: string; cls: string }> = {
    right: { box: 'inset-y-0 right-0 w-1/2', cls: 'animate-slide-right' },
    left: { box: 'inset-y-0 left-0 w-1/2', cls: 'animate-slide-left' },
    bottom: { box: 'inset-x-0 bottom-0 h-1/2', cls: 'animate-slide-up' },
};

export function SlideDemo({ from }: { from: 'left' | 'right' | 'bottom' }) {
    return (
        <Replay>
            <div className="relative h-24 w-44 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)]">
                <div className={`absolute ${SLIDE[from].box} ${SLIDE[from].cls} bg-[var(--bg-tertiary)]`} />
            </div>
        </Replay>
    );
}

export function ExpandDemo() {
    return <Toggle>{open => (
        <div className="w-44 rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)]">
            <div className="px-[var(--space-md)] py-[var(--space-xs)] text-[length:var(--text-sm)] font-medium">Advanced</div>
            <div className={`motion-expand ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                <div className="overflow-hidden">
                    {['Context', 'Threads'].map(item => <div key={item} className="border-t border-[var(--border-color)] px-[var(--space-md)] py-[var(--space-xs)] text-[length:var(--text-xs)] text-[var(--text-secondary)]">{item}</div>)}
                </div>
            </div>
        </div>
    )}</Toggle>;
}

export function WidthDemo() {
    return <Toggle>{open => (
        <div className="flex h-24 w-44 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-color)]">
            <aside className="motion-width shrink-0 border-r border-[var(--border-color)] bg-[var(--bg-secondary)]" style={{ width: open ? '6rem' : '1.5rem' }} />
            <div className="flex-1 bg-[var(--bg-primary)]" />
        </div>
    )}</Toggle>;
}

export function HoverDemo() {
    return (
        <Stage>
            <div className="flex w-44 flex-col">
                {['Projects', 'Chats', 'Memory'].map(item => (
                    <button key={item} className={`rounded-[var(--radius-md)] px-[var(--space-md)] py-[var(--space-sm)] text-left text-[length:var(--text-sm)] text-[var(--text-secondary)] motion-hover`}>{item}</button>
                ))}
            </div>
        </Stage>
    );
}

export function PressDemo() {
    return (
        <Stage>
            <button className={`rounded-[var(--radius-md)] bg-[var(--accent-color)] px-[var(--space-lg)] py-[var(--space-sm)] text-[length:var(--text-sm)] font-medium text-[var(--accent-contrast)] motion-press`}>Hold me down</button>
        </Stage>
    );
}

export function SpinDemo() {
    return <Stage><span className="h-6 w-6 animate-spin rounded-[var(--radius-full)] border-2 border-[var(--border-color)] border-t-[var(--accent-color)]" /></Stage>;
}

export function PulseDemo() {
    return (
        <Stage>
            <div className="flex w-44 animate-pulse flex-col gap-[var(--space-sm)]">
                <span className="h-3 w-full rounded-[var(--radius-sm)] bg-[var(--bg-tertiary)]" />
                <span className="h-3 w-2/3 rounded-[var(--radius-sm)] bg-[var(--bg-tertiary)]" />
            </div>
        </Stage>
    );
}

export function BounceDemo() {
    return (
        <Stage>
            <div className="flex gap-[var(--space-xs)]">
                {[0, 150, 300].map(delay => <span key={delay} className="h-2 w-2 animate-bounce rounded-[var(--radius-full)] bg-[var(--text-secondary)]" style={{ animationDelay: `${delay}ms` }} />)}
            </div>
        </Stage>
    );
}

export function PingDemo() {
    return (
        <Stage>
            <span className="relative flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-[var(--radius-full)] bg-[var(--accent-color)]" />
                <span className="relative inline-flex h-3 w-3 rounded-[var(--radius-full)] bg-[var(--accent-color)]" />
            </span>
        </Stage>
    );
}

/** --ease-standard drawn: time to the right, progress up. It rises fast and settles; the dashed line is linear. */
function Curve() {
    return (
        <div className="flex items-center gap-[var(--space-lg)]">
            <svg width="96" height="96" viewBox="-4 -4 108 108" role="img" aria-label="The standard easing curve">
                <rect x="0" y="0" width="100" height="100" fill="none" stroke="var(--border-color)" />
                <line x1="0" y1="100" x2="100" y2="0" stroke="var(--text-muted)" strokeDasharray="4 4" />
                <path d="M0,100 C0,100 20,0 100,0" fill="none" stroke="var(--accent-color)" strokeWidth="3" />
            </svg>
            <Caption name="--ease-standard" note="Starts fast, settles gently. Dashed = linear, which feels mechanical." />
        </div>
    );
}

/** The three durations side by side: Play moves three dots at once, so the speeds can be compared. */
export function SpeedsDemo() {
    const [on, setOn] = useState(false);
    return (
        <Sandbox className="flex flex-col gap-[var(--space-xl)]">
            <div className="flex w-full flex-col gap-[var(--space-md)]">
                {MOTION_VARS.slice(0, 3).map(item => (
                    <div key={item.name} className="flex items-center gap-[var(--space-md)]">
                        <code className="w-32 shrink-0 font-mono text-[length:var(--text-xs)] text-[var(--text-secondary)]">{item.name}</code>
                        <span className="relative h-2 flex-1 rounded-[var(--radius-full)] bg-[var(--bg-tertiary)]">
                            <span className="absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-[var(--radius-full)] bg-[var(--accent-color)]"
                                style={{ left: on ? 'calc(100% - 1rem)' : '0', transition: `left var(${item.name}) var(--ease-standard)` }} />
                        </span>
                        <span className="w-12 shrink-0 font-mono text-[length:var(--text-xs)] text-[var(--text-muted)]">{item.value}</span>
                    </div>
                ))}
            </div>
            <Button className="w-fit self-end" size="sm" variant="outline" onClick={() => setOn(!on)}>Play</Button>
        </Sandbox>
    );
}

/** A menu that opens on Play, with the given motion. */
function MenuDemo({ open, style }: { open: boolean; style: (open: boolean) => CSSProperties }) {
    return (
        <div className="flex w-36 flex-col rounded-[var(--radius-xl)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-[var(--space-xs)] shadow-[var(--shadow-overlay)]" style={style(open)}>
            {['Rename', 'Pin', 'Delete'].map(item => <span key={item} className="px-[var(--space-sm)] py-[var(--space-xs)] text-[length:var(--text-sm)]">{item}</span>)}
        </div>
    );
}

/** Two menus driven by one Play button, so both motions start together. */
function MenuPair({ good, bad, goodNote, badNote }: { good: (open: boolean) => CSSProperties; bad: (open: boolean) => CSSProperties; goodNote: string; badNote: string }) {
    const [open, setOpen] = useState(true);
    return (
        <div className="flex flex-col gap-[var(--sc-s2)]">
            <Button className="w-fit" size="sm" variant="outline" onClick={() => setOpen(!open)}>{open ? 'Close both' : 'Open both'}</Button>
            <Pair good={<MenuDemo open={open} style={good} />} bad={<MenuDemo open={open} style={bad} />} goodNote={goodNote} badNote={badNote} />
        </div>
    );
}

export function MotionFeel() {
    return (
        <Feel>
            <MenuPair
                good={open => ({ opacity: open ? 1 : 0, transform: open ? 'none' : 'scale(0.95)', transition: t(['opacity', 'transform'], '--motion-normal') })}
                bad={open => ({ opacity: open ? 1 : 0, transform: open ? 'none' : 'scale(0.95)', transition: 'opacity 900ms linear, transform 900ms linear' })}
                goodNote="--motion-normal with --ease-standard: there the moment you click."
                badNote="Slow and linear: the App feels like it is waiting for you." />
            <MenuPair
                good={open => ({ opacity: open ? 1 : 0, transform: open ? 'none' : 'scale(0.95)', transition: t(['opacity', 'transform'], '--motion-normal') })}
                bad={open => ({ opacity: open ? 1 : 0, transform: open ? 'none' : 'scale(0) rotate(-12deg)', transition: 'opacity 400ms, transform 400ms cubic-bezier(0.5, 1.8, 0.5, 0.8)' })}
                goodNote="Moves a little (from 0.95): you notice the menu, not the motion."
                badNote="Zooms from nothing and bounces: the motion is louder than the menu." />
        </Feel>
    );
}
