import React from 'react';
import { Pencil, X, CornerDownRight, Trash2 } from '../icon';
import { ComposerAttachment, composerAttachmentAction, composerAttachmentIcon } from './ComposerAttachment';
import { Button } from '../button';

/** A prompt waiting while an answer streams; the owner may carry its own fields (the App keeps send options). */
export interface ChatQueuedPrompt {
    id: string;
    text: string;
}

export interface ChatComposerTabsProps<Q extends ChatQueuedPrompt = ChatQueuedPrompt> {
    /** Cards for calls waiting for approval, drawn first (the App passes its ApprovalTabs). */
    approvals?: React.ReactNode;
    editing: { messageIndex: number; text: string } | null;
    replyingTo: { text: string; messageIndex: number; type?: 'message' | 'selection' } | null;
    pendingQueue: Q[];
    onCancelEdit: () => void;
    onCancelReply: () => void;
    onJumpToReplyTarget: (msgIndex: number, textSnippet?: string) => void;
    onSteer: (item: Q) => void;
    onEditQueued: (item: Q) => void;
    onRemoveQueued: (id: string) => void;
}

/** The cards on top of the composer: approvals, the message being edited, the reply target and queued prompts. */
export function ChatComposerTabs<Q extends ChatQueuedPrompt>({
    approvals,
    editing,
    replyingTo,
    pendingQueue,
    onCancelEdit,
    onCancelReply,
    onJumpToReplyTarget,
    onSteer,
    onEditQueued,
    onRemoveQueued,
}: ChatComposerTabsProps<Q>) {
    if (!replyingTo && !editing && pendingQueue.length === 0 && !approvals) {
        return null;
    }

    return (
        <div className="mx-5 -mb-[1px] z-20 relative flex flex-col [&>*+*]:rounded-t-none">
            {approvals}
            {editing && (
                <ComposerAttachment
                    actions={
                        <Button variant="bare" type="button" onClick={onCancelEdit} className={composerAttachmentIcon} title="Cancel edit">
                            <X className="w-3.5 h-3.5" />
                        </Button>
                    }
                >
                    <Pencil className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                    <span className="text-2xs uppercase font-bold text-[var(--accent-color)] tracking-wider shrink-0">Edit</span>
                    <span className="text-[var(--text-muted)] shrink-0 select-none">|</span>
                    <span className="truncate text-sm font-medium text-[var(--text-primary)]">{editing.text}</span>
                </ComposerAttachment>
            )}
            {replyingTo && (
                <ComposerAttachment
                    onClick={() => onJumpToReplyTarget(replyingTo.messageIndex, replyingTo.text)}
                    title="Click to view referenced text in chat"
                    actions={
                        <Button variant="bare" type="button" onClick={(e) => { e.stopPropagation(); onCancelReply(); }} className={composerAttachmentIcon} title="Cancel reply">
                            <X className="w-3.5 h-3.5" />
                        </Button>
                    }
                >
                    <CornerDownRight className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0 transition-transform group-hover/attachment:translate-x-0.5" />
                    <span className="text-2xs uppercase font-bold text-[var(--accent-color)] tracking-wider shrink-0">Reply</span>
                    <span className="text-[var(--text-muted)] shrink-0 select-none">|</span>
                    <span className="truncate text-sm font-medium text-[var(--text-primary)] group-hover/attachment:underline underline-offset-2">
                        {replyingTo.text}
                    </span>
                </ComposerAttachment>
            )}
            {pendingQueue.map((item) => (
                <ComposerAttachment
                    key={item.id}
                    actions={<>
                        <Button variant="bare" type="button" onClick={() => onSteer(item)} className={composerAttachmentAction} title="Steer">
                            <span>↳ Steer</span>
                        </Button>
                        <Button variant="bare" type="button" onClick={() => onEditQueued(item)} className={composerAttachmentIcon} title="Edit prompt">
                            <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="bare" type="button" onClick={() => onRemoveQueued(item.id)} className={composerAttachmentIcon} title="Cancel">
                            <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                    </>}
                >
                    <CornerDownRight className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                    <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {item.text || 'Attached prompt'}
                    </span>
                </ComposerAttachment>
            ))}
        </div>
    );
}
