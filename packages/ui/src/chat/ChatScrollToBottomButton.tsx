import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from '../icon/lucide';
import { Spinner } from '../feedback';

/**
 * Floating scroll-to-bottom button with streaming indicator and unread badge.
 * Only one icon shows at a time: the dots while an answer streams, the arrow on hover/focus
 * or when nothing streams. The swap is driven by React state, not CSS group-hover, so the
 * two icons can never render side by side.
 */
export const ChatScrollToBottomButton: React.FC<{
    show: boolean;
    streamingHere: boolean;
    unreadCount: number;
    onClick: () => void;
}> = ({ show, streamingHere, unreadCount, onClick }) => {
    const [active, setActive] = useState(false);
    const showDots = streamingHere && !active;
    return (
        <AnimatePresence>
            {show && (
                <motion.button
                    type="button"
                    initial={{ opacity: 0, y: 10, scale: 0.8 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.8 }}
                    onClick={onClick}
                    onPointerEnter={() => setActive(true)}
                    onPointerLeave={() => setActive(false)}
                    onFocus={() => setActive(true)}
                    onBlur={() => setActive(false)}
                    title={streamingHere ? 'The answer is still being written below' : 'Go to the latest message'}
                    aria-label={streamingHere ? 'Answering, go to the latest message' : 'Go to the latest message'}
                    className="absolute right-6 -top-12 z-sticky w-9 h-9 grid place-items-center bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-full shadow-[var(--shadow-overlay)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                    style={{ borderStyle: 'var(--border-style)' }}
                >
                    {showDots
                        ? <Spinner variant="dots" size="xs" className="text-[var(--accent-color)]" aria-hidden="true" />
                        : <ChevronDown size={18} />}
                    {unreadCount > 0 && (
                        <span
                            className="absolute -top-1 -right-1 bg-[var(--accent-color)] text-[var(--accent-contrast)] text-2xs font-bold min-w-[1.25rem] h-5 px-xs flex items-center justify-center rounded-full pointer-events-none select-none"
                        >
                            {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                    )}
                </motion.button>
            )}
        </AnimatePresence>
    );
};
