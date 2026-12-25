import type { StagedAttachment } from '@cluaiz/ui/chat';
import { useChatStore } from '../../../store/chat/useChatStore';
import { isRecording } from '../capture/clipParts';

/** What is being prepared for a chat (null: the new one). Kept outside the view, which can be replaced meanwhile. */
const preparing = new Map<string | null, string>();

/**
 * One message at a time in a chat: until the chat has it, it is still in the message box, and a second Enter would send
 * it again. One without files can wait too: for the words of a call, or until it is known that the user may write. Other
 * chats are free. A send that was refused gives false, so the box keeps what is in it.
 */
export async function sendOnce(chat: string | null, files: StagedAttachment[], tell: (text: string) => void, send: () => Promise<boolean>): Promise<boolean> {
    const busy = preparing.get(chat);
    if (busy) { tell(busy); return false; }
    const ready = 'still being prepared. Your message goes out right after that.';
    preparing.set(chat, !files.length ? 'Your last message has not gone out yet. It goes out first.' : files.some(isRecording) ? `Your recording is ${ready}` : `Your files are ${ready}`);
    try { return await send(); } finally { preparing.delete(chat); }
}

/** The result of `work`, or null as soon as the user opens another chat: the message is not sent then, so nobody waits for it. */
export async function whileOpen<T>(chat: string | null, work: Promise<T>): Promise<T | null> {
    let unwatch = () => { };
    const left = new Promise<null>(done => { unwatch = useChatStore.subscribe(state => { if (state.activeSessionId !== chat) done(null); }); });
    try { return await Promise.race([work, left]); } finally { unwatch(); }
}
