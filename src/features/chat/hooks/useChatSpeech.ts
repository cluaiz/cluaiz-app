import { useChatStore, type ChatMessage } from '../../../store/chat/useChatStore';
import { cluaizEngine } from '../../../core/engine';
import { writtenRow } from '../../../store/chat/listedChats';
import { useSpeechHighlightStore } from '../../../store/chat/useSpeechHighlightStore';
import { useEngineSpeech } from './useEngineSpeech';

interface Target { messageId: string; text: string; streaming?: boolean }
type Chats = Pick<ReturnType<typeof useChatStore.getState>, 'sessions' | 'streamingSessionId' | 'streamingMessageId'>;

/** The message that is read aloud as it is now, also while another chat is open. A chat of an extension is not in the store: `target` holds its words. */
export function spokenNow({ sessions, streamingSessionId, streamingMessageId }: Chats, target: Target): Required<Target> {
    const own = (id: string): ChatMessage | undefined => sessions[id]?.messages.find(message => message.id === target.messageId);
    const written = streamingSessionId ? own(streamingSessionId) : undefined;
    if (written) return { messageId: target.messageId, text: written.text, streaming: written === writtenRow(sessions[streamingSessionId!], streamingSessionId, streamingMessageId)
        // Not the newest answer of the chat, and still written
        || cluaizEngine.isAnswering(target.messageId) };
    for (const id in sessions) { const message = own(id); if (message) return { messageId: target.messageId, text: message.text, streaming: false }; }
    return { messageId: target.messageId, text: target.text, streaming: Boolean(target.streaming) };
}

/** Reads a message aloud for the sound bar. It follows an answer that is still being written to its last word. */
export function useChatSpeech(target: Target) {
    const text = useChatStore(state => spokenNow(state, target).text), isStreamingAi = useChatStore(state => spokenNow(state, target).streaming);
    return useEngineSpeech({ messageId: target.messageId, text, isStreamingAi, autoStart: true, onClose: () => useSpeechHighlightStore.getState().closeDeck() });
}
