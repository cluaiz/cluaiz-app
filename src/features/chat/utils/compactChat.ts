import { chatApi, type ChatCompletionRequest } from '../../../api/engine/chat';
import { useChatStore } from '../../../store/chat/useChatStore';
import type { ChatMessage } from '../../../store/chat/types';
import { buildChatHistory } from './chatRequest';
import { toast } from '@cluaiz/ui/feedback';

/** A chat whose context is this full after an answer is compacted before it grows further. */
export const AUTO_COMPACT_PERCENT = 80;
/** New messages since the last compaction before a chat is compacted on its own (ChatWorkspace) */
export const MIN_AUTO_COMPACT = 4;
/** New messages a compaction by hand needs; with fewer there is nothing to summarise (compactSession) */
export const MIN_MANUAL_COMPACT = 2;

/** What the model is asked for: the summary that replaces the conversation in later requests. */
const COMPACT_REQUEST =
    'Summarize this conversation so it can go on from the summary alone: the goal, what was decided, ' +
    'facts and files that matter, what was done, and the open next steps. Be concise; use a short list. ' +
    'Do not call tools.';

const running = new Set<string>();

/** Messages that a new compaction would replace: everything after the last one. */
export function messagesSinceCompaction(messages: ChatMessage[]) {
    const last = messages.map(m => Boolean(m.compaction)).lastIndexOf(true);
    return messages.slice(last + 1).filter(m => !m.compaction);
}

/**
 * The model writes a summary of the chat; a compaction card holding it is added to the chat, and
 * later requests send the summary instead of the messages before it (the messages stay visible).
 */
/**
 * How long a summary may take. The summary is a whole non-streamed answer over the full chat, which a local
 * model can take minutes to write; the client's 10-second default made every longer compaction fail
 * ("Request timed out after 10000ms", owner report 2026-11-29).
 */
const COMPACT_TIMEOUT_MS = 5 * 60 * 1000;

export async function compactSession(sessionId: string, auto: boolean): Promise<void> {
    if (running.has(sessionId)) return;
    running.add(sessionId);
    const store = useChatStore.getState();
    // The whole chat, as a request sends it: a reopened long chat has only its newest page loaded
    let messages: ChatMessage[];
    try { messages = await store.historyMessages(sessionId); } catch (error) {
        running.delete(sessionId);
        toast.error(`The chat could not be compacted: ${error instanceof Error ? error.message : String(error)}`);
        return;
    }
    const replaced = messagesSinceCompaction(messages).length;
    const history = buildChatHistory(messages);
    if (replaced < MIN_MANUAL_COMPACT || history.length < 2) { running.delete(sessionId); return; }

    const now = new Date();
    store.addMessage(sessionId, {
        sender: 'system',
        text: '',
        time: now.toTimeString().slice(0, 8),
        date: now.getTime(),
        compaction: { summary: '', replacedMessages: replaced, auto, status: 'running' },
    });
    const index = (useChatStore.getState().sessions[sessionId]?.messages.length || 1) - 1;
    const finish = (update: Partial<NonNullable<ChatMessage['compaction']>>) =>
        useChatStore.getState().updateMessage(sessionId, index, message => ({
            ...message,
            text: update.summary ?? message.text,
            compaction: { ...message.compaction!, ...update },
        }));
    try {
        const response = await chatApi.createCompletion({
            // The parts are the same ones a normal send carries
            messages: [...history, { role: 'user', content: COMPACT_REQUEST }] as ChatCompletionRequest['messages'],
            temporary_chat: 'lite',
            think_mode: 'off',
            tool_choice: 'none',
        }, undefined, COMPACT_TIMEOUT_MS);
        const content = response.choices?.[0]?.message?.content;
        const summary = typeof content === 'string' ? content.trim() : '';
        if (!summary) throw new Error('The model returned no summary');
        finish({ summary, status: 'done' });
    } catch (error) {
        finish({ status: 'failed', error: error instanceof Error ? error.message : String(error) });
    } finally {
        running.delete(sessionId);
    }
}
