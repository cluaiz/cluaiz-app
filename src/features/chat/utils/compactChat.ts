import { chatApi, type ChatCompletionRequest } from '../../../api/engine/chat';
import { useChatStore } from '../../../store/chat/useChatStore';
import { isStartRow, isTemporaryRow } from '../../../store/chat/temporaryRow';
import type { ChatMessage } from '../../../store/chat/types';
import { buildChatHistory, compactionCovers, historyIds, lastCompaction, selectChatContext } from './chatRequest';
import { soundOptions } from './modelSound';
import { useEngineStore } from '../../../store/engine/useEngineStore';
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

/**
 * Messages that a new compaction would replace: those a summary is written from and the newest card does not cover.
 * What a summary leaves out (failed turns, stopped empty answers) is never covered, so counting it would start one
 * automatic compaction after another. `countFailed`: a failed card
 * counts too, so automatic compaction does not try again after every answer; "Compact now" passes false, so a failed
 * compaction can be tried again at once.
 */
export function messagesSinceCompaction(messages: ChatMessage[], countFailed = true) {
    const card = countFailed ? lastCompaction(messages, false) : lastCompaction(messages.filter(m => m.compaction?.status !== 'failed'), false);
    const covered = card ? compactionCovers(messages, card) : new Set<string>();
    return selectChatContext(messages).filter(m => !covered.has(m.id));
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
    // Never while this chat streams an answer, read from the store: the chat view's own flag is lost when another view
    // is opened. A compaction already running when an answer starts is safe: its card sits above that answer.
    // A spoken answer sets no stream flag, and until it is logged its row has a temporary id a card must not name.
    const { streamingSessionId, sessions } = useChatStore.getState();
    if (running.has(sessionId) || streamingSessionId === sessionId || sessions[sessionId]?.messages.some(row => isTemporaryRow(row) && !isStartRow(row))) return;
    running.add(sessionId);
    // The card goes in first, before any wait: a message sent while the chat is read comes after it, so the
    // answer that streams into the newest message is never cut off by a card added later
    const loaded = useChatStore.getState().sessions[sessionId]?.messages ?? [];
    const now = new Date();
    useChatStore.getState().addMessage(sessionId, {
        sender: 'system',
        text: '',
        time: now.toTimeString().slice(0, 8),
        date: now.getTime(),
        compaction: { summary: '', replacedMessages: messagesSinceCompaction(loaded).length, auto, status: 'running' },
    });
    const cardId = useChatStore.getState().sessions[sessionId]?.messages.at(-1)?.id;
    if (!cardId) { running.delete(sessionId); return; }
    // The card is found by its id at each change, never by a position kept across a wait (older pages, deletes)
    const withCard = (change: (index: number) => void) => {
        const index = useChatStore.getState().sessions[sessionId]?.messages.findIndex(m => m.id === cardId) ?? -1;
        if (index >= 0) change(index);
    };
    // A card that never got going was not saved; it leaves the open chat only
    const drop = () => useChatStore.setState(state => {
        const session = state.sessions[sessionId];
        return session ? { sessions: { ...state.sessions, [sessionId]: { ...session, messages: session.messages.filter(m => m.id !== cardId) } } } : state;
    });
    try {
        // The whole chat, as a request sends it (a reopened long chat has only its newest page loaded); the summary
        // is written from the messages above the card, and the card names them, so every later one is still sent
        let whole: ChatMessage[];
        try { whole = await useChatStore.getState().historyMessages(sessionId); } catch (error) {
            drop();
            toast.error(`The chat could not be compacted: ${error instanceof Error ? error.message : String(error)}`);
            return;
        }
        // The cut is the card's place in the open chat: a read of the whole saved chat lists messages saved during the
        // read (a prompt, a half-written answer) before the unsaved card, and they must stay out of this summary
        const open = useChatStore.getState().sessions[sessionId]?.messages ?? [];
        const newer = new Set(open.slice(open.findIndex(m => m.id === cardId) + 1).map(m => m.id));
        const at = whole.findIndex(m => m.id === cardId);
        const messages = (at < 0 ? whole : whole.slice(0, at)).filter(m => m.id !== cardId && !newer.has(m.id));
        const replaced = messagesSinceCompaction(messages, auto).length;
        // The request below names no model, so the Engine's own chat model answers it
        const history = buildChatHistory(messages, await soundOptions(messages, useEngineStore.getState().permissions?.chat_models?.text ?? undefined));
        if (replaced < MIN_MANUAL_COMPACT || history.length < 2) { drop(); return; }
        // Exactly what the summary is written from (`history`): a message left out of it is not covered and is sent later
        const covers = historyIds(messages);
        const finish = (update: Partial<NonNullable<ChatMessage['compaction']>>) => withCard(index =>
            useChatStore.getState().updateMessage(sessionId, index, message => ({
                ...message,
                text: update.summary ?? message.text,
                compaction: { ...message.compaction!, replacedMessages: replaced, covers, ...update },
            })));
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
        }
    } finally {
        running.delete(sessionId);
    }
}
