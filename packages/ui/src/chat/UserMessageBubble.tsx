import React from 'react';
import { Bookmark } from '../icon/lucide';

/** Small bookmark badge on the top-left corner of a bookmarked message (user bubble and answer). */
export function MessageBookmarkBadge() {
    return (
        <div aria-label="Bookmarked" className="absolute -top-2 -left-2 bg-[var(--accent-color)]/20 text-[var(--accent-color)] p-0.5 rounded-full z-sticky backdrop-blur-sm">
            <Bookmark size={10} strokeWidth={2} className="fill-current" aria-hidden="true" />
        </div>
    );
}

export interface UserMessageBubbleProps {
    /** The message text, usually a CollapsibleUserMessage. */
    children: React.ReactNode;
    /** Time shown at the bottom right, already formatted. */
    time?: React.ReactNode;
    bookmarked?: boolean;
    /** Quote of the message this one replies to. `from` is the sender label ("You", "Assistant"). */
    replyTo?: { from: string; text: string };
    /** Selection mode: the bubble grows a little on hover. */
    selectable?: boolean;
    /** Reaction emojis drawn over the bottom edge. */
    reactions?: React.ReactNode;
    onContextMenu?: React.MouseEventHandler<HTMLDivElement>;
}

/** The App chat's user message: a --bg-secondary bubble with a top-right tail, reply quote, time and reactions. */
export function UserMessageBubble({ children, time, bookmarked, replyTo, selectable, reactions, onContextMenu }: UserMessageBubbleProps) {
    return (
        <div
            onContextMenu={onContextMenu}
            className={`flex flex-col w-fit max-w-full rounded-xl rounded-tr-none p-md relative transition-all duration-slow self-end select-text break-words [overflow-wrap:anywhere] min-w-0 ${selectable ? 'cursor-pointer hover:scale-[1.01]' : ''}`}
            style={{ backgroundColor: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
        >
            {/* Top-right tail, the bubble's fill only (no outline: borders are only on the composer box) */}
            <svg className="absolute pointer-events-none z-sticky" style={{ right: '-4px', top: '0' }} width="7" height="10" viewBox="0 0 7 10" fill="none">
                <path d="M0 0.5H5.5C6.2 0.5 6.7 1.0 6.6 1.8C6.3 3.5 3.5 6.5 3.5 8.5L0 8.5Z" fill="var(--bg-secondary)" />
            </svg>
            {bookmarked && <MessageBookmarkBadge />}

            {replyTo?.text && (
                <div className="mb-sm px-2.5 py-1.5 rounded-lg bg-[var(--bg-tertiary)] text-sm text-[var(--text-secondary)] text-left select-none">
                    <div className="font-semibold text-2xs opacity-75 uppercase tracking-wider mb-0.5">Replying to {replyTo.from}</div>
                    <div className="line-clamp-2 italic text-xs leading-snug">{replyTo.text}</div>
                </div>
            )}

            {children}

            {time !== undefined && (
                <div
                    className="flex items-center justify-end gap-xs mt-xs font-[family-name:var(--font-family)] select-none text-[var(--text-muted)] ml-auto"
                    style={{ fontSize: 'calc(var(--chat-bubble-font-size, 14px) * 0.78)', fontFamily: 'var(--font-family)' }}
                >
                    <span>{time}</span>
                </div>
            )}

            {reactions && <div className="absolute -bottom-3 right-2 flex items-center gap-xs z-sticky">{reactions}</div>}
        </div>
    );
}
