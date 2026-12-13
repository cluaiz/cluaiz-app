import React, { useState } from 'react';
import { motion, PanInfo, useMotionValue, animate } from 'framer-motion';
import { useScrollReveal } from '@cluaiz/ui/hooks';
import { Archive as ArchiveIcon, CheckCheck, Pin as PinIcon, Trash2 } from '../../../packages/sdk/src/icons/animated/named';
import { HoldButton } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { ChatRibbon } from '../ui/ChatRibbon';

export interface ChatItemCardData {
    id: string;
    name: string;
    avatar?: string;
    time?: string;
    message?: string;
    lastPreview?: string;
    tags?: string[];
    model?: string;
    modelProvider?: string;
    pinned?: boolean;
    archived?: boolean;
    status?: any;
}

/** A short tag from the model's own id (the part after a provider prefix); never guessed from known names. */
export function formatModelTag(raw?: string): string {
    if (!raw) return '';
    const trimmed = raw.trim();
    const base = trimmed.split(/[/\\:]/).pop() || trimmed;
    return base.replace(/\.(gguf|bin|onnx)$/i, '').replace(/[-_]instruct/i, '').replace(/[-_]chat/i, '').slice(0, 16);
}

export interface SwipeableChatCardProps {
    readOnly?: boolean;
    chat: ChatItemCardData;
    isSelected: boolean;
    selectMode: boolean;
    isStreaming: boolean;
    selectedIds: Set<string>;
    isEditing?: boolean;
    onSaveTitle?: (newTitle: string) => void;
    onCancelEdit?: () => void;
    onSelectChat: () => void;
    onToggleSelect: () => void;
    onContextMenu: (e: React.MouseEvent) => void;
    onDeleteChat: (chatId: string) => void;
    onToggleArchive: (chatId: string) => void;
    onTogglePin: (chatId: string) => void;
    /** Optional content before the title (a project row shows its icon here) */
    leading?: React.ReactNode;
    /** Optional content shown at the right on row hover (a project row shows "+ new chat" here) */
    trailing?: React.ReactNode;
    footer?: React.ReactNode;
}

export const SwipeableChatCard: React.FC<SwipeableChatCardProps> = ({
    readOnly = false,
    chat,
    isSelected,
    selectMode,
    isStreaming,
    selectedIds,
    isEditing = false,
    onSaveTitle,
    onCancelEdit,
    onSelectChat,
    onToggleSelect,
    onContextMenu,
    onDeleteChat,
    onToggleArchive,
    onTogglePin,
    leading,
    trailing,
    footer,
}) => {
    // Real-time Motion Value & Guaranteed Spring Snapping
    const x = useMotionValue(0);
    const scrollReveal = useScrollReveal();
    const [isOpened, setIsOpened] = useState<boolean>(false);
    const [editTitle, setEditTitle] = useState(chat.name || '');
    const editInputRef = React.useRef<HTMLInputElement>(null);

    React.useEffect(() => {
        if (isEditing) {
            setEditTitle(chat.name || '');
            setTimeout(() => {
                editInputRef.current?.focus();
                editInputRef.current?.select();
            }, 50);
        }
    }, [isEditing, chat.name]);

    const handleSaveTitle = () => {
        if (!readOnly && onSaveTitle) {
            onSaveTitle(editTitle.trim() || chat.name || 'New Chat');
        }
    };
    const [isDragging, setIsDragging] = useState<boolean>(false);

    const snapTo = (target: number) => {
        animate(x, target, {
            type: 'spring',
            stiffness: 450,
            damping: 32,
            mass: 0.8,
        });
        setIsOpened(target !== 0);
    };

    const handleDragEnd = (_: any, info: PanInfo) => {
        setIsDragging(false);
        const currentX = x.get();
        const { velocity } = info;

        let target = 0;
        // Swipe Left -> Archive + Delete Drawer
        if (currentX < -26 || velocity.x < -180) {
            target = -80;
        }
        // Swipe Right -> Pin Drawer
        else if (currentX > 20 || velocity.x > 180) {
            target = 42;
        }
        // Snap closed
        else {
            target = 0;
        }

        snapTo(target);
    };

    const handleCardClick = (e: React.MouseEvent) => {
        if (isDragging) return;

        // Tapping while swiped open snaps the card closed smoothly
        if (isOpened || Math.abs(x.get()) > 5) {
            snapTo(0);
            return;
        }

        if (selectMode) {
            e.stopPropagation();
            onToggleSelect();
        } else {
            onSelectChat();
        }
    };

    const subtitleText = chat.message || chat.lastPreview || 'No messages yet';
    const isDrawerVisible = isOpened || isDragging;

    return (
        <motion.div
            className="relative overflow-hidden rounded-[var(--radius-lg)] my-xs select-none bg-transparent"
            {...scrollReveal}
        >
            {!readOnly && <>
            {/* Left Drawer (Revealed on Right Swipe): Pin / Unpin (Icon Only, Compact 42px, Dim Theme Accent) */}
            <div
                className={`absolute inset-y-0 left-0 flex items-stretch z-base transition-opacity duration-fast ${
                    isDrawerVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}
            >
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onTogglePin(chat.id);
                        snapTo(0);
                    }}
                    className="h-full w-[42px] flex items-center justify-center bg-[color-mix(in_srgb,var(--accent-color)_20%,var(--bg-tertiary))] hover:bg-[color-mix(in_srgb,var(--accent-color)_30%,var(--bg-tertiary))] text-[var(--accent-color)] cursor-pointer transition-colors active:scale-95 border-0 rounded-none"
                    title={chat.pinned ? 'Unpin chat' : 'Pin chat'}
                    aria-label={chat.pinned ? 'Unpin chat' : 'Pin chat'}
                >
                    <PinIcon className={`w-4 h-4 ${chat.pinned ? 'fill-current rotate-45' : ''}`} />
                </button>
            </div>

            {/* Right Drawer (Revealed on Left Swipe): Archive + Hold to Delete (Icons Only, Compact 80px Total) */}
            <div
                className={`absolute inset-y-0 right-0 flex items-stretch z-base transition-opacity duration-fast ${
                    isDrawerVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                }`}
            >
                {/* Archive Button (Icon Only, 40px) */}
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        onToggleArchive(chat.id);
                        snapTo(0);
                    }}
                    className="h-full w-10 flex items-center justify-center bg-[var(--bg-tertiary)] hover:bg-[color-mix(in_srgb,var(--text-muted)_20%,var(--bg-tertiary))] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-0 cursor-pointer transition-colors active:scale-95 rounded-none"
                    title={chat.archived ? 'Restore chat' : 'Archive chat'}
                    aria-label={chat.archived ? 'Restore chat' : 'Archive chat'}
                >
                    <ArchiveIcon className="w-4 h-4" />
                </button>

                {/* Hold to Delete Button (Icon Only, 40px, NO TEXT, Liquid Wave Fill Animation Effect) */}
                <div onClick={(e) => e.stopPropagation()} className="h-full flex items-stretch w-10">
                    <HoldButton
                        tone="danger"
                        radius={0}
                        size="sm"
                        icon={<Trash2 className="w-4 h-4" />}
                        doneIcon={<Trash2 className="w-4 h-4" />}
                        doneLabel={<></>}
                        onHold={() => {
                            onDeleteChat(chat.id);
                            snapTo(0);
                        }}
                        className="h-full! w-full! px-0! border-0 rounded-none!"
                    >
                        <></>
                    </HoldButton>
                </div>
            </div>

            </>}
            {/* Front Card Surface: Pure Neutral Dark, Zero Muddy Yellow, Clean 2px Left Accent Border */}
            <motion.div
                drag={!readOnly && !selectMode ? 'x' : false}
                dragConstraints={{ left: -80, right: 42 }}
                dragElastic={0.12}
                style={{ x }}
                onDragStart={() => setIsDragging(true)}
                onDragEnd={handleDragEnd}
                onClick={handleCardClick}
                onContextMenu={(e) => {
                    if (!readOnly && !selectMode && !isOpened && Math.abs(x.get()) < 5) {
                        e.preventDefault();
                        onContextMenu(e);
                    }
                }}
                className={`group/row relative z-sticky flex items-center gap-2.5 px-md py-2.5 w-full rounded-none cursor-pointer select-none transition-colors duration-fast border-0 ${
                    isSelected
                        ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] shadow-xs'
                        : 'bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
            >
                {/* Ribbon Tag overlay sticker */}
                {chat.tags && chat.tags.length > 0 && (
                    <ChatRibbon tags={chat.tags} />
                )}

                {/* Checkbox in select mode */}
                {selectMode && (
                    <div
                        className={`w-4 h-4 rounded-[var(--radius-md)] flex items-center justify-center border transition-all shrink-0 ${
                            selectedIds.has(chat.id)
                                ? 'bg-[var(--accent-color)] border-[var(--accent-color)] shadow-[var(--shadow-sm)]'
                                : 'border-[var(--text-muted)]/35 bg-[var(--bg-secondary)]'
                        }`}
                    >
                        {selectedIds.has(chat.id) && (
                            <CheckCheck className="w-3 h-3 text-[var(--accent-contrast)]" />
                        )}
                    </div>
                )}

                {leading}

                {/* Center Content: Title & Subtitle Preview */}
                <div className={`flex flex-col flex-1 min-w-0 ${chat.archived ? 'opacity-60' : ''}`}>
                    <div className="flex items-center gap-1.5 min-w-0">
                        {isEditing ? (
                            <Input
                                variant="bare"
                                ref={editInputRef}
                                type="text"
                                value={editTitle}
                                onChange={e => setEditTitle(e.target.value)}
                                onKeyDown={e => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleSaveTitle();
                                    } else if (e.key === 'Escape') {
                                        e.preventDefault();
                                        onCancelEdit?.();
                                    }
                                }}
                                onBlur={handleSaveTitle}
                                onClick={e => e.stopPropagation()}
                                className="w-full text-sm font-semibold text-[var(--text-primary)] bg-[var(--bg-primary)] border border-[var(--accent-color)] rounded-sm px-1.5 py-0.5 outline-none focus:ring-1 focus:ring-[var(--accent-color)]"
                            />
                        ) : (
                            <span className="text-px-13 font-semibold text-[var(--text-primary)] truncate leading-snug">
                                {chat.name || 'New Chat'}
                            </span>
                        )}
                    </div>
                    {!isEditing && (
                        <span className="text-xs text-[var(--text-secondary)] truncate leading-snug font-normal mt-0.5">
                            {subtitleText}
                        </span>
                    )}
                    {!isEditing && !selectMode && footer}
                </div>

                {trailing && !selectMode && !isEditing && (
                    <div className="shrink-0 opacity-0 group-hover/row:opacity-100 focus-within:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                        {trailing}
                    </div>
                )}

                {/* Right Content: Pin/Status on TOP, Timestamp on BOTTOM */}
                <div className={`flex flex-col items-end justify-between shrink-0 self-stretch py-0.5 gap-1.5 ${chat.archived ? 'opacity-60' : ''}`}>
                    {/* Top Row: Pin indicator & Streaming animation */}
                    <div className="flex items-center gap-1.5 min-h-[14px]">
                        {chat.pinned && (
                            <PinIcon className="w-3.5 h-3.5 text-[var(--accent-color)] fill-[var(--accent-color)] rotate-45" />
                        )}
                        {isStreaming && (
                            <span className="inline-flex items-center gap-0.5" title="Generating...">
                                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)] animate-bounce" />
                                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)] animate-bounce [animation-delay:150ms]" />
                            </span>
                        )}
                    </div>

                    {/* Bottom Row: Timestamp (aligned with message preview) */}
                    <span className="text-2xs font-medium text-[var(--text-secondary)]/80 font-mono leading-none">
                        {chat.time || ''}
                    </span>
                </div>
            </motion.div>
        </motion.div>
    );
};

export default SwipeableChatCard;
