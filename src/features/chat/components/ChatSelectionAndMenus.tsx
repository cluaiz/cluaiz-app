import React from 'react';
import { Copy, Trash2, X, Reply } from '../../../../packages/sdk/src/icons/animated/named';
import { MessageContextMenu } from '../../../components/ui/context-menu/MessageContextMenu';
import { GlobalChatContextMenu } from '../../../components/ui/context-menu/GlobalChatContextMenu';
import type { ChatMessage } from '../../../store/chat/types';
import { Button } from '../../../../packages/sdk/src/ui';


interface ChatMessageSelectionBarProps {
    selectedIndices: number[];
    messages: ChatMessage[];
    readOnly: boolean;
    onClear: () => void;
    onDeleteIndices: (indices: number[]) => void;
}

/** Bottom bar for copying or deleting multi-selected chat messages. */
export const ChatMessageSelectionBar: React.FC<ChatMessageSelectionBarProps> = ({
    selectedIndices,
    messages,
    readOnly,
    onClear,
    onDeleteIndices,
}) => (
    <div className="flex-shrink-0 bg-[var(--bg-primary)] border border-[var(--border-color)] p-3 mx-2 mb-2 rounded-2xl flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-3">
            <Button variant="bare"
                onClick={onClear}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors p-1.5 rounded-md hover:bg-[var(--bg-secondary)]"
            >
                <X size={20} />
            </Button>
            <span className="text-[var(--text-primary)] font-bold text-sm">{selectedIndices.length} Selected</span>
        </div>
        <div className="flex items-center gap-2">
            <Button variant="bare"
                onClick={() => {
                    if (selectedIndices.length === 0) return;
                    const textToCopy = [...selectedIndices].sort((a, b) => a - b).map(i => messages[i].text).join('\n\n');
                    navigator.clipboard.writeText(textToCopy);
                    onClear();
                }}
                disabled={selectedIndices.length === 0}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors font-medium text-sm disabled:opacity-50"
            >
                <Copy size={16} /> Copy
            </Button>
            {!readOnly && (
                <Button variant="bare"
                    onClick={() => {
                        if (selectedIndices.length === 0) return;
                        onDeleteIndices([...selectedIndices].sort((a, b) => b - a));
                        onClear();
                    }}
                    disabled={selectedIndices.length === 0}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-red-500 hover:bg-red-500/10 transition-colors font-medium text-sm disabled:opacity-50"
                >
                    <Trash2 size={16} /> Delete
                </Button>
            )}
        </div>
    </div>
);

interface TextSelectionPopoverProps {
    selectionMenu: { x: number; y: number; text: string; messageIndex: number };
    readOnly: boolean;
    onReply: (reply: { text: string; messageIndex: number; type: 'selection' }) => void;
    onClose: () => void;
}

/** Floating Copy/Reply popover shown above highlighted message text. */
export const TextSelectionPopover: React.FC<TextSelectionPopoverProps> = ({
    selectionMenu,
    readOnly,
    onReply,
    onClose,
}) => (
    <div
        className="fixed z-[100] flex items-center gap-0.5 p-1 rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)]/95 backdrop-blur-xl shadow-[0_8px_30px_rgba(0,0,0,0.35)] -translate-x-1/2 -translate-y-full select-none"
        style={{ left: selectionMenu.x, top: selectionMenu.y - 10, borderStyle: 'var(--border-style)' }}
        onMouseDown={(e) => e.stopPropagation()}
    >
        {[
            { label: 'Copy', icon: Copy, run: () => navigator.clipboard.writeText(selectionMenu.text) },
            ...(!readOnly ? [{ label: 'Reply', icon: Reply, run: () => onReply({ text: selectionMenu.text, messageIndex: selectionMenu.messageIndex, type: 'selection' }) }] : []),
        ].map(({ label, icon: Icon, run }) => (
            <Button variant="bare"
                key={label}
                type="button"
                className="group flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-px-13 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] transition-colors cursor-pointer"
                onMouseDown={(e) => {
                    e.preventDefault();
                    run();
                    onClose();
                    window.getSelection()?.removeAllRanges();
                }}
            >
                <Icon size={15} className="opacity-70 group-hover:opacity-100 transition-opacity" />
                {label}
            </Button>
        ))}
    </div>
);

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
