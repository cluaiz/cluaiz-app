import React from 'react';
import { Archive, Trash2, X } from '../../../packages/sdk/src/icons/animated/named';
import type { SidebarChatItem } from './sidebarChatGrouping';

interface SidebarSelectionBarProps {
    items: SidebarChatItem[];
    selectedIds: Set<string>;
    onSelectAll: (ids: Set<string>) => void;
    onExit: () => void;
    onArchiveSelected: () => void;
    onDeleteSelected: () => void;
}

/** Bottom bulk-action bar shown when multi-select mode is active in the chat sidebar. */
export const SidebarSelectionBar: React.FC<SidebarSelectionBarProps> = ({
    items,
    selectedIds,
    onSelectAll,
    onExit,
    onArchiveSelected,
    onDeleteSelected,
}) => (
    <div className="flex-shrink-0 bg-[var(--bg-primary)] border-t border-[var(--border-color)] shadow-[0_-4px_24px_rgba(0,0,0,0.3)]">
        <div className="flex items-center justify-between px-lg py-2.5">
            <span className="text-sm font-black text-[var(--text-primary)]">
                {selectedIds.size} Selected
            </span>
            <div className="flex items-center gap-md">
                <button
                    onClick={() => onSelectAll(new Set(items.map(chat => chat.id)))}
                    className="text-2xs font-black text-[var(--text-muted)] hover:text-[var(--text-primary)] uppercase tracking-widest transition-colors cursor-pointer"
                >
                    SELECT ALL
                </button>
                <button
                    onClick={onExit}
                    className="p-xs rounded-sm hover:bg-[var(--state-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            </div>
        </div>
        <div className="grid grid-cols-2 gap-sm px-md pb-md">
            <button
                onClick={onArchiveSelected}
                className="flex items-center justify-center gap-sm py-2.5 bg-[var(--bg-tertiary)] hover:bg-[var(--bg-tertiary)]/80 text-[var(--text-primary)] text-xs font-black uppercase tracking-wider rounded-[var(--radius-md)] transition-colors cursor-pointer"
            >
                <Archive className="w-3.5 h-3.5" />
                ARCHIVE
            </button>
            <button
                onClick={onDeleteSelected}
                className="flex items-center justify-center gap-sm py-2.5 bg-[var(--status-error)]/10 hover:bg-[var(--status-error)]/20 text-[var(--status-error)] border border-[var(--status-error)]/20 text-xs font-black uppercase tracking-wider rounded-[var(--radius-md)] transition-colors cursor-pointer"
            >
                <Trash2 className="w-3.5 h-3.5" />
                DELETE
            </button>
        </div>
    </div>
);
