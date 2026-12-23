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
}

export type CallEvent =
    | { type: 'start' } | { type: 'blocked'; note: ChatCallNote } | { type: 'connected'; at: number }
    | { type: 'talk'; at: number } | { type: 'send' } | { type: 'cancel'; note?: ChatCallNote }
    | { type: 'transcript' } | { type: 'answer' } | { type: 'audio' } | { type: 'listen'; note?: ChatCallNote } | { type: 'stopped' }
    | { type: 'pause'; note?: ChatCallNote } | { type: 'resume' } | { type: 'lost' } | { type: 'restored'; to: ChatCallPhase; note?: ChatCallNote }
    | { type: 'end'; at: number; note?: ChatCallNote } | { type: 'close' };

export const NO_CALL: CallState = { phase: null, note: null, connectedAt: null, turnAt: null };

const WORKING: ChatCallPhase[] = ['transcribing', 'thinking', 'voicing', 'speaking'];
const OPEN: ChatCallPhase[] = ['ready', 'listening', ...WORKING, 'paused', 'lost'];

/** Which phases an event counts in, and the phase it leads to. An event in any other phase is late and changes nothing. */
const MOVES: Partial<Record<CallEvent['type'], { from: ChatCallPhase[]; /** Not set: the event names the phase. */ to?: ChatCallPhase }>> = {
    connected: { from: ['starting'], to: 'ready' },
    talk: { from: ['ready', ...WORKING], to: 'listening' },
    send: { from: ['listening'], to: 'transcribing' },
    cancel: { from: ['listening', 'transcribing'], to: 'ready' },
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
    const move = MOVES[event.type];
    if (!move || !state.phase || !move.from.includes(state.phase)) return state;
    return {
        phase: event.type === 'restored' ? event.to : move.to!,
        note: 'note' in event ? event.note ?? null : null,
        connectedAt: event.type === 'connected' ? event.at : state.connectedAt,
        turnAt: event.type === 'talk' || event.type === 'end' ? event.at : null,
    };
}
