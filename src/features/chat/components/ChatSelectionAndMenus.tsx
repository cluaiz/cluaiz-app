import React from 'react';
import { MessageContextMenu, GlobalChatContextMenu } from '@cluaiz/ui/chat';
import type { ChatMessage } from '../../../store/chat/types';

export { ChatMessageSelectionBar, TextSelectionPopover } from '@cluaiz/ui/chat';

interface ChatContextMenusProps {
    msgMenu: { isOpen: boolean; x: number; y: number; messageIndex: number; isPinned: boolean; isStarred: boolean } | null;
    globalMenu: { isOpen: boolean; x: number; y: number } | null;
    readOnly: boolean;
    streamingHere: boolean;
    messages: ChatMessage[];
    isBoundChat: boolean;
    activeSessionId: string | null;
    isArchived: boolean;
    privateNow: boolean;
    projectChat?: boolean;
    onCloseMsgMenu: () => void;
    onMessageAction: (act: any, messageIndex: number) => void;
    onMessageReact: (emoji: string, messageIndex: number) => void;
    onCloseGlobalMenu: () => void;
    onGlobalAction: (act: any) => void;
}

/** Renders per-message and global chat context menus when open. */
export const ChatContextMenus: React.FC<ChatContextMenusProps> = ({
    msgMenu, globalMenu, readOnly, streamingHere, messages, isBoundChat,
    activeSessionId, isArchived, privateNow, projectChat,
    onCloseMsgMenu, onMessageAction, onMessageReact, onCloseGlobalMenu, onGlobalAction,
}) => (
    <>
        {msgMenu?.isOpen && (
            <MessageContextMenu
                x={msgMenu.x}
                y={msgMenu.y}
                isOpen={msgMenu.isOpen}
                isPinned={msgMenu.isPinned}
                isStarred={msgMenu.isStarred}
                readOnly={readOnly}
                canEdit={!readOnly && !streamingHere && messages[msgMenu.messageIndex]?.sender === 'user'
                    && !messages.slice(msgMenu.messageIndex + 1).some(message => message.sender === 'user')}
                onClose={onCloseMsgMenu}
                onAction={(act) => onMessageAction(act, msgMenu.messageIndex)}
                onReact={(emoji) => onMessageReact(emoji, msgMenu.messageIndex)}
            />
        )}

        {!isBoundChat && activeSessionId && messages.length > 0 && globalMenu?.isOpen && (
            <GlobalChatContextMenu
                x={globalMenu.x}
                y={globalMenu.y}
                isOpen={globalMenu.isOpen}
                onClose={onCloseGlobalMenu}
                onAction={onGlobalAction}
                isArchived={isArchived}
                isPrivateChat={privateNow}
                allowArchive={!readOnly && !projectChat}
            />
        )}
    </>
);
