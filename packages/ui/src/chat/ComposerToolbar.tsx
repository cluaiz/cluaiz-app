import React from 'react';
import { Plus, Send, Square } from '../icon/animated/named';
import { Button } from '../button';

/** The row under the prompt field in the App chat's input: tools on the left, voice and send on the right. */
export function ComposerToolbar({ left, right }: { left?: React.ReactNode; right?: React.ReactNode }) {
    return (
        <div className="flex items-center justify-between pt-xs">
            <div className="flex items-center gap-xs @lg/chat:gap-1.5 min-w-0">{left}</div>
            <div className="flex items-center gap-1.5 flex-shrink-0">{right}</div>
        </div>
    );
}

export interface ComposerAttachButtonProps {
    open?: boolean;
    disabled?: boolean;
    title?: string;
    onClick?: () => void;
}

/** The round + button that opens the attach menu; it turns 45 degrees while the menu is open. */
export const ComposerAttachButton = React.forwardRef<HTMLButtonElement, ComposerAttachButtonProps>(
    ({ open = false, disabled, title = 'Add context, files, or skills', onClick }, ref) => (
        <Button variant="bare" ref={ref} disabled={disabled} type="button" onClick={onClick} title={title}
            className={`transition-colors p-1.5 rounded-full cursor-pointer disabled:opacity-100 ${open ? 'text-[var(--accent-color)] bg-[var(--bg-tertiary)]' : 'text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--accent-color)]'}`}
        >
            <Plus className={`w-5 h-5 transition-transform duration-slow ${open ? 'rotate-45' : 'rotate-0'}`} />
        </Button>
    ));
ComposerAttachButton.displayName = 'ComposerAttachButton';

export interface ComposerSendButtonProps {
    /** An answer is streaming: the button becomes Stop. */
    streaming?: boolean;
    /** There is text or an attachment to send. */
    canSend?: boolean;
    /** The Engine is offline: Send stays disabled. */
    disabled?: boolean;
    onSend?: () => void;
    onStop?: () => void;
}

/** The round accent Send button; Stop while an answer streams; muted until there is something to send. */
export function ComposerSendButton({ streaming = false, canSend = false, disabled = false, onSend, onStop }: ComposerSendButtonProps) {
    const ready = canSend && !disabled;
    return (
        <div className="w-7 h-7 flex items-center justify-center flex-shrink-0">
            {streaming ? (
                <Button variant="bare" type="button" onClick={onStop} title="Stop generating"
                    className="w-7 h-7 flex-shrink-0 rounded-full flex items-center justify-center bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 shadow-[var(--shadow-sm)] transition-transform active:scale-95 cursor-pointer"
                >
                    <Square className="w-2.5 h-2.5 fill-current" />
                </Button>
            ) : (
                <Button variant="bare" type="button" onClick={onSend} disabled={!ready}
                    title={canSend ? 'Send message' : 'Type a message to send'}
                    className={`w-7 h-7 flex-shrink-0 rounded-full flex items-center justify-center motion-safe:transition-transform motion-safe:duration-fast motion-safe:active:scale-95 ${ready
                        ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] cursor-pointer shadow-[var(--shadow-sm)]'
                        : 'bg-[var(--bg-secondary)] text-[var(--text-muted)] opacity-35 border border-[var(--border-color)]/30 cursor-not-allowed'}`}
                >
                    <Send className="w-3 h-3 -ml-0.5" />
                </Button>
            )}
        </div>
    );
}
