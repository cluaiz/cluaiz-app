import { useState, useEffect, useRef, useCallback } from 'react';

/** The parts of a message whose growth keeps the list pinned to the bottom while an answer streams. */
export interface ChatScrollMessage { id?: string; /** The row it is drawn in, when its id changes, e.g. once it is saved. */ rowKey?: string; role?: string; /** Who wrote it, in a chat between people. */ from?: { kind: string }; text?: string; thinking?: string; postToolThinking?: string }

/** What a message is known by; without an id, its place. */
const keysOf = (messages: ChatScrollMessage[]) => messages.map((message, at) => message.rowKey ?? message.id ?? `#${at}`);

export interface UseChatScrollProps {
    messages: ChatScrollMessage[];
    isStreaming?: boolean;
    /** Changes when the list element mounts again (ChatWindow passes whether the list is shown), so the
     * wheel and size listeners attach to the new element. */
    listKey?: unknown;
}

/**
 * The chat's scroll logic, the same one the App used before it moved here: it follows a streaming answer
 * while the reader is at the bottom, goes down with a new message of the user (reading aloud can have moved the
 * list), never fights a manual wheel or touch scroll (800 ms guard), shows the
 * scroll-to-bottom button 300 px from the bottom, counts unread new messages while the reader is scrolled up,
 * and hides the header on a downward scroll. ChatWindow uses it for its built-in list.
 */
export const useChatScroll = ({ messages, isStreaming = false, listKey }: UseChatScrollProps) => {
    const viewportRef = useRef<HTMLDivElement>(null);
    const bottomRef = useRef<HTMLDivElement>(null);
    const prevMsgLengthRef = useRef(messages.length);
    const prevKeysRef = useRef(new Set(keysOf(messages)));

    const lastMsg = messages[messages.length - 1];
    const lastContentLength = (lastMsg?.text?.length || 0) + (lastMsg?.thinking?.length || 0) + (lastMsg?.postToolThinking?.length || 0);
    const prevContentLengthRef = useRef(0);

    const [unreadCount, setUnreadCount] = useState(0);
    /** Which messages came while the reader was further up. */
    const unreadKeysRef = useRef(new Set<string>());
    const [isAtBottom, setIsAtBottom] = useState(true);
    const [showScrollButton, setShowScrollButton] = useState(false);
    const [isHeaderVisible, setIsHeaderVisible] = useState(true);
    const scrollStateRef = useRef({ atBottom: true, showButton: false, showHeader: true });
    const lastScrollTopRef = useRef(0);
    const isProgrammaticScrollRef = useRef(false);
    const scrollTimeoutRef = useRef<any>(null);

    // User interaction guard: prevents auto-scroll from hijacking manual scrolling
    const userInteractingRef = useRef(false);
    const userInteractionTimerRef = useRef<any>(null);

    const scrollToBottom = useCallback((instant = false) => {
        if (!viewportRef.current) return;

        // Never fight the user's manual scroll
        if (userInteractingRef.current) return;

        const viewport = viewportRef.current;
        const targetScroll = viewport.scrollHeight - viewport.clientHeight;

        // Skip if already at bottom (within 2px tolerance)
        if (Math.abs(viewport.scrollTop - targetScroll) < 2) return;

        isProgrammaticScrollRef.current = true;
        if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);

        viewport.scrollTo({
            top: targetScroll,
            behavior: instant ? 'auto' : 'smooth'
        });

        // Release programmatic lock after animation
        scrollTimeoutRef.current = setTimeout(() => {
            isProgrammaticScrollRef.current = false;
        }, instant ? 50 : 400);
    }, []);

    const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
        const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
        const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
        const isCloseToBottom = distanceFromBottom < 30;
        const showButton = distanceFromBottom > 300;
        const scrollState = scrollStateRef.current;

        const delta = scrollTop - lastScrollTopRef.current;

        if (!isProgrammaticScrollRef.current) {
            // Require at least a 10px intentional scroll to change header visibility
            if (Math.abs(delta) > 10) {
                if (delta > 0 && scrollTop > 50 && scrollState.showHeader) {
                    scrollState.showHeader = false;
                    setIsHeaderVisible(false);
                } else if (delta < 0 && !scrollState.showHeader) {
                    scrollState.showHeader = true;
                    setIsHeaderVisible(true);
                }
                lastScrollTopRef.current = scrollTop;
            }
        } else {
            // Always keep lastScrollTop updated even during programmatic scrolls
            lastScrollTopRef.current = scrollTop;
        }

        if (scrollState.atBottom !== isCloseToBottom) {
            scrollState.atBottom = isCloseToBottom;
            setIsAtBottom(isCloseToBottom);
            if (isCloseToBottom) { unreadKeysRef.current.clear(); setUnreadCount(0); }
        }
        if (scrollState.showButton !== showButton) {
            scrollState.showButton = showButton;
            setShowScrollButton(showButton);
        }
    }, []);

    // Register wheel/touch listeners to detect user manual scroll interaction
    useEffect(() => {
        const viewport = viewportRef.current;
        if (!viewport) return;

        const markUserInteracting = () => {
            userInteractingRef.current = true;
            // Clear any pending programmatic scroll lock
            isProgrammaticScrollRef.current = false;

            if (userInteractionTimerRef.current) clearTimeout(userInteractionTimerRef.current);
            // Release user interaction lock after 800ms of no wheel/touch activity
            userInteractionTimerRef.current = setTimeout(() => {
                userInteractingRef.current = false;
            }, 800);
        };

        viewport.addEventListener('wheel', markUserInteracting, { passive: true });
        viewport.addEventListener('touchstart', markUserInteracting, { passive: true });
        viewport.addEventListener('touchmove', markUserInteracting, { passive: true });

        return () => {
            viewport.removeEventListener('wheel', markUserInteracting);
            viewport.removeEventListener('touchstart', markUserInteracting);
            viewport.removeEventListener('touchmove', markUserInteracting);
            if (userInteractionTimerRef.current) clearTimeout(userInteractionTimerRef.current);
        };
    }, [listKey]);

    // Initial Scroll
    useEffect(() => {
        const timer = setTimeout(() => {
            scrollToBottom(true);
        }, 100);
        return () => clearTimeout(timer);
    }, [scrollToBottom, listKey]);

    // Handle New Messages
    useEffect(() => {
        if (messages.length === 0) return;

        const isNewMessage = messages.length > prevMsgLengthRef.current;
        prevMsgLengthRef.current = messages.length;
        // Behind the last message that was here before: older messages that are loaded come before it, and the last one
        // may be gone, e.g. the card of an agent whose result is there now
        const keys = keysOf(messages);
        const firstAdded = keys.reduce((last, key, at) => prevKeysRef.current.has(key) ? at : last, -1) + 1, added = messages.slice(firstAdded);
        prevKeysRef.current = new Set(keys);

        if (!isNewMessage) return;

        if (!isAtBottom && added.some(message => message.role === 'user' && message.from?.kind !== 'ai')) {
            scrollStateRef.current.atBottom = true;
            setIsAtBottom(true);
            scrollToBottom(true);
            unreadKeysRef.current.clear();
            setUnreadCount(0);
        } else if (isAtBottom) {
            scrollToBottom();
            setTimeout(() => scrollToBottom(), 100);
            unreadKeysRef.current.clear();
            setUnreadCount(0);
        } else {
            // Older messages that were loaded are not new; one that has gone, such as an agent's card, is not waiting any more
            const here = new Set(keys);
            unreadKeysRef.current = new Set([...unreadKeysRef.current].filter(key => here.has(key)).concat(keys.slice(firstAdded)));
            setUnreadCount(unreadKeysRef.current.size);
        }
    }, [messages, isAtBottom, scrollToBottom]);

    // Handle Streaming Tokens & Content Expansion
    useEffect(() => {
        if (!isAtBottom) return;

        if (lastContentLength !== prevContentLengthRef.current) {
            prevContentLengthRef.current = lastContentLength;
            requestAnimationFrame(() => {
                scrollToBottom(true);
            });
        }
    }, [lastContentLength, isAtBottom, scrollToBottom]);

    // Observer for size changes of inner content (debounced)
    useEffect(() => {
        const viewport = viewportRef.current;
        if (!viewport) return;

        const target = viewport.firstElementChild || viewport;
        let rafId: number | null = null;

        const resizeObserver = new ResizeObserver(() => {
            if (!isAtBottom || userInteractingRef.current) return;

            // Debounce with rAF to avoid excessive scroll calls
            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(() => {
                scrollToBottom(true);
                rafId = null;
            });
        });

        resizeObserver.observe(target);
        return () => {
            resizeObserver.disconnect();
            if (rafId) cancelAnimationFrame(rafId);
        };
    }, [isAtBottom, scrollToBottom, listKey]);

    return {
        viewportRef,
        bottomRef,
        unreadCount,
        isAtBottom,
        showScrollButton,
        isHeaderVisible,
        handleScroll,
        scrollToBottom
    };
};
