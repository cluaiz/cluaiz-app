import { cluaizEngine } from '../../../core/engine';
import { useChatStore } from '../../../store/chat/useChatStore';
import { expireApproval, messageApprovals } from '../approvals';

/**
 * Deletes messages of a chat by id. Each answer among them that is still being written is stopped first: `stop` ends
 * its request at once and tells the Engine meanwhile, so the messages leave the screen without a wait for it. The store
 * names only the newest answer of a chat; the Engine client knows every request.
 */
export function deleteChatMessages(chatId: string, ids: string[], stop: (answer: string) => unknown): void {
    const { streamingSessionId, streamingMessageId, sessions } = useChatStore.getState();
    for (const message of sessions[chatId]?.messages ?? []) {
        if (!ids.includes(message.id) || !(cluaizEngine.isAnswering(message.id) || (streamingSessionId === chatId && streamingMessageId === message.id))) continue;
        void Promise.resolve(stop(message.id)).catch(console.warn);
        // Its question goes with it, so nobody can answer it any more
        for (const { requestId } of messageApprovals(message)) expireApproval(chatId, requestId);
    }
    const { sessions: now, deleteMessages } = useChatStore.getState();
    deleteMessages(chatId, (now[chatId]?.messages ?? []).flatMap((message, at) => ids.includes(message.id) ? [at] : []));
}
