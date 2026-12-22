import { useEffect, useState } from 'react';
import type { ChatPanelId, ChatWindowPanels } from '@cluaiz/ui/chat';
import type { ChatCompletionRequest } from '../../../api/engine/chat';
import type { SendChatOptions } from '../../../core/engine';
import type { ChatMessage } from '../../../store/chat/types';
import { useChatStore } from '../../../store/chat/useChatStore';
import { errorMessage } from '../../../api/client/errors';
import { buildChatHistory, contextPreviewRequest } from '../utils/chatRequest';
import { useAiMemory } from './useAiMemory';
import { useConversationMemory } from './useConversationMemory';
import { useContextDetails } from './useContextDetails';

interface Options {
    /** A chat bound to another surface (IDE, extension) gets no chat menu dialogs. */
    enabled: boolean;
    chatId?: string | null;
    privateChat: boolean;
    workspacePath?: string;
    messages: ChatMessage[];
    draftText: string;
    getRequestOptions(): SendChatOptions | undefined;
}

/** The messages Context Diagnostics counts and previews: the whole chat as a request sends it, or the given ones without a chat */
export const wholeChatFor = async (chatId: string | null | undefined, messages: ChatMessage[]) =>
    chatId ? useChatStore.getState().historyMessages(chatId) : messages;

/** The data of the chat menu dialogs (AI Memory, Conversation Memory, Context Diagnostics); the SDK ChatWindow draws them. */
export function useChatPanels({ enabled, chatId, privateChat, workspacePath, messages, draftText, getRequestOptions }: Options) {
    const [open, setOpen] = useState<ChatPanelId | null>(null);
    const aiMemory = useAiMemory({ open: enabled && open === 'ai_memory', chatId, workspacePath, privateChat });
    const conversationMemory = useConversationMemory({ open: enabled && open === 'conversation_memory', chatId, privateChat });
    const context = useContextDetails({ open: enabled && open === 'context_diagnostics', chatId, privateChat });
    // The count and the preview use the whole chat, as a request does: a reopened chat has only its newest page loaded
    const diagnostics = enabled && open === 'context_diagnostics';
    const [whole, setWhole] = useState<{ messages: ChatMessage[] | null; error: string | null }>({ messages: null, error: null });
    const wholeChat = () => wholeChatFor(chatId, messages);
    useEffect(() => {
        if (!diagnostics) { setWhole({ messages: null, error: null }); return; }
        let live = true;
        wholeChat().then(list => live && setWhole({ messages: list, error: null }),
            reason => live && setWhole({ messages: null, error: errorMessage(reason) }));
        return () => { live = false; };
    }, [diagnostics, chatId, messages]); // eslint-disable-line react-hooks/exhaustive-deps
    const panels: ChatWindowPanels | undefined = enabled ? {
        open, onOpenChange: setOpen, chatId, privateChat, workspacePath, draftText,
        aiMemory, conversationMemory,
        contextDiagnostics: {
            ...context,
            previewError: whole.error ? `The saved chat could not be read: ${whole.error}` : context.previewError,
            historyCount: buildChatHistory(whole.messages ?? messages, { preservePlainUserErrors: true }).length,
            runPreview: async (nextMessage: string) => {
                let list: ChatMessage[];
                try { list = await wholeChat(); } catch (reason) { setWhole({ messages: null, error: errorMessage(reason) }); return; }
                setWhole({ messages: list, error: null });
                await context.runPreview(contextPreviewRequest(list, nextMessage, getRequestOptions()) as ChatCompletionRequest);
            },
        },
    } : undefined;
    return { panels, openPanel: setOpen };
}
