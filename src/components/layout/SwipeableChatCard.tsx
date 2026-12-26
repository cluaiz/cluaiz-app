import React from 'react';
import { ChatSwipeRow } from '@cluaiz/ui/chat';
import { Archive as ArchiveIcon, Pin as PinIcon, Trash2 } from '@cluaiz/ui/icon';

export interface ChatItemCardData {
    id: string;
    name: string;
    avatar?: string;
    time?: string;
    message?: string;
    lastPreview?: string;
    tags?: string[];
    model?: string;
    modelProvider?: string;
    pinned?: boolean;
    archived?: boolean;
    status?: any;
}

/** A short tag from the model's own id (the part after a provider prefix); never guessed from known names. */
export function formatModelTag(raw?: string): string {
    if (!raw) return '';
    const trimmed = raw.trim();
    const base = trimmed.split(/[/\\:]/).pop() || trimmed;
    return base.replace(/\.(gguf|bin|onnx)$/i, '').replace(/[-_]instruct/i, '').replace(/[-_]chat/i, '').slice(0, 16);
}

export interface SwipeableChatCardProps {
    readOnly?: boolean;
    chat: ChatItemCardData;
    isSelected: boolean;
    selectMode: boolean;
    isStreaming: boolean;
    selectedIds: Set<string>;
    isEditing?: boolean;
    onSaveTitle?: (newTitle: string) => void;
    onCancelEdit?: () => void;
    onSelectChat: () => void;
    onToggleSelect: () => void;
    onContextMenu: (e: React.MouseEvent) => void;
    onDeleteChat: (chatId: string) => void;
    onToggleArchive: (chatId: string) => void;
    onTogglePin: (chatId: string) => void;
    /** Optional content before the title (a project row shows its icon here) */
    leading?: React.ReactNode;
    /** Optional content shown at the right on row hover (a project row shows "+ new chat" here) */
    trailing?: React.ReactNode;
    footer?: React.ReactNode;
}

/** A chat of the App in a list: `ChatSwipeRow` of the SDK with the App's actions. Slide right: pin. Slide left: archive, and delete by holding. */
export const SwipeableChatCard: React.FC<SwipeableChatCardProps> = ({
    readOnly = false, chat, isSelected, selectMode, isStreaming, selectedIds, isEditing = false, onSaveTitle, onCancelEdit,
    onSelectChat, onToggleSelect, onContextMenu, onDeleteChat, onToggleArchive, onTogglePin, leading, trailing, footer,
}) => (
    <ChatSwipeRow
        title={chat.name || 'New Chat'}
        text={chat.message || chat.lastPreview || 'No messages yet'}
        time={chat.time}
        tags={chat.tags}
        dimmed={chat.archived}
        active={isSelected}
        selectable={selectMode}
        selected={selectMode && selectedIds.has(chat.id)}
        editing={isEditing}
        onSaveTitle={readOnly ? undefined : onSaveTitle}
        onCancelEdit={onCancelEdit}
        leading={leading}
        trailing={trailing}
        footer={footer}
        marks={<>
            {chat.pinned && <PinIcon className="w-3.5 h-3.5 text-[var(--accent-color)] fill-[var(--accent-color)] rotate-45" />}
            {isStreaming && (
                <span className="inline-flex items-center gap-0.5" title="Generating...">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)] animate-bounce" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)] animate-bounce [animation-delay:150ms]" />
                </span>
            )}
        </>}
        startActions={readOnly ? undefined : [
            { id: 'pin', label: chat.pinned ? 'Unpin chat' : 'Pin chat', tone: 'accent', icon: <PinIcon className={`w-4 h-4 ${chat.pinned ? 'fill-current rotate-45' : ''}`} />, onAct: () => onTogglePin(chat.id) },
        ]}
        endActions={readOnly ? undefined : [
            { id: 'archive', label: chat.archived ? 'Restore chat' : 'Archive chat', icon: <ArchiveIcon className="w-4 h-4" />, onAct: () => onToggleArchive(chat.id) },
            { id: 'delete', label: 'Delete chat', tone: 'danger', icon: <Trash2 className="w-4 h-4" />, onAct: () => onDeleteChat(chat.id) },
        ]}
        onOpen={onSelectChat}
        onToggle={onToggleSelect}
        onMenu={readOnly ? undefined : onContextMenu}
    />
);

export default SwipeableChatCard;
