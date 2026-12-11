import React from 'react';
import { MessageList, type ChatMessageItem, type MessageListProps } from './MessageList';
import { Composer, type ComposerProps } from './Composer';

/**
 * A whole chat surface from props only: an optional header, the SDK `MessageList` and the SDK `Composer`.
 * The caller owns the messages, the input text and what sending does; ChatWindow keeps no state of its own.
 * The layout copies the App's chat column (`src/features/chat/components/ChatWorkspace.tsx`): the list
 * fills the height, the composer sits under it in the same centred column with a short fade above it.
 * The look lives in the `ui-chatwin` rules of the SDK theme CSS.
 */
export interface ChatWindowProps<T extends ChatMessageItem = ChatMessageItem>
    extends Pick<MessageListProps<T>, 'messages' | 'renderMessage' | 'emptyState' | 'autoScroll'>,
        Pick<ComposerProps, 'value' | 'onChange' | 'onSubmit' | 'onStop' | 'disabled' | 'busy' | 'placeholder' | 'leftActions' | 'rightActions' | 'maxRows'> {
    /** Top bar, such as a title and a model picker. */
    header?: React.ReactNode;
    /** Content under the composer, such as a short note. */
    footer?: React.ReactNode;
    /** Accessible name of the message log. Default: "Messages". */
    messagesLabel?: string;
    className?: string;
}

export function ChatWindow<T extends ChatMessageItem = ChatMessageItem>({
    header,
    footer,
    messages,
    renderMessage,
    emptyState,
    autoScroll,
    messagesLabel,
    className = '',
    ...composer
}: ChatWindowProps<T>) {
    return (
        <section className={`ui-chatwin ${className}`}>
            {header != null && <header className="ui-chatwin-header">{header}</header>}
            <MessageList
                messages={messages}
                renderMessage={renderMessage}
                emptyState={emptyState}
                autoScroll={autoScroll}
                aria-label={messagesLabel}
            />
            <div className="ui-chatwin-input">
                <Composer {...composer} />
                {footer != null && <div className="ui-chatwin-footer">{footer}</div>}
            </div>
        </section>
    );
}
