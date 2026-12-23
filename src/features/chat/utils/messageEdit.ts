import type { ChatMessage } from '../../../store/chat/useChatStore';

/** A message of yours that is being edited in the message box */
export interface MessageEdit { chatId: string; messageId: string; text: string; messageIndex: number }

/**
 * Where the edited message is now, or -1 when the edit does not count: another chat is open, the message is gone, or a
 * newer message of yours came behind it (only the last one can be edited, and sending the edit deletes what follows it).
 */
export function editedIndex(edit: MessageEdit, chatId: string | null, messages: ChatMessage[]): number {
    if (edit.chatId !== chatId) return -1;
    const index = messages.findIndex(message => message.id === edit.messageId);
    return index >= 0 && !messages.slice(index + 1).some(message => message.sender === 'user') ? index : -1;
}
