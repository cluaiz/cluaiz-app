import React from 'react';

/** Small star badge on the top-left corner of a starred message (user bubble and answer). */
export function MessageStarBadge() {
    return (
        <div className="absolute -top-2 -left-2 bg-[var(--status-warning)]/20 text-[var(--status-warning)] p-0.5 rounded-full z-sticky shadow-[var(--shadow-sm)] backdrop-blur-sm">
            <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>
        </div>
    );
}

export interface UserMessageBubbleProps {
    /** The message text, usually a CollapsibleUserMessage. */
    children: React.ReactNode;
    /** Time shown at the bottom right, already formatted. */
    time?: React.ReactNode;
    starred?: boolean;
    /** Quote of the message this one replies to. `from` is the sender label ("You", "Assistant"). */
    replyTo?: { from: string; text: string };
    /** Selection mode: the bubble grows a little on hover. */
    selectable?: boolean;
    /** Reaction emojis drawn over the bottom edge. */
    reactions?: React.ReactNode;
    onContextMenu?: React.MouseEventHandler<HTMLDivElement>;
}

/** The App chat's user message: a --bg-secondary bubble with a top-right tail, reply quote, time and reactions. */
export function UserMessageBubble({ children, time, starred, replyTo, selectable, reactions, onContextMenu }: UserMessageBubbleProps) {
    return (
        <div
            onContextMenu={onContextMenu}
            className={`flex flex-col w-fit max-w-full rounded-xl rounded-tr-none p-md shadow-xs border border-[var(--border-color)] relative transition-all duration-slow self-end select-text break-words [overflow-wrap:anywhere] min-w-0 group-[.chat-turn-focused]/turn:border-[var(--accent-color)] group-[.chat-turn-focused]/turn:shadow-[0_0_12px_color-mix(in_srgb,var(--accent-color)_35%,transparent)] ${selectable ? 'cursor-pointer hover:scale-[1.01]' : ''}`}
            style={{ backgroundColor: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
        >
            {/* Top-right tail, flush with the top border. Its outline is part of the bubble's border, so it
                takes the accent too when the message is highlighted. */}
            <svg className="absolute pointer-events-none z-sticky" style={{ right: '-4px', top: '-1px' }} width="7" height="10" viewBox="0 0 7 10" fill="none">
                <path d="M0 0.5H5.5C6.2 0.5 6.7 1.0 6.6 1.8C6.3 3.5 3.5 6.5 3.5 8.5L0 8.5Z" fill="var(--bg-secondary)" />
                <path
                    d="M0 0.5H5.5C6.2 0.5 6.7 1.0 6.6 1.8C6.3 3.5 3.5 6.5 3.5 8.5"
                    className="stroke-[var(--border-color)] transition-[stroke] duration-slow group-[.chat-turn-focused]/turn:stroke-[var(--accent-color)]"
                    strokeWidth="1"
                />
            </svg>
            {starred && <MessageStarBadge />}

            {replyTo?.text && (
                <div className="mb-sm px-2.5 py-1.5 rounded-lg bg-[var(--bg-tertiary)] border-l-2 border-[var(--border-color)] text-sm text-[var(--text-secondary)] text-left select-none">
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
