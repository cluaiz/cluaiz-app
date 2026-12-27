import type { ChatCallNote, ChatCallPhase } from '@cluaiz/ui/chat';

/** A voice call of the open chat as the App shows it. It moves only on what the user or the Engine did. */
export interface CallState {
    /** null: no call and nothing to say. */
    phase: ChatCallPhase | null;
    /** Text in place of the phase's own, e.g. why a call cannot start. */
    note: ChatCallNote | null;
    /** When the Engine opened the call (ms), null before that. */
    connectedAt: number | null;
    /** When this recording started, or when the call ended (ms). */
    turnAt: number | null;
    /** The microphone is off. The answer goes on; while nothing is answered, the phase is `paused`. */
    muted: boolean;
}

export type CallEvent =
    | { type: 'start' } | { type: 'blocked'; note: ChatCallNote } | { type: 'connected'; at: number }
    | { type: 'talk'; at: number } | { type: 'send' } | { type: 'cancel'; note?: ChatCallNote }
    /** The answer is still waited for; also after the user has said something else meanwhile. */
    | { type: 'waits'; to: ChatCallPhase; note?: ChatCallNote }
    | { type: 'report'; note?: ChatCallNote } | { type: 'transcript' } | { type: 'answer' } | { type: 'audio' } | { type: 'listen'; note?: ChatCallNote } | { type: 'stopped' }
    /** `note`: why it is still off. */
    | { type: 'mute'; note?: ChatCallNote } | { type: 'unmute' }
    | { type: 'pause'; note?: ChatCallNote } | { type: 'resume' } | { type: 'lost' } | { type: 'restored'; to: ChatCallPhase; note?: ChatCallNote }
    | { type: 'end'; at: number; note?: ChatCallNote } | { type: 'close' }
    /** This note was shown long enough. */
    | { type: 'noted'; note: ChatCallNote };

export const NO_CALL: CallState = { phase: null, note: null, connectedAt: null, turnAt: null, muted: false };

const WORKING: ChatCallPhase[] = ['transcribing', 'thinking', 'voicing', 'speaking'];
const OPEN: ChatCallPhase[] = ['ready', 'listening', ...WORKING, 'paused', 'lost'];

/** Which phases an event counts in, and the phase it leads to. An event in any other phase is late and changes nothing. */
const MOVES: Partial<Record<CallEvent['type'], { from: ChatCallPhase[]; /** Not set: the event names the phase. */ to?: ChatCallPhase }>> = {
    connected: { from: ['starting'], to: 'ready' },
    talk: { from: ['ready', ...WORKING], to: 'listening' },
    send: { from: ['listening'], to: 'transcribing' },
    cancel: { from: ['listening', 'transcribing'], to: 'ready' },
    /** An agent's result is told: a turn without words of the user. */
    report: { from: ['ready'], to: 'thinking' },
    waits: { from: ['listening', 'transcribing', 'thinking'] },
    transcript: { from: ['transcribing'], to: 'thinking' },
    answer: { from: ['transcribing', 'thinking'], to: 'voicing' },
    audio: { from: ['transcribing', 'thinking', 'voicing'], to: 'speaking' },
    listen: { from: WORKING, to: 'ready' },
    stopped: { from: WORKING, to: 'ready' },
    pause: { from: ['ready', 'listening', ...WORKING, 'paused'], to: 'paused' },
    resume: { from: ['paused'], to: 'ready' },
    lost: { from: OPEN, to: 'lost' },
    restored: { from: ['lost'] },
    end: { from: OPEN, to: 'ended' },
};

export function nextCall(state: CallState, event: CallEvent): CallState {
    if (event.type === 'close') return NO_CALL;
    if (event.type === 'start') return state.phase && OPEN.includes(state.phase) ? state : { ...NO_CALL, phase: 'starting' };
    if (event.type === 'blocked') return state.phase === 'starting' ? { ...NO_CALL, phase: 'blocked', note: event.note } : state;
    if (event.type === 'end' && state.phase === 'starting') return NO_CALL;
    if (event.type === 'noted') return state.note === event.note ? { ...state, note: null } : state;
    // Muted, a call that waits is shown as paused and still takes what the Engine says
    const at = state.muted && state.phase === 'paused' ? 'ready' : state.phase, shown = (phase: ChatCallPhase, muted = state.muted) => muted && phase === 'ready' ? 'paused' : phase;
    if (event.type === 'mute' || event.type === 'unmute') {
        const muted = event.type === 'mute';
        if (!at || !OPEN.includes(at) || at === 'paused') return state;
        return { ...state, muted, phase: shown(at, muted), note: event.type === 'mute' && event.note ? event.note : at === 'ready' ? null : state.note };
    }
    const move = MOVES[event.type];
    if (!move || !at || !move.from.includes(at)) return state;
    return {
        phase: shown('to' in event ? event.to : move.to!),
        muted: state.muted && event.type !== 'pause' && event.type !== 'end',
        note: 'note' in event ? event.note ?? null : null,
        connectedAt: event.type === 'connected' ? event.at : state.connectedAt,
        turnAt: event.type === 'talk' || event.type === 'end' ? event.at : null,
    };
}
