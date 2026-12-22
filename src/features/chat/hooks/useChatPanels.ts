import { useState } from 'react';
import type { ChatPanelId, ChatWindowPanels } from '@cluaiz/ui/chat';
import type { ChatCompletionRequest } from '../../../api/engine/chat';
import type { SendChatOptions } from '../../../core/engine';
import type { ChatMessage } from '../../../store/chat/types';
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

/** The data of the chat menu dialogs (AI Memory, Conversation Memory, Context Diagnostics); the SDK ChatWindow draws them. */
export function useChatPanels({ enabled, chatId, privateChat, workspacePath, messages, draftText, getRequestOptions }: Options) {
    const [open, setOpen] = useState<ChatPanelId | null>(null);
    const aiMemory = useAiMemory({ open: enabled && open === 'ai_memory', chatId, workspacePath, privateChat });
    const conversationMemory = useConversationMemory({ open: enabled && open === 'conversation_memory', chatId, privateChat });
    const context = useContextDetails({ open: enabled && open === 'context_diagnostics', chatId, privateChat });
    const panels: ChatWindowPanels | undefined = enabled ? {
        open, onOpenChange: setOpen, chatId, privateChat, workspacePath, draftText,
        aiMemory, conversationMemory,
        contextDiagnostics: {
            ...context,
            historyCount: buildChatHistory(messages, { preservePlainUserErrors: true }).length,
            runPreview: (nextMessage: string) => context.runPreview(
                contextPreviewRequest(messages, nextMessage, getRequestOptions()) as ChatCompletionRequest),
        },
    } : undefined;
    return { panels, openPanel: setOpen };
}
