import { useEffect, useState } from 'react';
import type { ChatPanelId, ChatWindowPanels } from '@cluaiz/ui/chat';
import type { ChatCompletionRequest } from '../../../api/engine/chat';
import type { SendChatOptions } from '../../../core/engine';
import type { ChatMessage } from '../../../store/chat/types';
import { useChatStore } from '../../../store/chat/useChatStore';
import { errorMessage } from '../../../api/client/errors';
import { buildChatHistory, contextPreviewRequest } from '../utils/chatRequest';
import { soundOptions } from '../utils/modelSound';
import { chatRequestModel } from '../../../store/cloud/useProvidersStore';
import { useEngineStore } from '../../../store/engine/useEngineStore';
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

/** The saved messages older than the first loaded one that is saved, then the loaded messages (as `historyWithOlderSaved`) */
export function withOlderSaved(saved: ChatMessage[], loaded: ChatMessage[]): ChatMessage[] {
    const savedIds = new Set(saved.map(message => message.id));
    const anchor = loaded.find(message => savedIds.has(message.id));
    const loadedIds = new Set(loaded.map(message => message.id));
    const older = anchor ? saved.slice(0, saved.findIndex(message => message.id === anchor.id)) : saved.filter(message => !loadedIds.has(message.id));
    return [...older, ...loaded];
}

/** The data of the chat menu dialogs (AI Memory, Conversation Memory, Context Diagnostics); the SDK ChatWindow draws them. */
export function useChatPanels({ enabled, chatId, privateChat, workspacePath, messages, draftText, getRequestOptions }: Options) {
    const [open, setOpen] = useState<ChatPanelId | null>(null);
    const aiMemory = useAiMemory({ open: enabled && open === 'ai_memory', chatId, workspacePath, privateChat });
    const conversationMemory = useConversationMemory({ open: enabled && open === 'conversation_memory', chatId, privateChat });
    const context = useContextDetails({ open: enabled && open === 'context_diagnostics', chatId, privateChat });
    // The count and the preview use the whole chat, as a request does: a reopened chat has only its newest page loaded.
    // The saved chat is read once when the panel opens (and again for another chat); while it is open, the messages
    // in memory are put after the saved ones older than them, so a streamed answer does not read the chat per token.
    const diagnostics = enabled && open === 'context_diagnostics';
    const [whole, setWhole] = useState<{ chatId: string | null; messages: ChatMessage[] | null; error: string | null }>(
        { chatId: null, messages: null, error: null });
    const wholeChat = () => wholeChatFor(chatId, messages);
    useEffect(() => {
        const id = chatId ?? null;
        setWhole({ chatId: id, messages: null, error: null });
        if (!diagnostics || !id) return;
        let live = true;
        wholeChatFor(id, []).then(list => live && setWhole({ chatId: id, messages: list, error: null }),
            reason => live && setWhole({ chatId: id, messages: null, error: errorMessage(reason) }));
        return () => { live = false; };
    }, [diagnostics, chatId]);
    // Only this chat's read counts; another chat's answer, or one from before a switch, is never shown
    const own = whole.chatId === (chatId ?? null) ? whole : { messages: null, error: null };
    const counted = own.messages ? withOlderSaved(own.messages, messages) : messages;
    const panels: ChatWindowPanels | undefined = enabled ? {
        open, onOpenChange: setOpen, chatId, privateChat, workspacePath, draftText,
        aiMemory, conversationMemory,
        contextDiagnostics: {
            ...context,
            previewError: own.error ? `The saved chat could not be read: ${own.error}` : context.previewError,
            historyCount: buildChatHistory(counted, { preservePlainUserErrors: true }).length,
            runPreview: async (nextMessage: string) => {
                const id = chatId ?? null;
                let list: ChatMessage[];
                try { list = await wholeChat(); } catch (reason) { setWhole({ chatId: id, messages: null, error: errorMessage(reason) }); return; }
                setWhole({ chatId: id, messages: list, error: null });
                const options = getRequestOptions();
                const sound = await soundOptions(list, options?.model ?? chatRequestModel(useEngineStore.getState().permissions?.chat_models?.text));
                await context.runPreview(contextPreviewRequest(list, nextMessage, options, undefined, sound) as ChatCompletionRequest);
            },
        },
    } : undefined;
    return { panels, openPanel: setOpen };
}
