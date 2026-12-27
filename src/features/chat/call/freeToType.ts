import type { ChatCall } from '@cluaiz/ui/chat';
import { useChatStore } from '../../../store/chat/useChatStore';

type Call = Pick<ChatCall, 'phase' | 'handsFree'> & { writing(): boolean; settled(): Promise<void> };

/** The user is told why nothing happens when the last spoken words need longer than this to reach the chat. */
const SILENT_MS = 500;
let waiting = false;
/** Words that are being said are waited for this long before a message is refused for them. */
const TALK_MS = 15_000;

export const openChat = () => useChatStore.getState().activeSessionId;
export const CHAT_CHANGED = 'Not sent: you opened another chat meanwhile.';

function refusal(call: Call): string | null {
    if (call.phase === 'listening') return call.handsFree ? 'You are talking. Stop for a moment, then send your message.' : 'You are talking. Send your words first, or press Escape to drop them.';
    return call.phase === 'transcribing' || call.writing() ? 'The spoken answer is being written. Wait for it, then send.' : null;
}

/**
 * A typed message takes the place of the spoken answer: there is no other button that stops it, and nobody writes to
 * an answer and wants to hear the rest. What the user is just saying is not lost: it is in the chat before the message,
 * and only the answer to it is stopped. For a hands-free call; with a talk button the user says when a turn ends.
 */
export async function answerInstead(call: () => Pick<ChatCall, 'phase' | 'handsFree' | 'onStopTurn'>): Promise<void> {
    if (!call().handsFree) return;
    const chat = openChat(), heard = () => call().phase === 'listening' || call().phase === 'transcribing';
    const end = Date.now() + TALK_MS;
    // Twice: behind the answer that is stopped, the words can come that were said while it was waited for
    for (let turn = 0; turn < 2; turn++) {
        while (heard() && Date.now() < end && openChat() === chat) await new Promise(done => setTimeout(done, 50));
        if (openChat() !== chat || !['thinking', 'voicing', 'speaking'].includes(call().phase ?? '')) return;
        call().onStopTurn?.();
        // The page draws the stop before the message asks for the phase
        await new Promise(done => setTimeout(done));
    }
}

/**
 * Whether a message may go into the open chat now: a typed one, or a failed one that is tried again. It goes behind the
 * spoken turn, in the chat and in the Engine's log. While the user talks or the answer is written it is refused, with
 * the reason; after that it waits until the spoken texts are in the chat. After the wait everything is asked again:
 * the user may have opened another chat or be talking. On `true` the caller sends at once, without a wait of its own.
 */
export async function freeToType(call: () => Call, tell: (text: string) => void): Promise<boolean> {
    const refused = waiting ? 'Your last message still waits for your spoken words. It goes out right after them.' : refusal(call());
    if (refused) { tell(refused); return false; }
    const chat = openChat();
    const slow = setTimeout(() => tell('Your spoken words are still being added to the chat. Your message goes out right after them.'), SILENT_MS);
    let unwatch = () => {};
    const left = new Promise<void>(done => { unwatch = useChatStore.subscribe(state => { if (state.activeSessionId !== chat) done(); }); });
    waiting = true;
    try { await Promise.race([call().settled(), left]); }
    finally { waiting = false; clearTimeout(slow); unwatch(); }
    const now = openChat() !== chat ? CHAT_CHANGED : refusal(call());
    if (now) tell(now);
    return !now;
}
