import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from '../../../../packages/sdk/src/icons/animated/named';
import * as Icons from '../../../../packages/sdk/src/icons/animated/named';
import { useIconHover } from '../../../../packages/sdk/src/icons/animated/named';
import { Tooltip } from '../../../components/ui/tooltip';
import { TypingDots } from '../../../components/ui/TypingDots';
import { Button } from '../../../../packages/sdk/src/ui';


/** Empty-chat heading shown in private mode instead of the normal greeting. */
export const PrivateGreeting: React.FC = () => (
    <div className="flex flex-col items-center text-center gap-2 mb-6 @lg/chat:mb-8 px-4 select-none">
        <div className="w-11 h-11 rounded-full border border-dashed border-[var(--text-muted)] flex items-center justify-center text-[var(--text-primary)]">
            <Icons.Ghost className="w-5 h-5" size={20} />
        </div>
        <h2 className="text-xl @lg/chat:text-2xl font-semibold text-[var(--text-primary)]">Private chat</h2>
        <p className="max-w-md text-xs @lg/chat:text-sm text-[var(--text-muted)]">
            This chat is not saved to disk and does not appear in your chat list or history.
        </p>
    </div>
);

/** Header toggle button for starting a new chat in private (non-persisted) mode. */
export const PrivateModeToggleButton: React.FC<{
    isIncognito: boolean;
    onClick: () => void;
}> = ({ isIncognito, onClick }) => {
    const { ref: iconRef, triggerProps } = useIconHover();
    return (
        <Tooltip
            title={isIncognito ? 'Disable Private Mode' : 'Enable Private Mode'}
            position="bottom-end"
        >
            <Button variant="bare"
                type="button"
                aria-label={isIncognito ? 'Disable Private Mode' : 'Enable Private Mode'}
                onClick={onClick}
                onMouseEnter={triggerProps.onMouseEnter}
                onMouseLeave={triggerProps.onMouseLeave}
                className={`flex items-center justify-center w-8 h-8 rounded-full border transition-colors shadow-sm cursor-pointer ${
                    isIncognito
                        ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] border-[var(--text-primary)]'
                        : 'bg-[var(--bg-secondary)] text-[var(--text-muted)] border-[var(--border-color)] hover:text-[var(--text-primary)] hover:border-[var(--text-primary)]'
                }`}
            >
                <Icons.Ghost ref={iconRef} className="w-4 h-4" size={16} />
            </Button>
        </Tooltip>
    );
};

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
                className="group absolute right-6 -top-12 z-50 w-9 h-9 flex items-center justify-center bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-full shadow-[var(--popup-shadow)] border border-[var(--border-color)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                style={{ borderStyle: 'var(--border-style)' }}
            >
                {streamingHere && <span className="flex h-5 w-5 items-center justify-center group-hover:hidden"><TypingDots size="w-1 h-1" className="gap-0.5" /></span>}
                <ChevronDown size={18} className={streamingHere ? 'hidden group-hover:block' : undefined} />
                {unreadCount > 0 && (
                    <span
                        className="absolute -top-1 -right-1 bg-[var(--accent-color)] text-white text-px-10 font-bold min-w-[1.25rem] h-5 px-1 flex items-center justify-center rounded-full shadow-md pointer-events-none select-none"
                        style={{ color: 'var(--accent-contrast, #ffffff)' }}
                    >
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                )}
            </motion.button>
        )}
    </AnimatePresence>
);
