import { useChatStore } from '../../../store/chat/useChatStore';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { openChat } from '../origins/openChat';

const pause = (ms: number) => new Promise(done => setTimeout(done, ms));
const rowIn = (messageId: string) => document.getElementById(`msg-turn-${messageId}`);

/** Opens a chat, and shows one message of it when `messageId` is given. Older pages are read until the message is there. */
export async function openChatAt(sessionId: string, messageId?: string | null): Promise<void> {
    await openChat(sessionId);
    if (!messageId) return;
    // Beside a section the chat window comes a moment later
    for (let tries = 0; useChatStore.getState().activeSessionId !== sessionId && tries < 20; tries++) await pause(100);
    const view = useLayoutStore.getState().activeView;
    const chat = () => useChatStore.getState().sessions[sessionId];
    const here = () => useChatStore.getState().activeSessionId === sessionId && useLayoutStore.getState().activeView === view;
    while (here() && chat()?.hasOlderMessages && !chat().messages.some(message => message.id === messageId)) {
        const loaded = chat().messages.length;
        await useChatStore.getState().loadOlderMessages(sessionId).catch(() => undefined);
        // Nothing came, or the chat itself is reading that page now
        if (chat()?.messages.length === loaded) { await pause(200); if (chat()?.messages.length === loaded) break; }
    }
    if (!chat()?.messages.some(message => message.id === messageId)) return;
    for (let tries = 0; here() && !rowIn(messageId) && tries < 20; tries++) await pause(100);
    // A chat that opens goes to its end first (`useChatScroll`), so this comes after it
    await pause(300);
    if (here()) rowIn(messageId)?.scrollIntoView({ block: 'center' });
}
