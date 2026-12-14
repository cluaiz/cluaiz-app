import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckSquare, Copy, Pencil, Phone, Pin, PinOff, Reply, Star, StarOff, Trash2 } from '../icon';
import { EmojiMeta } from '../emoji';
import { LottieEmoji } from '../emoji';
import { EmojiPicker } from '../emoji';
import { Plus } from '../icon/animated/plus';
import { AnimateIcon } from '../icon/animated/icon';
import type { ChatMenuItem } from './chatItems';

export interface MessageContextMenuProps {
    x: number;
    y: number;
    isOpen: boolean;
    isPinned: boolean;
    isStarred: boolean;
    isDeleted?: boolean;
    /** The chat's last message of yours: Edit puts it back in the input to change and send again */
    canEdit?: boolean;
    readOnly?: boolean;
    onClose: () => void;
    onAction: (action: string) => void;
    onReact: (emoji: string) => void;
    viewMode?: 'widget' | 'dashboard';
    /** The reactions row on top (six emoji and + for the picker). Default true. */
    showReactions?: boolean;
    /** Changes the action rows: gets the built-in rows (each runs onAction with its id) and returns the rows to draw. */
    customizeActions?: (defaults: ChatMenuItem[]) => ChatMenuItem[];
}

function cn(...classes: (string | boolean | undefined | null)[]) {
    return classes.filter(Boolean).join(' ');
}

export const MessageContextMenu: React.FC<MessageContextMenuProps> = ({
    x,
    y,
    isOpen,
    isPinned,
    isStarred,
    isDeleted = false,
    canEdit = false,
    readOnly = false,
    onClose,
    onAction,
    onReact,
    showReactions = true,
    customizeActions,
}) => {
    const menuRef = useRef<HTMLDivElement>(null);
    const [showPicker, setShowPicker] = useState(false);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                onClose();
            }
        };
        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const reactions = [
        { emoji: '👍', label: 'Like' },
        { emoji: '👎', label: 'Dislike' },
        { emoji: '❤️', label: 'Love' },
        { emoji: '😂', label: 'Haha' },
        { emoji: '😮', label: 'Wow' },
        { emoji: '🙏', label: 'Pray' },
    ];

    const builtIn: ChatMenuItem[] = [
        ...(canEdit ? [{ id: 'edit', label: 'Edit', icon: Pencil }] : []),
        { id: 'reply', label: 'Reply', icon: Reply },
        { id: 'copy', label: 'Copy', icon: Copy },
        { id: 'pin', label: isPinned ? 'Unpin Message' : 'Pin Message', icon: isPinned ? PinOff : Pin },
        { id: 'star', label: isStarred ? 'Unstar' : 'Star', icon: isStarred ? StarOff : Star },
        { id: 'select', label: 'Select', icon: CheckSquare },
        { id: 'delete', label: 'Delete', icon: Trash2, danger: true },
    ].filter(action => !readOnly || action.id === 'copy' || action.id === 'select')
        .filter(act => !isDeleted || ['delete', 'select'].includes(act.id))
        .map((act, index) => ({ ...act, divider: index > 0 && (act.id === 'pin' || act.id === 'delete') && !isDeleted, onSelect: () => onAction(act.id) }));
    const actions = customizeActions ? customizeActions(builtIn) : builtIn;

    // Adjust coordinates to fit view
    const menuWidth = 230;
    const menuHeight = 350;
    const adjustedX = typeof window !== 'undefined' ? Math.min(x, window.innerWidth - menuWidth - 10) : x;
    const adjustedY = typeof window !== 'undefined' ? Math.min(y, window.innerHeight - menuHeight - 10) : y;

    // React Portal to body
    if (typeof document === 'undefined') return null;

    return ReactDOM.createPortal(
        <AnimatePresence>
            <motion.div
                ref={menuRef}
                initial={{ opacity: 0, scale: 0.95, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -10 }}
                style={{
                    position: 'fixed',
                    top: adjustedY,
                    left: adjustedX,
                    zIndex: 100000,
                    borderStyle: 'var(--border-style)'
                }}
                className={cn(
                    "flex flex-col select-none",
                    showPicker ? "bg-transparent shadow-none border-none animate-fade" : "bg-[var(--bg-secondary)]/95 backdrop-blur-xl border border-[var(--border-color)] rounded-[var(--radius-lg)] shadow-[var(--shadow-overlay)] px-xs py-xs w-64"
                )}
                onClick={(e) => e.stopPropagation()}
            >
                {!showPicker ? (
                    <>
                        {/* reactions row */}
                        {showReactions && !readOnly && !isDeleted && (
                            <div className="flex items-center gap-sm px-2.5 py-sm bg-transparent rounded-t-xl">
                                <div className="flex items-center gap-0.5">
                                    {reactions.map((r) => {
                                        const codepoint = [...r.emoji].map(c => c.codePointAt(0)?.toString(16)).filter(Boolean).join('_');
                                        const meta = EmojiMeta[codepoint];
                                        return (
                                            <button
                                                key={r.emoji}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onReact(r.emoji);
                                                    onClose();
                                                }}
                                                className="flex items-center justify-center rounded-full transition-all hover:scale-125 p-xs w-7 h-7 shrink-0 cursor-pointer"
                                                title={r.label}
                                            >
                                                {meta?.path ? (
                                                    <LottieEmoji
                                                        path={meta.path}
                                                        loop={false}
                                                        autoplay={false}
                                                        playOnHover={true}
                                                        shouldPreload={true}
                                                        alt={r.emoji}
                                                        style={{ width: 20, height: 20 }}
                                                    />
                                                ) : (
                                                    <span className="text-base">{r.emoji}</span>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                                <div className="w-[1px] h-6 bg-[var(--border-color)] shrink-0" />
                                <AnimateIcon animateOnHover={true} asChild>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setShowPicker(true);
                                        }}
                                        className="flex items-center justify-center bg-transparent rounded-full transition-all text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] w-7 h-7 shrink-0 cursor-pointer"
                                    >
                                        <Plus size={14} />
                                    </button>
                                </AnimateIcon>
                            </div>
                        )}

                        <div className="h-[1px] bg-[var(--border-color)] mx-sm" />

                        {/* actions list */}
                        <div className="flex flex-col py-xs">
                            {actions.map(act => (
                                    <React.Fragment key={act.id}>
                                        {act.divider && <div className="h-[1px] bg-[var(--border-color)] mx-sm my-xs" />}
                                        <button
                                            disabled={act.disabled}
                                            onClick={() => {
                                                act.onSelect?.();
                                                onClose();
                                            }}
                                            className={cn(
                                                "w-full flex items-center gap-md px-md py-2.5 transition-all text-[var(--text-secondary)] hover:bg-[var(--state-hover)] hover:rounded-[var(--radius-md)] hover:text-[var(--text-primary)] group text-left text-px-13 font-medium cursor-pointer disabled:opacity-disabled disabled:cursor-not-allowed disabled:hover:bg-transparent",
                                                act.danger && 'text-[var(--status-error)]'
                                            )}
                                        >
                                            {act.icon && <act.icon
                                                size={16}
                                                className={cn("opacity-70 group-hover:opacity-100 transition-opacity", act.danger && 'text-[var(--status-error)]')}
                                            />}
                                            {act.label}
                                        </button>
                                    </React.Fragment>
                                ))}
                        </div>
                    </>
                ) : (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="shadow-[var(--shadow-overlay)] rounded-[var(--radius-lg)] overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <EmojiPicker
                            onSelect={(emoji) => {
                                onReact(emoji);
                                onClose();
                            }}
                        />
                    </motion.div>
                )}
            </motion.div>
        </AnimatePresence>,
        document.body
    );
};
