import React from 'react';
import { TextArea } from '../../ui/textarea/TextArea';
import { IconButton } from '../../ui/icon-button/IconButton';
import { Icon } from '../../icons/Icon';
import { Send, Square } from '../../icons/lucide';

/**
 * The chat input box drawn only from props: the caller owns the text (`value`, `onChange`) and decides what
 * sending means (`onSubmit`). The look copies the App's chat input (`src/features/chat/components/ChatInput.tsx`
 * box, `ChatInputContent.tsx` bottom row and send/stop button) and lives in the `ui-composer` rules of the SDK
 * theme CSS.
 *
 * Enter sends, Shift+Enter adds a new line. While an input method (IME) is composing text, Enter only confirms
 * the composition and never sends. The text area grows with the text up to `maxRows`, then scrolls.
 * While `busy` the send button turns into a stop button that calls `onStop`.
 */
export interface ComposerProps {
    value: string;
    onChange: (value: string) => void;
    /** Called with the current text when the user sends (Enter or the send button). Empty text is never sent. */
    onSubmit: (value: string) => void;
    /** Called by the stop button while `busy`. */
    onStop?: () => void;
    /** Blocks typing and sending. */
    disabled?: boolean;
    /** An answer is being written: shows the stop button instead of send, and Enter does not send. */
    busy?: boolean;
    /** Default: "Ask AI...". */
    placeholder?: string;
    /** Buttons on the left of the bottom row, such as attach. */
    leftActions?: React.ReactNode;
    /** Buttons on the right of the bottom row, before the send button, such as a model picker. */
    rightActions?: React.ReactNode;
    /** Tallest height of the text area in rows; past it the text scrolls. Default: 7 (about the App's 160px). */
    maxRows?: number;
    /** Accessible name of the text area. Default: "Message". */
    'aria-label'?: string;
    autoFocus?: boolean;
    className?: string;
}

export const Composer = React.forwardRef<HTMLTextAreaElement, ComposerProps>(({
    value,
    onChange,
    onSubmit,
    onStop,
    disabled = false,
    busy = false,
    placeholder = 'Ask AI...',
    leftActions,
    rightActions,
    maxRows = 7,
    'aria-label': ariaLabel = 'Message',
    autoFocus,
    className = ''
}, ref) => {
    // Set between compositionstart and compositionend, for browsers whose keydown misses isComposing.
    const composingRef = React.useRef(false);
    const canSend = !disabled && !busy && value.trim() !== '';

    const submit = () => {
        if (canSend) onSubmit(value);
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key !== 'Enter' || event.shiftKey) return;
        // keyCode 229 is the Enter that confirms an IME composition (Safari reports it after compositionend).
        if (event.nativeEvent.isComposing || composingRef.current || event.keyCode === 229) return;
        event.preventDefault();
        submit();
    };

    return (
        <form
            className={`ui-composer ${className}`}
            data-disabled={disabled || undefined}
            onSubmit={(event) => {
                event.preventDefault();
                submit();
            }}
        >
            <TextArea
                ref={ref}
                autoResize
                minRows={1}
                maxRows={maxRows}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={handleKeyDown}
                onCompositionStart={() => { composingRef.current = true; }}
                onCompositionEnd={() => { composingRef.current = false; }}
                placeholder={placeholder}
                aria-label={ariaLabel}
                disabled={disabled}
                autoFocus={autoFocus}
                wrapperClassName="ui-composer-field"
            />
            <div className="ui-composer-row">
                <div className="ui-composer-actions">{leftActions}</div>
                <div className="ui-composer-actions">
                    {rightActions}
                    {busy ? (
                        <IconButton
                            aria-label="Stop generating"
                            title="Stop generating"
                            className="ui-composer-send ui-composer-stop"
                            onClick={onStop}
                            disabled={!onStop}
                        >
                            <Icon icon={Square} size="xs" />
                        </IconButton>
                    ) : (
                        <IconButton
                            type="submit"
                            aria-label="Send message"
                            title={canSend ? 'Send message' : 'Type a message to send'}
                            className="ui-composer-send"
                            disabled={!canSend}
                        >
                            <Icon icon={Send} size="xs" />
                        </IconButton>
                    )}
                </div>
            </div>
        </form>
    );
});

Composer.displayName = 'Composer';
