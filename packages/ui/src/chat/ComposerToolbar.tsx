import React from 'react';
import { AudioLines, Plus, Send, Square } from '../icon/lucide';
import { Button } from '../button';
import { callClickCounts, composerSlot } from './composerSlot';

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
            className={`ui-chat-icon transition-colors cursor-pointer disabled:opacity-100 ${open ? 'text-[var(--accent-color)] bg-[var(--bg-tertiary)]' : 'text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--accent-color)]'}`}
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
    /** Starts a voice call: with it the button is Call while there is nothing to send. */
    onCall?: () => void;
    /** A call cannot start now (the Engine is offline, or one is starting). */
    callDisabled?: boolean;
}

const roundButton = 'ui-chat-icon flex-shrink-0 bg-[var(--accent-color)] text-[var(--accent-contrast)]';

/** The round accent button: Send, Stop while an answer streams, Call (`composerSlot`) while there is nothing to send. */
export function ComposerSendButton({ streaming = false, canSend = false, disabled = false, onSend, onStop, onCall, callDisabled = false }: ComposerSendButtonProps) {
    const slot = composerSlot({ streaming, canSend, canCall: Boolean(onCall) });
    const ready = slot === 'call' ? !callDisabled : canSend && !disabled;
    // When the button last turned into Call, so the second half of a double click on Stop or Send starts no call
    const seen = React.useRef<{ slot: string; becameCallAt: number | null }>({ slot, becameCallAt: null });
    React.useLayoutEffect(() => {
        if (seen.current.slot === slot) return;
        seen.current = { slot, becameCallAt: performance.now() };
    }, [slot]);
    const state = ready ? 'cursor-pointer hover:opacity-90' : 'opacity-disabled cursor-not-allowed';
    return (
        <div className="flex items-center justify-center flex-shrink-0">
            {slot === 'stop' ? (
                <Button variant="bare" type="button" onClick={onStop} title="Stop generating"
                    className={`${roundButton} hover:opacity-90 cursor-pointer`}
                >
                    <Square className="w-3 h-3 fill-current" />
                </Button>
            ) : slot === 'call' ? (
                <Button variant="bare" type="button" data-composer-call disabled={!ready} title="Start a voice call" aria-label="Start a voice call"
                    onClick={() => { if (callClickCounts(performance.now(), seen.current.becameCallAt)) onCall?.(); }}
                    className={`${roundButton} ${state}`}
                >
                    <AudioLines className="w-4 h-4" />
                </Button>
            ) : (
                <Button variant="bare" type="button" onClick={onSend} disabled={!ready}
                    title={canSend ? 'Send message' : 'Type a message to send'}
                    className={`${roundButton} ${state}`}
                >
                    <Send className="w-4 h-4 -ml-0.5" />
                </Button>
            )}
        </div>
    );
}
