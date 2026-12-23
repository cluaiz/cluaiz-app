/** What the round button at the composer's right end does now. */
export type ComposerSlot = 'stop' | 'send' | 'call';

export interface ComposerSlotInput {
    /** An answer is being written. */
    streaming?: boolean;
    /** There is text (after trimming) or an attachment. */
    canSend?: boolean;
    /** The host can start a voice call. */
    canCall?: boolean;
}

/** One rule for the round button: Stop while an answer streams, Send with something to send, else Call. */
export function composerSlot({ streaming = false, canSend = false, canCall = false }: ComposerSlotInput): ComposerSlot {
    if (streaming) return 'stop';
    return canSend || !canCall ? 'send' : 'call';
}

/** A second click on Stop or Send lands on Call once the button has changed; this long it starts nothing. */
export const CALL_GUARD_MS = 400;

/** True when a click on Call is meant: the button did not become Call a moment ago (null: it was Call from the start). */
export const callClickCounts = (now: number, becameCallAt: number | null): boolean =>
    becameCallAt === null || now - becameCallAt >= CALL_GUARD_MS;
