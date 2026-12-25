import { useRef } from 'react';
import { ChatMemoryDialog, type ChatMemoryData } from './ChatMemoryDialog';
import { ChatConversationMemoryDialog, type ChatConversationMemoryData } from './ChatConversationMemoryDialog';
import { ChatContextDiagnosticsDialog, type ChatContextDiagnosticsData } from './ChatContextDiagnosticsDialog';

/** The chat menu's dialogs; each id is also its chat menu row. */
export type ChatPanelId = 'ai_memory' | 'conversation_memory' | 'context_diagnostics';
export const CHAT_PANEL_IDS: readonly ChatPanelId[] = ['ai_memory', 'conversation_memory', 'context_diagnostics'];

/** The chat menu dialogs (AI Memory, Conversation Memory, Context Diagnostics). A dialog and its menu row show only when its data is given. */
export interface ChatWindowPanels {
    /** The open dialog, or null. */
    open: ChatPanelId | null;
    onOpenChange(panel: ChatPanelId | null): void;
    chatId?: string | null;
    /** Private chats read and save no memory and get no diagnostics. */
    privateChat?: boolean;
    /** The project folder the AI Memory notes belong to. */
    workspacePath?: string;
    /** The composer text; Context Diagnostics fills its preview message with it. */
    draftText?: string;
    aiMemory?: ChatMemoryData;
    conversationMemory?: ChatConversationMemoryData;
    contextDiagnostics?: ChatContextDiagnosticsData;
}

/** Whether a dialog has its data (its menu row shows). */
export function hasChatPanel(panels: ChatWindowPanels | undefined, id: string): boolean {
    if (!panels) return false;
    if (id === 'ai_memory') return Boolean(panels.aiMemory);
    if (id === 'conversation_memory') return Boolean(panels.conversationMemory);
    if (id === 'context_diagnostics') return Boolean(panels.contextDiagnostics);
    return false;
}

/** Draws the open chat menu dialog. */
export function ChatWindowPanelDialogs({ panels }: { panels?: ChatWindowPanels }) {
    /** Made when they are first opened, and kept for the way they close. */
    const used = useRef(new Set<ChatPanelId>());
    if (!panels) return null;
    const { open, onOpenChange, chatId, privateChat, workspacePath, draftText } = panels;
    if (open) used.current.add(open);
    const close = () => onOpenChange(null);
    return <>
        {panels.aiMemory && used.current.has('ai_memory') && <ChatMemoryDialog open={open === 'ai_memory'} onClose={close} chatId={chatId}
            workspacePath={workspacePath} privateChat={privateChat} memory={panels.aiMemory} />}
        {panels.conversationMemory && used.current.has('conversation_memory') && <ChatConversationMemoryDialog open={open === 'conversation_memory'} onClose={close}
            chatId={chatId} privateChat={privateChat} memory={panels.conversationMemory}
            onOpenContextDiagnostics={panels.contextDiagnostics ? () => onOpenChange('context_diagnostics') : undefined} />}
        {panels.contextDiagnostics && used.current.has('context_diagnostics') && <ChatContextDiagnosticsDialog open={open === 'context_diagnostics'} onClose={close}
            chatId={chatId} privateChat={privateChat} draftText={draftText} diagnostics={panels.contextDiagnostics} />}
    </>;
}
