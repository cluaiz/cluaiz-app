import React from 'react';
import { Pencil, X, CornerDownRight, Trash2 } from '../../../../packages/sdk/src/icons/animated/named';
import { ApprovalTabs } from './ApprovalTabs';
import { Button } from '../../../../packages/sdk/src/ui';


interface QueuedPromptItem {
    id: string;
    text: string;
    options: import('../../../core/engine').SendChatOptions;
}

interface ChatComposerTabsProps {
    pendingApprovals: any[];
    editing: { messageIndex: number; text: string } | null;
    replyingTo: { text: string; messageIndex: number; type?: 'message' | 'selection' } | null;
    pendingQueue: QueuedPromptItem[];
    onCancelEdit: () => void;
    onCancelReply: () => void;
    onJumpToReplyTarget: (msgIndex: number, textSnippet?: string) => void;
    onSteer: (item: QueuedPromptItem) => void;
    onEditQueued: (item: QueuedPromptItem) => void;
    onRemoveQueued: (id: string) => void;
}

/** Renders the attached Approvals, Edit, Reply, and Queued Prompts tabs above the composer. */
export const ChatComposerTabs: React.FC<ChatComposerTabsProps> = ({
    pendingApprovals,
    editing,
    replyingTo,
    pendingQueue,
    onCancelEdit,
    onCancelReply,
    onJumpToReplyTarget,
    onSteer,
    onEditQueued,
    onRemoveQueued,
}) => {
    if (!replyingTo && !editing && pendingQueue.length === 0 && pendingApprovals.length === 0) {
        return null;
    }

    return (
        <div className="mx-5 -mb-[1px] z-20 relative flex flex-col gap-1">
            <ApprovalTabs approvals={pendingApprovals} />
            {editing && (
                <div className="w-full flex items-center justify-between px-3.5 py-1.5 rounded-t-[14px] bg-[var(--bg-secondary)] border border-b-0 border-[var(--border-color)]/60 group-focus-within/composer:border-[var(--accent-color)]/40 transition-colors text-xs text-[var(--text-secondary)] select-none">
                    <div className="flex items-center gap-2 min-w-0 flex-1 mr-3">
                        <Pencil className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                        <span className="text-px-10 uppercase font-bold text-[var(--accent-color)] tracking-wider shrink-0">Edit</span>
                        <span className="text-[var(--text-muted)] shrink-0 select-none">|</span>
                        <span className="truncate text-px-12 font-medium text-[var(--text-primary)]">{editing.text}</span>
                    </div>
                    <Button variant="bare"
                        type="button"
                        onClick={onCancelEdit}
                        className="shrink-0 border-l border-[var(--border-color)] pl-3 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer bg-transparent flex items-center"
                        title="Cancel edit"
                    >
                        <X className="w-3.5 h-3.5" />
                    </Button>
                </div>
            )}
            {replyingTo && (
                <div className="w-full flex items-center justify-between px-3.5 py-1.5 rounded-t-[14px] bg-[var(--bg-secondary)] border border-b-0 border-[var(--border-color)]/60 group-focus-within/composer:border-[var(--accent-color)]/40 transition-colors text-xs text-[var(--text-secondary)] select-none">
                    <div
                        onClick={() => onJumpToReplyTarget(replyingTo.messageIndex, replyingTo.text)}
                        className="flex items-center gap-2 min-w-0 flex-1 mr-3 cursor-pointer group/reply hover:opacity-90 transition-opacity"
                        title="Click to view referenced text in chat"
                    >
                        <CornerDownRight className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0 transition-transform group-hover/reply:translate-x-0.5" />
                        <span className="text-px-10 uppercase font-bold text-[var(--accent-color)] tracking-wider shrink-0">Reply</span>
                        <span className="text-[var(--text-muted)] shrink-0 select-none">|</span>
                        <span className="truncate text-px-12 font-medium text-[var(--text-primary)] group-hover/reply:underline underline-offset-2">
                            {replyingTo.text}
                        </span>
                    </div>
                    <div className="flex items-center shrink-0 border-l border-[var(--border-color)] pl-3">
                        <Button variant="bare"
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onCancelReply(); }}
                            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer bg-transparent border-0 p-0 flex items-center justify-center"
                            title="Cancel reply"
                        >
                            <X className="w-3.5 h-3.5" />
                        </Button>
                    </div>
                </div>
            )}
            {pendingQueue.map((item) => (
                <div
                    key={item.id}
                    className="w-full flex items-center justify-between px-3.5 py-1.5 rounded-t-[14px] bg-[var(--bg-secondary)] border border-b-0 border-[var(--border-color)]/60 group-focus-within/composer:border-[var(--accent-color)]/40 transition-colors text-xs text-[var(--text-secondary)] select-none"
                >
                    <div className="flex items-center gap-2 min-w-0 flex-1 mr-3">
                        <CornerDownRight className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                        <span className="truncate text-px-12 font-medium text-[var(--text-primary)]">
                            {item.text || 'Attached prompt'}
                        </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 border-l border-[var(--border-color)] pl-3">
                        <Button variant="bare"
                            type="button"
                            onClick={() => onSteer(item)}
                            className="flex items-center gap-1 text-px-11 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer bg-transparent border-0 p-0"
                            title="Steer"
                        >
                            <span>↳ Steer</span>
                        </Button>
                        <Button variant="bare"
                            type="button"
                            onClick={() => onEditQueued(item)}
                            className="text-[var(--text-muted)] hover:text-[var(--accent-color)] transition-colors cursor-pointer bg-transparent border-0 p-0"
                            title="Edit prompt"
                        >
                            <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="bare"
                            type="button"
                            onClick={() => onRemoveQueued(item.id)}
                            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer bg-transparent border-0 p-0"
                            title="Cancel"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                    </div>
                </div>
            ))}
        </div>
    );
};
