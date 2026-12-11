import React from 'react';
import { TypingDots } from '../../ui/display/TypingDots';
import { Icon } from '../../icons/Icon';
import { AlertCircle } from '../../icons/lucide';

export type MessageRole = 'user' | 'assistant' | 'system';
export type MessageStatus = 'streaming' | 'error' | 'done';

/**
 * One chat message drawn only from props. It reads no store and keeps no state. The look copies the App's
 * chat message (`src/features/chat/components/MessageBubble.tsx`) and lives in the `ui-bubble` rules of the
 * SDK theme CSS:
 * - user: a right-aligned card with the page-secondary colour, a border, a squared top-right corner with a
 *   small tail, and the time inside at the bottom right;
 * - assistant: full-width text with no card, and a footer line (time on the left, `actions` on the right);
 * - system: a short centred muted line.
 * `status="error"` adds the App's error mark (a red-tinted alert icon) to assistant and system messages and
 * an error-coloured border to a user card.
 *
 * `content` is drawn as given. A string keeps its line breaks; pass rendered markdown as a node if wanted.
 * While `status="streaming"` and `content` is empty, three typing dots and `streamingLabel` show instead.
 */
export interface MessageBubbleProps {
    role: MessageRole;
    content: React.ReactNode;
    /** Default: done. */
    status?: MessageStatus;
    /** Shown as given (a string or a node). A Date or a number (epoch ms) is shown as the local time HH:MM. */
    timestamp?: React.ReactNode | Date | number;
    /** Picture or logo beside the message: left of an assistant message, right of a user message. */
    avatar?: React.ReactNode;
    /** Buttons such as copy or retry, shown in the footer of an assistant message, or under a user message. */
    actions?: React.ReactNode;
    /** Text beside the typing dots while waiting for the first words. Default: "Waiting for response". */
    streamingLabel?: string;
    className?: string;
}

function isEmpty(content: React.ReactNode) {
    return content === null || content === undefined || content === false || content === '';
}

function formatTimestamp(value: MessageBubbleProps['timestamp']): React.ReactNode {
    if (value instanceof Date || typeof value === 'number') {
        const date = value instanceof Date ? value : new Date(value);
        if (Number.isNaN(date.getTime())) return null;
        return <time dateTime={date.toISOString()}>{date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>;
    }
    return value;
}

export function MessageBubble({
    role,
    content,
    status = 'done',
    timestamp,
    avatar,
    actions,
    streamingLabel = 'Waiting for response',
    className = ''
}: MessageBubbleProps) {
    const time = formatTimestamp(timestamp);
    const waiting = status === 'streaming' && isEmpty(content);
    // A plain string keeps its line breaks; a node (rendered markdown) keeps its own layout.
    const plain = typeof content === 'string' || typeof content === 'number';
    const body = waiting ? (
        <span className="ui-bubble-waiting">
            <TypingDots className="ui-bubble-dots" />
            <span role="status">{streamingLabel}</span>
        </span>
    ) : (
        <div dir="auto" className={`ui-bubble-content ${plain ? 'ui-bubble-plain' : ''}`}>{content}</div>
    );

    if (role === 'system') {
        return (
            <div data-role="system" data-status={status} className={`ui-bubble ${className}`}>
                <div className="ui-bubble-system">
                    {status === 'error' && <Icon icon={AlertCircle} size="sm" className="ui-bubble-error-icon" />}
                    {body}
                    {time != null && <span className="ui-bubble-time">{time}</span>}
                </div>
            </div>
        );
    }

    const avatarSlot = avatar != null && <div className="ui-bubble-avatar">{avatar}</div>;

    if (role === 'user') {
        return (
            <div data-role="user" data-status={status} className={`ui-bubble ${className}`}>
                <div className="ui-bubble-column">
                    <div className="ui-bubble-card">
                        <svg className="ui-bubble-tail" viewBox="0 0 7 10" fill="none" aria-hidden="true">
                            <path className="ui-bubble-tail-fill" d="M0 0.5H5.5C6.2 0.5 6.7 1.0 6.6 1.8C6.3 3.5 3.5 6.5 3.5 8.5L0 8.5Z" />
                            <path className="ui-bubble-tail-line" d="M0 0.5H5.5C6.2 0.5 6.7 1.0 6.6 1.8C6.3 3.5 3.5 6.5 3.5 8.5" />
                        </svg>
                        {body}
                        {time != null && <div className="ui-bubble-time ui-bubble-time-end">{time}</div>}
                    </div>
                    {actions != null && <div className="ui-bubble-actions">{actions}</div>}
                </div>
                {avatarSlot}
            </div>
        );
    }

    return (
        <div data-role="assistant" data-status={status} className={`ui-bubble ${className}`}>
            {avatarSlot}
            <div className="ui-bubble-answer">
                {status === 'error' ? (
                    <div className="ui-bubble-error">
                        <span className="ui-bubble-error-mark"><Icon icon={AlertCircle} /></span>
                        {body}
                    </div>
                ) : body}
                {(time != null || actions != null) && (
                    <div className="ui-bubble-footer">
                        <span className="ui-bubble-time">{time}</span>
                        {actions != null && <div className="ui-bubble-actions">{actions}</div>}
                    </div>
                )}
            </div>
        </div>
    );
}
