import React from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, AudioLines, Pause, PhoneOff, Play, X } from '../icon/lucide';
import { Button } from '../button';
import { Spinner } from '../feedback/Spinner';
import { motionDuration, motionEase } from '../motion/tokens';
import { useReducedMotion } from '../motion/useReducedMotion';
import { ComposerAttachment, composerAttachmentIcon } from './ComposerAttachment';
import { drawWave, type WaveState } from './voiceWave';

/** Where a voice call is. `blocked`: it could not start; `lost`: the Engine does not answer. */
export type ChatCallPhase = 'starting' | 'ready' | 'listening' | 'transcribing' | 'thinking' | 'voicing' | 'speaking' | 'paused' | 'lost' | 'blocked' | 'ended';

export interface ChatCallNote {
    title: string;
    hint?: string;
    /** Something failed: the red sign in place of the plain one. */
    failed?: boolean;
    /** One button that helps, e.g. Try again. */
    action?: { label: string; onSelect(): void };
}

/** A voice call as data and callbacks; the owner talks to the Engine. */
export interface ChatCall {
    phase: ChatCallPhase | null;
    /** Text in place of the phase's own. */
    note?: ChatCallNote | null;
    /** When the call opened (ms); the time counts from here. */
    connectedAt?: number | null;
    /** When this recording started, or when the call ended (ms). */
    turnAt?: number | null;
    /** Loudness now, 0 to 1: of the microphone while `listening`, of the answer while `speaking`. Without it nothing moves. */
    level?(): number;
    onStart(): void;
    onEnd(): void;
    /** Closes a strip that is no call (blocked, ended). */
    onClose(): void;
    onPause?(): void;
    onResume?(): void;
    /** The talk button: start recording, send what was recorded, or drop it. */
    onTalk?(action: 'start' | 'send' | 'cancel'): void;
    /** Stops the answer being made or spoken. */
    onStopTurn?(): void;
}

const TEXT: Record<ChatCallPhase, { title: string; hint?: string }> = {
    starting: { title: 'Starting call' },
    ready: { title: 'Ready', hint: 'Hold the button and talk' },
    listening: { title: 'Listening' },
    transcribing: { title: 'Writing down your words' },
    thinking: { title: 'Thinking' },
    voicing: { title: 'Preparing the voice', hint: 'The answer is already in the chat' },
    speaking: { title: 'Speaking' },
    paused: { title: 'Paused', hint: 'Microphone is off' },
    lost: { title: 'Engine connection lost', hint: 'Reconnecting' },
    blocked: { title: 'A call cannot start' },
    ended: { title: 'Call ended' },
};
/** Not announced: a screen reader would talk into the recording, or over the answer. */
const UNSAID: ChatCallPhase[] = ['listening', 'speaking'];
const WORKING: ChatCallPhase[] = ['transcribing', 'thinking', 'voicing'];

/** The call runs: the round button is the talk button. Starting, blocked and ended are not running. */
export const isCallRunning = (phase: ChatCallPhase | null | undefined): boolean =>
    Boolean(phase) && !['starting', 'blocked', 'ended'].includes(phase!);

/** Somebody can be heard now and the owner knows how loud. */
export const isCallVoice = (call: ChatCall | undefined): boolean => Boolean(call?.level) && (call!.phase === 'listening' || call!.phase === 'speaking');

/** Milliseconds as m:ss (h:mm:ss from an hour). */
export function callTime(ms: number): string {
    const total = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(total / 3600), m = Math.floor(total / 60) % 60;
    const two = (n: number) => String(n).padStart(2, '0');
    return h ? `${h}:${two(m)}:${two(total % 60)}` : `${m}:${two(total % 60)}`;
}

function CallClock({ from, until }: { from: number; until?: number }) {
    const [now, setNow] = React.useState(Date.now);
    React.useEffect(() => {
        if (until !== undefined) return;
        setNow(Date.now());
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [from, until]);
    return <span className="text-xs tabular-nums text-[var(--text-secondary)] shrink-0" aria-hidden="true">{callTime((until ?? now) - from)}</span>;
}

/** The voice as it is heard now: the user's, or the answer's in the accent colour. */
function CallWave({ level, color }: { level(): number; color: string }) {
    const canvas = React.useRef<HTMLCanvasElement>(null), latest = React.useRef(level);
    latest.current = level;
    React.useEffect(() => {
        const wave: WaveState = { hist: [], tick: 0, acc: 0 };
        let frame = requestAnimationFrame(function step() {
            if (canvas.current) drawWave(wave, canvas.current, latest.current(), color, 0.12);
            frame = requestAnimationFrame(step);
        });
        return () => cancelAnimationFrame(frame);
    }, [color]);
    return <canvas ref={canvas} data-call-wave className="h-4 w-12 @lg/chat:w-28 shrink-0" aria-hidden="true" />;
}

function CallSign({ phase, failed }: { phase: ChatCallPhase; failed?: boolean }) {
    if (phase === 'starting' || phase === 'lost') return <Spinner size="sm" aria-hidden="true" />;
    if (WORKING.includes(phase)) return <Spinner size="xs" variant="dots" className="text-[var(--accent-color)]" aria-hidden="true" />;
    if (phase === 'speaking') return <AudioLines className="w-3.5 h-3.5 shrink-0 text-[var(--accent-color)]" aria-hidden="true" />;
    if (phase === 'blocked' || failed) return <AlertCircle className={`w-3.5 h-3.5 shrink-0 ${failed ? 'text-[var(--status-error)]' : 'text-[var(--text-secondary)]'}`} aria-hidden="true" />;
    return <span className={`w-2 h-2 rounded-full shrink-0 ${phase === 'paused' || phase === 'ended' ? 'border border-[var(--text-muted)]' : 'bg-[var(--accent-color)]'}`} aria-hidden="true" />;
}

/**
 * The strip of a voice call on top of the composer: what happens now, the time, Pause and End, or why a call cannot
 * start. `floating` (empty chat) lays it over the space above the box, so the centred box stays where it is.
 */
export function ChatCallStrip({ call, floating = false, joined = false }: { call: ChatCall; floating?: boolean; /** Another card is on top. */ joined?: boolean }) {
    const reduce = useReducedMotion();
    const { phase, note, connectedAt, turnAt } = call;
    // A strip that closes with the keyboard focus in it gives the focus to Call, not to the page
    const region = React.useRef<HTMLSpanElement>(null), focused = React.useRef(false);
    React.useEffect(() => {
        if (phase || !focused.current) return;
        focused.current = false;
        if (document.activeElement === document.body) region.current?.closest('[data-chat-window]')?.querySelector<HTMLElement>('[data-composer-call]')?.focus({ preventScroll: true });
    }, [phase]);
    // Always there, because a screen reader announces changes in a region, not a region that appears with its text
    const spoken = phase && !UNSAID.includes(phase) ? [note?.title ?? TEXT[phase].title, note ? note.hint : TEXT[phase].hint].filter(Boolean).join('. ') : '';
    const status = <span ref={region} role="status" aria-live="polite" className="sr-only">{spoken}</span>;
    if (!phase) return status;
    const running = isCallRunning(phase), voice = isCallVoice(call);
    const { title, hint } = note ?? TEXT[phase];
    const clock = phase === 'ended' && turnAt && connectedAt ? <CallClock from={connectedAt} until={turnAt} />
        : phase === 'listening' && turnAt ? <CallClock key="turn" from={turnAt} /> : running && connectedAt ? <CallClock key="call" from={connectedAt} /> : null;
    const icon = `${composerAttachmentIcon} h-[var(--control-h-xs)] w-[var(--control-h-xs)] rounded-[var(--radius-md)] hover:bg-[var(--state-hover)]`;
    const actions = <div className="flex items-center gap-xs -my-1">
        {voice && !reduce && <CallWave key={phase} level={call.level!} color={phase === 'speaking' ? 'var(--accent-color)' : 'var(--text-primary)'} />}
        {clock && <span className="mr-xs flex">{clock}</span>}
        {note?.action && <Button size="sm" variant="secondary" onClick={note.action.onSelect}>{note.action.label}</Button>}
        {running && phase !== 'lost' && (phase === 'paused'
            ? call.onResume && <Button variant="bare" type="button" className={icon} onClick={call.onResume} title="Resume call" aria-label="Resume call"><Play className="w-4 h-4" /></Button>
            : call.onPause && <Button variant="bare" type="button" className={icon} onClick={call.onPause} title="Pause call" aria-label="Pause call"><Pause className="w-4 h-4" /></Button>)}
        {running || phase === 'starting'
            ? <Button variant="bare" type="button" onClick={call.onEnd} title="End call" aria-label="End call"
                className="flex items-center gap-xs h-[var(--control-h-xs)] px-sm rounded-[var(--radius-md)] text-sm font-medium cursor-pointer bg-[var(--status-error)]/15 text-[color-mix(in_srgb,var(--status-error)_60%,var(--text-primary))] hover:bg-[var(--status-error)]/25 transition-colors">
                <PhoneOff className="w-3.5 h-3.5" /><span className="hidden @lg/chat:inline">End</span>
            </Button>
            : <Button variant="bare" type="button" className={icon} onClick={call.onClose} title="Close" aria-label="Close"><X className="w-3.5 h-3.5" /></Button>}
    </div>;
    return <>{status}<div onFocus={() => { focused.current = true; }} onBlur={event => { if (event.relatedTarget) focused.current = false; }} className={`mx-5 z-20 relative ${floating ? 'h-0' : '-mb-[1px]'} ${joined ? '[&_.ui-call-strip>div]:rounded-t-none' : ''}`}>
        <motion.div data-chat-call={phase} className={`ui-call-strip overflow-hidden ${floating ? 'absolute inset-x-0 bottom-0' : ''}`}
            initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
            transition={{ duration: motionDuration.normal, ease: motionEase.standard }}>
            <ComposerAttachment actions={actions}>
                <CallSign phase={phase} failed={note?.failed} />
                <span className="min-w-0 flex flex-col @lg/chat:flex-row @lg/chat:items-baseline @lg/chat:gap-sm">
                    <span className="font-medium text-[var(--text-primary)]">{title}</span>
                    {hint && <span className={`text-xs text-[var(--text-secondary)] ${note ? '' : 'hidden @lg/chat:inline'}`}>{hint}</span>}
                </span>
            </ComposerAttachment>
        </motion.div>
    </div></>;
}
