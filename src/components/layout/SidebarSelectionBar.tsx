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
        <div className="flex items-center justify-between px-4 py-2.5">
            <span className="text-xs font-black text-[var(--text-primary)]">
                {selectedIds.size} Selected
            </span>
            <div className="flex items-center gap-3">
                <button
                    onClick={() => onSelectAll(new Set(items.map(chat => chat.id)))}
                    className="text-px-10 font-black text-[var(--text-muted)] hover:text-[var(--text-primary)] uppercase tracking-widest transition-colors cursor-pointer"
                >
                    SELECT ALL
                </button>
                <button
                    onClick={onExit}
                    className="p-1 rounded hover:bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            </div>
        </div>
        <div className="grid grid-cols-2 gap-2 px-3 pb-3">
            <button
                onClick={onArchiveSelected}
                className="flex items-center justify-center gap-2 py-2.5 bg-[var(--bg-tertiary)] hover:bg-[var(--bg-tertiary)]/80 text-[var(--text-primary)] text-px-11 font-black uppercase tracking-wider rounded-lg transition-colors cursor-pointer"
            >
                <Archive className="w-3.5 h-3.5" />
                ARCHIVE
            </button>
            <button
                onClick={onDeleteSelected}
                className="flex items-center justify-center gap-2 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-px-11 font-black uppercase tracking-wider rounded-lg transition-colors cursor-pointer"
            >
                <Trash2 className="w-3.5 h-3.5" />
                DELETE
            </button>
        </div>
    </div>
);
