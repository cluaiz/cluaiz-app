import React from 'react';
import { IconButton } from '../../ui/icon-button/IconButton';
import { Icon } from '../../icons/Icon';
import { ChevronDown } from '../../icons/lucide';
import { MessageBubble, type MessageRole, type MessageStatus } from './MessageBubble';

/** The data MessageList needs for one message. Extra fields are kept and passed to `renderMessage`. */
export interface ChatMessageItem {
    id: string;
    role: MessageRole;
    content: React.ReactNode;
    status?: MessageStatus;
    timestamp?: React.ReactNode | Date | number;
}

/**
 * The scrolling column of chat messages, drawn only from props. The caller owns the messages; the list
 * keeps only its scroll state. The look copies the App's chat viewport
 * (`src/features/chat/components/ChatWorkspace.tsx`, scroll rules from `src/features/chat/hooks/useChatScroll.ts`,
 * jump button from `ChatScrollToBottomButton` in `ChatPrivateBanner.tsx`) and lives in the `ui-msglist`
 * rules of the SDK theme CSS.
 *
 * With `autoScroll` on (default) the list sticks to the bottom while the reader is at the bottom, also while
 * the last message grows. When the reader scrolls up it stops following and a "Jump to latest" button shows;
 * the button scrolls down and sticks again. The scroll area is `role="log"` with `aria-live="polite"`.
 */
export interface MessageListProps<T extends ChatMessageItem = ChatMessageItem> {
    messages: T[];
    /** Draw one message. Default: the SDK `MessageBubble` with the message's role, content, status and timestamp. */
    renderMessage?: (message: T, index: number) => React.ReactNode;
    /** Shown when `messages` is empty, for example the SDK `EmptyState`. */
    emptyState?: React.ReactNode;
    /** Follow new content while the reader is at the bottom. Default: true. */
    autoScroll?: boolean;
    /** Accessible name of the log. Default: "Messages". */
    'aria-label'?: string;
    className?: string;
}

// Distance from the bottom, in CSS pixels, that still counts as "at the bottom". Same as useChatScroll.
const BOTTOM_SLACK = 30;

const defaultRender = (message: ChatMessageItem) => (
    <MessageBubble role={message.role} content={message.content} status={message.status} timestamp={message.timestamp} />
);

export function MessageList<T extends ChatMessageItem = ChatMessageItem>({
    messages,
    renderMessage,
    emptyState,
    autoScroll = true,
    'aria-label': ariaLabel = 'Messages',
    className = ''
}: MessageListProps<T>) {
    const viewportRef = React.useRef<HTMLDivElement>(null);
    const contentRef = React.useRef<HTMLDivElement>(null);
    // Kept in a ref so content growth (no scroll event) can read it without a re-render.
    const stickRef = React.useRef(true);
    const [showJump, setShowJump] = React.useState(false);

    const scrollToEnd = React.useCallback((smooth: boolean) => {
        const el = viewportRef.current;
        if (!el) return;
        const top = el.scrollHeight - el.clientHeight;
        if (smooth && typeof el.scrollTo === 'function') el.scrollTo({ top, behavior: 'smooth' });
        else el.scrollTop = top;
    }, []);

    const handleScroll = React.useCallback(() => {
        const el = viewportRef.current;
        if (!el) return;
        const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < BOTTOM_SLACK;
        stickRef.current = atBottom;
        setShowJump(!atBottom);
    }, []);

    // New or changed messages: follow them if the reader is at the bottom.
    React.useLayoutEffect(() => {
        if (autoScroll && stickRef.current) scrollToEnd(false);
    }, [messages, autoScroll, scrollToEnd]);

    // Content that grows without a new messages array (images loading, a streamed node re-rendering).
    React.useEffect(() => {
        const content = contentRef.current;
        if (!autoScroll || !content || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(() => {
            if (stickRef.current) scrollToEnd(false);
        });
        observer.observe(content);
        return () => observer.disconnect();
    }, [autoScroll, scrollToEnd]);

    const jumpToLatest = () => {
        stickRef.current = true;
        setShowJump(false);
        scrollToEnd(true);
    };

    const render = renderMessage ?? (defaultRender as (message: T, index: number) => React.ReactNode);
    const empty = messages.length === 0;

    return (
        <div className={`ui-msglist ${className}`}>
            <div
                ref={viewportRef}
                role="log"
                aria-live="polite"
                aria-label={ariaLabel}
                tabIndex={0}
                className="ui-msglist-viewport"
                onScroll={handleScroll}
            >
                <div ref={contentRef} className={`ui-msglist-column ${empty ? 'ui-msglist-column-empty' : ''}`}>
                    {empty
                        ? emptyState
                        : messages.map((message, index) => (
                            <div key={message.id} className="ui-msglist-item">{render(message, index)}</div>
                        ))}
                </div>
            </div>
            {showJump && (
                <IconButton aria-label="Jump to latest" title="Go to the latest message" className="ui-msglist-jump" onClick={jumpToLatest}>
                    <Icon icon={ChevronDown} size="lg" />
                </IconButton>
            )}
        </div>
    );
}
