import React from 'react';
import { ChevronDown, Ghost } from '../icon/lucide';
import { Tooltip } from '../feedback';
import { Button } from '../button';
import { Dropdown } from '../select';

export type PrivateChatMode = 'personalized' | 'unpersonalized';

const PRIVATE_MODE_OPTIONS: { value: PrivateChatMode; label: string; description: string }[] = [
    {
        value: 'personalized',
        label: 'Personalized',
        description: 'Uses saved memory, notes, custom instructions, and plugins',
    },
    {
        value: 'unpersonalized',
        label: 'Unpersonalized',
        description: 'Ignores saved memory, past chats, notes, and custom instructions; plugins still work',
    },
];

/** Empty-chat heading shown in private mode instead of the normal greeting. */
export const PrivateGreeting: React.FC<{ mode?: PrivateChatMode }> = ({ mode = 'personalized' }) => (
    <div className="flex flex-col items-center text-center gap-sm mb-xl @lg/chat:mb-2xl px-lg select-none">
        <div className="w-11 h-11 rounded-[var(--radius-full)] flex items-center justify-center text-[var(--text-primary)]">
            <Ghost className="w-5 h-5" size={20} />
        </div>
        <h2 className="text-2xl @lg/chat:text-3xl font-semibold text-[var(--text-primary)]">Private chat</h2>
        <p className="max-w-md text-sm @lg/chat:text-base text-[var(--text-muted)]">
            {mode === 'unpersonalized'
                ? 'This chat is not saved to disk and ignores memory, past chats, notes, and custom instructions. Plugins still work.'
                : 'This chat is not saved to disk and does not appear in your history. Memory, notes, instructions, and plugins can still be used.'}
        </p>
    </div>
);

/** Header dropdown shown while Private Mode is on to switch between Personalized and Unpersonalized. */
export const PrivateModeSelector: React.FC<{
    mode: PrivateChatMode;
    onChange: (mode: PrivateChatMode) => void;
}> = ({ mode, onChange }) => {
    const label = mode === 'unpersonalized' ? 'Unpersonalized' : 'Personalized';
    return (
        <Dropdown
            align="end"
            select="single"
            value={mode}
            onChange={value => onChange(value === 'unpersonalized' ? 'unpersonalized' : 'personalized')}
            options={PRIVATE_MODE_OPTIONS}
            panelClassName="min-w-[260px]"
            trigger={
                <Button
                    variant="bare"
                    type="button"
                    aria-label={`Private chat mode: ${label}`}
                    className="inline-flex items-center gap-xs px-sm h-8 rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                >
                    <span>{label}</span>
                    <ChevronDown size={14} className="opacity-70" />
                </Button>
            }
        />
    );
};

/** Header toggle button for starting a new chat in private (non-persisted) mode. */
export const PrivateModeToggleButton: React.FC<{
    isIncognito: boolean;
    onClick: () => void;
}> = ({ isIncognito, onClick }) => (
    <Tooltip
        title={isIncognito ? 'Disable Private Mode' : 'Enable Private Mode'}
        position="bottom-end"
    >
        <Button variant="bare"
            type="button"
            aria-label={isIncognito ? 'Disable Private Mode' : 'Enable Private Mode'}
            onClick={onClick}
            className={`ui-chat-icon transition-colors cursor-pointer ${
 isIncognito
 ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] '
 : 'bg-[var(--bg-secondary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] '
 }`}
        >
            <Ghost className="w-4 h-4" size={16} />
        </Button>
    </Tooltip>
);
