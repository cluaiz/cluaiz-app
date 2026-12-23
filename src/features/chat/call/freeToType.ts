import type { ChatCall } from '@cluaiz/ui/chat';

/** The user is told why nothing happens when the last spoken words need longer than this to reach the chat. */
const SILENT_MS = 500;

/**
 * Whether a message may go into the chat now: a typed one, or a failed one that is tried again. It goes behind the
 * spoken turn, in the chat and in the Engine's log. While the user talks or the answer is written it is refused, with
 * the reason; after that it waits until the spoken texts are in the chat.
 */
export async function freeToType(call: Pick<ChatCall, 'phase'> & { writing(): boolean; settled(): Promise<void> }, tell: (text: string) => void): Promise<boolean> {
    if (call.phase === 'listening') { tell('You are talking. Send your words first, or press Escape to drop them.'); return false; }
    if (call.phase === 'transcribing' || call.writing()) { tell('The answer to your words is being written. Wait for it, or stop it, then send.'); return false; }
    const slow = setTimeout(() => tell('Your spoken words are still being added to the chat. Your message goes out right after them.'), SILENT_MS);
    try { await call.settled(); } finally { clearTimeout(slow); }
    return true;
}
