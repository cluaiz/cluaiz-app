import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from '../icon';
import { Spinner } from '../feedback';

/** Floating scroll-to-bottom button with streaming indicator and unread badge. */
export const ChatScrollToBottomButton: React.FC<{
    show: boolean;
    streamingHere: boolean;
    unreadCount: number;
    onClick: () => void;
}> = ({ show, streamingHere, unreadCount, onClick }) => (
    <AnimatePresence>
        {show && (
            <motion.button
                initial={{ opacity: 0, y: 10, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.8 }}
                onClick={onClick}
                title={streamingHere ? 'The answer is still being written below' : 'Go to the latest message'}
                className="group absolute right-6 -top-12 z-dropdown w-9 h-9 flex items-center justify-center bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-full shadow-[var(--shadow-overlay)] border border-[var(--border-color)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                style={{ borderStyle: 'var(--border-style)' }}
            >
                {streamingHere && <span className="flex h-5 w-5 items-center justify-center group-hover:hidden"><Spinner variant="dots" size="xs" className="text-[var(--accent-color)]" aria-label="Answering" /></span>}
                <ChevronDown size={18} className={streamingHere ? 'hidden group-hover:block' : undefined} />
                {unreadCount > 0 && (
                    <span
                        className="absolute -top-1 -right-1 bg-[var(--accent-color)] text-[var(--accent-contrast)] text-2xs font-bold min-w-[1.25rem] h-5 px-xs flex items-center justify-center rounded-full shadow-[var(--shadow-md)] pointer-events-none select-none"
                    >
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                )}
            </motion.button>
        )}
    </AnimatePresence>
);
