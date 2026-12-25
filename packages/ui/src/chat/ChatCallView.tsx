import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, SlidersHorizontal, X } from '../icon/lucide';
import { Button } from '../button';
import { Spinner } from '../feedback/Spinner';
import { motionDuration, motionEase } from '../motion/tokens';
import { useReducedMotion } from '../motion/useReducedMotion';
import { ChatCallButtons, ChatCallGrip } from './ChatCallControls';
import type { CallPanel } from './ChatCallStage';
import { VoiceCanvas, useVoiceDrawing } from './voice/VoiceCanvas';
import type { VoiceFlow } from './voice/wave';
import { voiceLook, type ChatVoiceLook } from './voice/look';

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
    /** Closes the row that is no call (blocked, ended). */
    onClose(): void;
    /** How the voice looks. A missing or unknown part is the default. */
    look?: Partial<ChatVoiceLook>;
    /** The user changed the look in the settings of the voice; the host keeps it. Without it there are no settings. */
    onLookChange?(look: ChatVoiceLook): void;
    /** The microphone is off while the answer goes on. A call that waits with it off is `paused`. */
    muted?: boolean;
    /** Turns the microphone off, and on again. */
    onPause?(): void;
    onResume?(): void;
    /** The talk button: start recording, send what was recorded, or drop it. */
    onTalk?(action: 'start' | 'send' | 'cancel'): void;
    /** The call finds out itself when the user talks: a microphone button takes the place of the talk button. */
    handsFree?: boolean;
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
/** Hands-free: a conversation, so only who has the word is said, and only to a screen reader. */
const FREE: Partial<typeof TEXT> = {
    ready: { title: 'Listening' },
    transcribing: { title: 'Thinking' },
    voicing: { title: 'Thinking' },
    speaking: { title: 'Speaking' },
    paused: { title: 'Microphone off', hint: 'Turn it on to talk' },
};
/** Not announced: a screen reader would talk into the recording, or over the answer. */
const UNSAID: ChatCallPhase[] = ['listening', 'speaking'];

/** The call runs: the round button is the talk button. Starting, blocked and ended are not running. */
export const isCallRunning = (phase: ChatCallPhase | null | undefined): boolean =>
    Boolean(phase) && !['starting', 'blocked', 'ended'].includes(phase!);

/** The call runs or starts: its voice, its line and its buttons are there. */
export const isCallLive = (phase: ChatCallPhase | null | undefined): boolean => phase === 'starting' || isCallRunning(phase);

/** Somebody can be heard now and the owner knows how loud. */
export const isCallVoice = (call: ChatCall | undefined): boolean => Boolean(call?.level) && (call!.phase === 'listening' || call!.phase === 'speaking' || Boolean(call!.handsFree && call!.phase === 'ready' && !call!.note));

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
    return <span className="tabular-nums shrink-0" aria-hidden="true">{callTime((until ?? now) - from)}</span>;
}

/** The time of the call; of a push-to-talk recording while it runs; of an ended call its length. */
function callClock({ phase, connectedAt, turnAt, handsFree }: ChatCall) {
    if (phase === 'ended') return turnAt && connectedAt ? <CallClock from={connectedAt} until={turnAt} /> : null;
    if (phase === 'listening' && turnAt && !handsFree) return <CallClock key="turn" from={turnAt} />;
    return isCallRunning(phase) && connectedAt ? <CallClock key="call" from={connectedAt} /> : null;
}

/** Who has the word is shown by the voice alone. Words stand for what the user must know or do: a note, no connection, no call. */
const inWords = ({ phase, note, handsFree }: ChatCall): boolean => Boolean(note) || ['starting', 'lost', 'blocked', 'ended'].includes(phase!) || (phase === 'ready' && !handsFree);

const callText = ({ phase, note, handsFree }: ChatCall): { title: string; hint?: string } => note ?? ((handsFree && FREE[phase!]) || TEXT[phase!]);

/** What a screen reader says when the call changes. */
const callNews = (call: ChatCall): string => {
    const { phase, handsFree, note } = call;
    if (!phase || UNSAID.includes(phase) || (handsFree && phase === 'ready' && !note)) return '';
    const { title, hint } = callText(call);
    return [title, hint].filter(Boolean).join('. ');
};

const FLOW: Partial<Record<ChatCallPhase, VoiceFlow>> = { starting: 'link', lost: 'link', listening: 'in', transcribing: 'write', thinking: 'work', voicing: 'make', speaking: 'out' };
/** The movement of the voice for what the call does now. */
export const callFlow = ({ phase, handsFree }: ChatCall): VoiceFlow => FLOW[phase!] ?? (handsFree && phase === 'ready' ? 'in' : 'off');

/** The sign before the words: an error, or that something is on its way. */
function ChatCallSign({ call: { phase, note } }: { call: ChatCall }) {
    if (phase === 'blocked' || note?.failed) return <AlertCircle className={`w-3.5 h-3.5 shrink-0 ${note?.failed ? 'text-[var(--status-error)]' : 'text-[var(--text-secondary)]'}`} aria-hidden="true" />;
    return phase === 'lost' || phase === 'starting' ? <Spinner size="sm" className="shrink-0" aria-hidden="true" /> : null;
}

/** What helps now: a button, or the words that say what to do. */
function ChatCallHelp({ call }: { call: ChatCall }) {
    const { hint } = callText(call), action = call.note?.action;
    if (action) return <Button variant="bare" type="button" onClick={action.onSelect} title={hint} className="min-w-0 truncate cursor-pointer font-medium text-[var(--text-primary)] underline underline-offset-2">{action.label}</Button>;
    return hint ? <span title={hint} className="min-w-0 truncate">{hint}</span> : null;
}

/** What the user must know while there is no message box or no call: in one line, with Close when the call is over. */
function ChatCallWords({ call }: { call: ChatCall }) {
    const { phase } = call;
    return <div className="flex items-center gap-sm min-w-0 text-xs text-[var(--text-secondary)]">
        <ChatCallSign call={call} />
        <span className="min-w-0 truncate font-medium text-[var(--text-primary)]">{callText(call).title} {phase === 'ended' && <span className="font-normal text-[var(--text-secondary)]">{callClock(call)}</span>}</span>
        <ChatCallHelp call={call} />
        {!isCallLive(phase) && <Button variant="bare" type="button" className="shrink-0 w-5 h-5 flex items-center justify-center rounded-full cursor-pointer hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)]" onClick={call.onClose} title="Close" aria-label="Close"><X className="w-3.5 h-3.5" /></Button>}
    </div>;
}

/** A running call in one row, for a place that covers the message box. */
export function ChatCallBar({ call }: { call: ChatCall }) {
    const voice = useVoiceDrawing(), saved = call.look, look = React.useMemo(() => voiceLook(saved), [saved]);
    if (!isCallLive(call.phase)) return null;
    return <div data-call-bar={call.phase} className="shrink-0 flex items-center gap-md px-lg py-sm bg-[var(--bg-tertiary)]">
        <span className="min-w-8 text-xs text-[var(--text-secondary)]">{callClock(call)}</span>
        <div className="flex-1 min-w-0">{inWords(call) ? <ChatCallWords call={call} /> : <><span className="sr-only">{callText(call).title}</span><VoiceCanvas voice={voice} look={look} flow={callFlow(call)} level={call.level} className="w-full h-9" /></>}</div>
        <ChatCallButtons call={call} />
    </div>;
}

/** The lower half of an ellipse as wide as the box; the voice's shader draws the upper half above it. */
const LIGHT = 'radial-gradient(ellipse 50% 100% at 50% 0, #000, rgb(0 0 0 / .72) 25%, rgb(0 0 0 / .3) 55%, rgb(0 0 0 / .08) 80%, transparent)';

/** The top of the message box in a call: the time, the line that opens the large form, the settings of the voice. The field below stays as it is. */
export function ChatCallTop({ call, panel }: { call: ChatCall; panel: CallPanel }) {
    const reduce = useReducedMotion(), { phase } = call, live = isCallLive(phase), words = Boolean(phase) && inWords(call), { sheet, setLook, settings, setSettings } = panel;
    const grow = { className: 'overflow-clip [overflow-clip-margin:0.75rem] -mb-1.5', initial: { height: 0, opacity: 0 }, animate: { height: 'auto', opacity: 1 }, exit: { height: 0, opacity: 0 }, transition: { duration: reduce ? 0 : motionDuration.normal, ease: motionEase.standard } };
    // The region is always there, because a screen reader announces changes in a region, not a region that appears with its text.
    // -mb-1.5 takes back the box's gap, so the height grows from zero
    return <><span role="status" aria-live="polite" className="sr-only">{callNews(call)}</span>
        <AnimatePresence initial={false}>
            {live && <motion.div key="top" data-chat-call={phase} {...grow}>
                {/* The light of the voice goes on inside the box, over its upper edge: the box and the voice are one thing */}
                <div aria-hidden="true" data-voice-light="inside" className="absolute inset-0 -z-[1] pointer-events-none rounded-[var(--composer-r)] opacity-0 will-change-[opacity]" style={{ maskImage: LIGHT }} />
                <div className="relative h-5 -mt-1 mb-1 flex items-center justify-between text-xs text-[var(--text-secondary)]">
                    {/* The words stand in this row, left and right of the line, so the box never changes its height for them */}
                    <span className="pl-xs min-w-0 w-[calc(50%-2.25rem)] flex items-center gap-sm">
                        {callClock(call)}
                        {words && <span key={callText(call).title} data-call-words={phase} title={callText(call).title} className="min-w-0 flex items-center gap-1 font-medium text-[var(--text-primary)] transition-opacity duration-normal starting:opacity-0"><ChatCallSign call={call} /><span className="min-w-0 truncate">{callText(call).title}</span></span>}
                    </span>
                    <ChatCallGrip sheet={sheet} />
                    <span className="min-w-0 w-[calc(50%-2.25rem)] flex items-center justify-end gap-xs">
                    {words && <ChatCallHelp call={call} />}
                    {setLook && <Button variant="bare" type="button" data-call-part data-call-gear aria-expanded={settings} title="Voice settings" aria-label="Voice settings" onClick={() => setSettings(!settings)}
                        className={`shrink-0 flex items-center justify-center w-[var(--control-h-sm)] h-5 rounded-[var(--radius-sm)] cursor-pointer hover:text-[var(--text-primary)] ${settings ? 'text-[var(--text-primary)]' : ''}`}><SlidersHorizontal className="w-4 h-4" /></Button>}
                    </span>
                </div>
            </motion.div>}
            {/* The call is over or could not start: the words float over the box */}
            {words && !live && <motion.div key="words" data-call-words={phase} className="absolute z-[2] inset-x-0 bottom-[calc(100%+0.5rem)] flex justify-center pointer-events-none" initial={{ opacity: 0, y: reduce ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : motionDuration.fast }}>
                <div className="ui-surface pointer-events-auto max-w-full px-md py-1.5 rounded-full"><ChatCallWords call={call} /></div></motion.div>}
        </AnimatePresence></>;
}
