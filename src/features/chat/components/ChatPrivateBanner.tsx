import React from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { useIconHover } from '@cluaiz/ui/icon';
import { Tooltip } from '@cluaiz/ui/feedback';
import { Button } from '@cluaiz/ui/button';


/** Empty-chat heading shown in private mode instead of the normal greeting. */
export const PrivateGreeting: React.FC = () => (
    <div className="flex flex-col items-center text-center gap-sm mb-xl @lg/chat:mb-2xl px-lg select-none">
        <div className="w-11 h-11 rounded-full border border-dashed border-[var(--text-muted)] flex items-center justify-center text-[var(--text-primary)]">
            <Icons.Ghost className="w-5 h-5" size={20} />
        </div>
        <h2 className="text-2xl @lg/chat:text-3xl font-semibold text-[var(--text-primary)]">Private chat</h2>
        <p className="max-w-md text-sm @lg/chat:text-base text-[var(--text-muted)]">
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
                className={`flex items-center justify-center w-8 h-8 rounded-full border transition-colors shadow-[var(--shadow-sm)] cursor-pointer ${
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

/** Moved to @cluaiz/ui/chat so the SDK ChatWindow and the App draw the same button. */
export { ChatScrollToBottomButton } from '@cluaiz/ui/chat';
