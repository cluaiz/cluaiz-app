import type { ChatCall } from '@cluaiz/ui/chat';
import { useChatStore } from '../../../store/chat/useChatStore';

type Call = Pick<ChatCall, 'phase'> & { writing(): boolean; settled(): Promise<void> };

/** The user is told why nothing happens when the last spoken words need longer than this to reach the chat. */
const SILENT_MS = 500;
let waiting = false;

export const openChat = () => useChatStore.getState().activeSessionId;
export const CHAT_CHANGED = 'Not sent: you opened another chat meanwhile.';

function refusal(call: Call): string | null {
    if (call.phase === 'listening') return 'You are talking. Send your words first, or press Escape to drop them.';
    return call.phase === 'transcribing' || call.writing() ? 'The answer to your words is being written. Wait for it, or stop it, then send.' : null;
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
