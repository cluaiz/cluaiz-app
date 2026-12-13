import React, { useRef, useState } from 'react';
import * as NotebookIcons from '../icons';
import {
    Notebook,
    COVER_THEMES,
    useNotebookStore
} from '../../../store/notebook/useNotebookStore';
import { ActionDropdown } from '@cluaiz/ui/select';
import { ConfirmationModal } from '@cluaiz/ui/overlay';
import { NotebookIcon } from './NotebookIcon';
import { Button } from '@cluaiz/ui/button';
const { BookOpen, FileText, MoreVertical, Trash2, Copy, ArrowUpRight, Calendar } = NotebookIcons;

const cn = (...classes: (string | undefined | null | false)[]) => classes.filter(Boolean).join(' ');

function formatDate(timestamp: number): string {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    if (isToday) {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

interface NotebookListRowProps {
    item: Notebook;
    onOpen: (item: Notebook) => void;
}

export const NotebookListRow: React.FC<NotebookListRowProps> = ({ item, onOpen }) => {
    const { getSubItemCounts, deleteItem, createItem } = useNotebookStore();

    const theme = COVER_THEMES[item.coverTheme] || COVER_THEMES.aurora;
    const isBook = item.itemType === 'book';

    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const menuTriggerRef = useRef<HTMLButtonElement>(null);

    const handleDelete = (e: React.MouseEvent) => {
        e.stopPropagation();
        setIsMenuOpen(false);
        setIsDeleteModalOpen(true);
    };

    const handleConfirmDelete = () => {
        deleteItem(item.id);
        setIsDeleteModalOpen(false);
    };

    return (
        <div
            onClick={() => onOpen(item)}
            className="group px-lg py-md rounded-xl border border-[var(--border-color)] bg-[var(--bg-secondary)]/50 hover:bg-[var(--bg-secondary)] transition-all hover:border-[var(--accent-color)]/40 hover:shadow-[var(--shadow-md)] cursor-pointer flex items-center justify-between gap-lg select-none"
        >
            {/* Left: Icon & Title */}
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-color)] shadow-[var(--shadow-sm)] flex items-center justify-center text-xl shrink-0 group-hover:scale-105 transition-transform">
                    <NotebookIcon icon={item.icon || (isBook ? '📘' : '📑')} />
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-sm">
                        <h4 className="text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-color)] transition-colors truncate">
                            {item.title}
                        </h4>
                        <span className={cn('text-px-9 font-bold uppercase tracking-wider px-sm py-0.2 rounded-full border shrink-0 border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]')}>
                            {isBook ? 'Notebook' : 'Page'}
                        </span>
                    </div>

                    <p className="text-xs text-[var(--text-muted)] truncate mt-0.5 max-w-lg">
                        {isBook ? 'Notebook folder' : item.description || 'Document specification'}
                    </p>
                </div>
            </div>


            {/* Right: Actions Menu */}
            <div className="flex items-center gap-xs shrink-0">
                <Button variant="bare"
                    ref={menuTriggerRef}
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        setIsMenuOpen(!isMenuOpen);
                    }}
                    className="p-1.5 rounded-lg hover:bg-[var(--state-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                    <MoreVertical className="w-4 h-4" />
                </Button>

                <ActionDropdown
                    isOpen={isMenuOpen}
                    onClose={() => setIsMenuOpen(false)}
                    triggerRef={menuTriggerRef}
                    align="right"
                    floating={true}
                    className="w-44 p-1.5"
                >
                    <Button variant="bare"
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            setIsMenuOpen(false);
                            onOpen(item);
                        }}
                        className="w-full text-left px-md py-1.5 rounded-lg text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--state-hover)] flex items-center gap-sm cursor-pointer"
                    >
                        <ArrowUpRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        <span>Open</span>
                    </Button>


                    <div className="h-[1px] bg-[var(--border-color)] my-xs" />

                    <Button variant="bare"
                        type="button"
                        onClick={handleDelete}
                        className="w-full text-left px-md py-1.5 rounded-lg text-sm font-medium text-[var(--status-error)] hover:bg-[var(--status-error)]/10 flex items-center gap-sm cursor-pointer"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                    </Button>
                </ActionDropdown>
            </div>

            {/* Delete Modal */}
            <ConfirmationModal
                open={isDeleteModalOpen}
                title={`Delete ${isBook ? 'Notebook' : 'Page'}`}
                message={`Are you sure you want to delete "${item.title}"? ${
                    isBook ? 'All nested sub-books, document pages, and attached sources will be removed.' : 'This page will be deleted.'
                }`}
                confirmText="Delete"
                cancelText="Cancel"
                isDestructive={true}
                onConfirm={handleConfirmDelete}
                onCancel={() => setIsDeleteModalOpen(false)}
            />
        </div>
    );
};
