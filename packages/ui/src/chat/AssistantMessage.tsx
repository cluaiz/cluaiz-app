import React from 'react';
import { MessageTelemetry, type MessageTelemetryProps } from './MessageTelemetry';
import { MessageBookmarkBadge } from './UserMessageBubble';

export interface AssistantMessageProps {
    /** The answer parts in order: thinking, tools, AssistantMessageText, WaitingIndicator, AssistantMessageFooter. */
    children: React.ReactNode;
    bookmarked?: boolean;
    /** Quote of the message this answer replies to. `from` is the sender label ("You", "Context"). */
    replyTo?: { from: string; text: string };
    /** Selection mode: the answer dims a little on hover. */
    selectable?: boolean;
    onContextMenu?: React.MouseEventHandler<HTMLDivElement>;
}

/** The App chat's answer: no box, full width, on the chat background. */
export function AssistantMessage({ children, replyTo, selectable, onContextMenu }: AssistantMessageProps) {
    return (
        <div
            onContextMenu={onContextMenu}
            className={`flex flex-col w-full max-w-full bg-transparent border-0 p-0 shadow-none text-[var(--text-primary)] relative group/bubble transition-opacity duration-normal select-text ${selectable ? 'cursor-pointer hover:opacity-90' : ''}`}
        >
            {replyTo?.text && (
                <div className="mb-sm px-md py-1.5 rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] text-sm text-[var(--text-muted)] text-left select-none max-w-xl">
                    <div className="font-semibold text-2xs text-[var(--accent-color)] uppercase tracking-wider mb-0.5">In reply to {replyTo.from}</div>
                    <div className="line-clamp-2 italic text-xs leading-snug">{replyTo.text}</div>
                </div>
            )}
            {children}
        </div>
    );
}

export interface AssistantMessageTextProps extends React.HTMLAttributes<HTMLDivElement> {
    /** The answer text, usually Markdown. */
    children: React.ReactNode;
}

/** The answer text block, at the chat font size set in Settings. Extra props (data-speech-root, onMouseUp) pass through. */
export function AssistantMessageText({ children, className = '', style, ...rest }: AssistantMessageTextProps) {
    return (
        <div
            {...rest}
            className={`w-full max-w-full overflow-hidden select-text text-[var(--text-primary)] font-[family-name:var(--font-family)] break-words [overflow-wrap:anywhere] min-w-0 transition-all duration-slow ${className}`}
            style={{ fontSize: 'var(--chat-bubble-font-size, 14px)', fontFamily: 'var(--font-family)', ...style }}
        >
            {children}
        </div>
    );
}

export interface AssistantMessageFooterProps {
    /** Speed line values; leave out while the answer is still streaming. */
    telemetry?: MessageTelemetryProps;
    /** Reactions, drawn next to the speed line. */
    reactions?: React.ReactNode;
    /** Buttons before the time (the App puts Read aloud here). */
    actions?: React.ReactNode;
    /** Subtle bookmark indicator shown beside time when bookmarked. */
    bookmarked?: boolean;
    /** Time, already formatted. */
    time?: React.ReactNode;
}

/** The line under an answer: MessageTelemetry and reactions on the left, actions and time on the right. */
export function AssistantMessageFooter({ telemetry, reactions, actions, bookmarked, time }: AssistantMessageFooterProps) {
    return (
        <div
            className="flex items-center justify-between gap-md mt-2.5 pt-1.5 font-[family-name:var(--font-family)] text-[var(--text-muted)] select-none w-full "
            style={{ fontSize: 'calc(var(--chat-bubble-font-size, 14px) * 0.78)', fontFamily: 'var(--font-family)' }}
        >
            <div className="flex items-center gap-sm flex-wrap min-w-0" style={{ fontSize: 'inherit' }}>
                {telemetry && <MessageTelemetry {...telemetry} />}
                {reactions && <div className="flex items-center gap-xs ml-1.5">{reactions}</div>}
            </div>
            <div className="flex items-center gap-sm ml-auto shrink-0" style={{ fontSize: 'inherit' }}>
                {actions}
                {bookmarked && <MessageBookmarkBadge />}
                {time !== undefined && <span>{time}</span>}
            </div>
        </div>
    );
}
