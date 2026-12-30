import { FileLabel } from '../display/FileLabel';
import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Icons as AnimatedIcons } from '../icon/animated';
import { FileIcon } from 'react-material-icon-theme';
import { getFileExtension, extractBaseName } from '../utils/filePath';
import { motionDuration, motionEase } from '../motion';
import { Bookmark as BookmarkMark } from '../icon/lucide';
const { Bookmark, FileText } = AnimatedIcons;

export function stripMarkdown(text: string): string {
    if (!text) return '';
    return text
        // 1. Remove code blocks (fenced ```...``` and inline `...`)
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]+)`/g, '$1')
        // 2. Remove horizontal rules / dividers (***, ---, ___, * * *, - - -)
        .replace(/^\s*([*_-])\s*(?:\1\s*){2,}\s*$/gm, ' ')
        // 3. Remove bold + italic (***text*** or ___text___)
        .replace(/\*\*\*([^*]+)\*\*\*/g, '$1')
        .replace(/___([^_]+)___/g, '$1')
        // 4. Remove bold (**text** or __text__)
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/__([^_]+)__/g, '$1')
        // 5. Remove italic (*text* or _text_)
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/_([^_]+)_/g, '$1')
        // 6. Remove headers (#, ##, ###, etc.)
        .replace(/^#{1,6}\s+/gm, '')
        // 7. Remove blockquotes (> text)
        .replace(/^\s*>\s*/gm, '')
        // 8. Remove images & links (![alt](url) -> '', [text](url) -> text)
        .replace(/!\[([^\]]*)\]\([^)]+\)/g, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        // 9. Remove bullet points and numbered list markers
        .replace(/^\s*[-*+]\s+/gm, '')
        .replace(/^\s*\d+\.\s+/gm, '')
        // 10. Remove HTML tags
        .replace(/<[^>]+>/g, '')
        // 11. Remove any remaining stray asterisks or tildes
        .replace(/\*{2,}/g, '')
        .replace(/~{2,}/g, '')
        // 12. Normalize multiple whitespace and newlines to a single space
        .replace(/\s+/g, ' ')
        .trim();
}


export interface RichHoverCardProps {
    children: React.ReactNode;
    title?: string;
    filePath?: string;
    lineRange?: string;
    stepBadge?: string;
    previewText?: string;
    userPrompt?: string;
    aiSnippet?: string;
    isBookmarked?: boolean;
    onToggleBookmark?: () => void;
    onOpenInEditor?: () => void;
    position?: 'top' | 'bottom' | 'right' | 'left';
    className?: string;
    onClick?: () => void;
    usePortal?: boolean;
    /**
     * Returns preview text for `filePath` when the card opens (first 240 chars are shown).
     * Without it the card shows the path. The App wrapper reads the open project's files.
     */
    loadPreview?: (filePath: string, displayName: string) => string | null | undefined;
}

/** Hover card with a file, document or chat-turn preview. Pure: preview text comes from props. */
export const RichHoverCard: React.FC<RichHoverCardProps> = ({
    children,
    title,
    filePath,
    lineRange,
    stepBadge,
    previewText,
    userPrompt,
    aiSnippet,
    isBookmarked,
    onToggleBookmark,
    onOpenInEditor,
    position = 'right',
    className = '',
    onClick,
    usePortal = false,
    loadPreview,
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [content, setContent] = useState<string | null>(previewText || null);
    const triggerRef = useRef<HTMLSpanElement>(null);
    const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
    const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const displayName = title || (filePath ? extractBaseName(filePath) : 'Document');
    const ext = filePath ? getFileExtension(displayName) : 'md';

    const cleanUser = userPrompt ? stripMarkdown(userPrompt) : '';
    const cleanAi = aiSnippet ? stripMarkdown(aiSnippet) : '';

    useEffect(() => {
        if (!isOpen) return;

        if (previewText) {
            setContent(previewText);
            setIsLoading(false);
            return;
        }

        if (filePath) {
            setIsLoading(true);
            const timer = setTimeout(() => {
                try {
                    const text = loadPreview?.(filePath, displayName);
                    setContent(text ? text.slice(0, 240) : null);
                } catch {
                    setContent(null);
                } finally {
                    setIsLoading(false);
                }
            }, 180);

            return () => clearTimeout(timer);
        }
    }, [isOpen, filePath, displayName, previewText, loadPreview]);

    const handleMouseEnter = () => {
        if (closeTimeoutRef.current) {
            clearTimeout(closeTimeoutRef.current);
            closeTimeoutRef.current = null;
        }
        if (usePortal && triggerRef.current) {
            // The portaled card is fixed to the trigger's side; above or below, its centre stays 148px from the window edges
            const rect = triggerRef.current.getBoundingClientRect();
            const inset = Math.min(148, window.innerWidth / 2);
            const centre = Math.max(inset, Math.min(window.innerWidth - inset, rect.left + rect.width / 2));
            setCoords(position === 'top' ? { top: rect.top - 8, left: centre }
                : position === 'bottom' ? { top: rect.bottom + 8, left: centre }
                : position === 'left' ? { top: rect.top + rect.height / 2, left: rect.left - 12 }
                : { top: rect.top + rect.height / 2, left: rect.right + 12 });
        }
        // Instant hover activation - zero delay
        setIsOpen(true);
    };

    const handleMouseLeave = () => {
        closeTimeoutRef.current = setTimeout(() => {
            setIsOpen(false);
        }, 80);
    };

    const handleClick = (e: React.MouseEvent) => {
        if (onClick) {
            e.stopPropagation();
            onClick();
            setIsOpen(false);
        }
    };

    const getPositionClasses = () => {
        switch (position) {
            case 'right':
                return 'left-full ml-md top-1/2 -translate-y-1/2 origin-left';
            case 'left':
                return 'right-full mr-md top-1/2 -translate-y-1/2 origin-right';
            case 'bottom':
                return 'top-full mt-sm left-1/2 -translate-x-1/2 origin-top';
            case 'top':
            default:
                return 'bottom-full mb-sm left-1/2 -translate-x-1/2 origin-bottom';
        }
    };

    // Portaled: the card's own corner sits on coords, so it is shifted by its size to the trigger's side
    const shift = position === 'top' ? { x: '-50%', y: '-100%' } : position === 'bottom' ? { x: '-50%', y: 0 }
        : position === 'left' ? { x: '-100%', y: '-50%' } : { x: 0, y: '-50%' };
    const cardContent = (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0, scale: 0.95, x: usePortal && position !== 'right' ? shift.x : position === 'right' ? -6 : 0, y: usePortal ? shift.y : (position === 'top' ? 6 : 0) }}
                    animate={{ opacity: 1, scale: 1, x: usePortal ? shift.x : 0, y: usePortal ? shift.y : 0 }}
                    exit={{ opacity: 0, scale: 0.95, x: usePortal && position !== 'right' ? shift.x : position === 'right' ? -4 : 0, y: usePortal ? shift.y : 0 }}
                    transition={{ duration: motionDuration.normal, ease: motionEase.standard }}
                    className={`z-[99999] pointer-events-auto w-[260px] sm:w-[280px] max-w-[calc(100vw-16px)] p-md rounded-[var(--radius-xl)] bg-[var(--bg-secondary)] border border-[var(--border-color)] shadow-[0_12px_36px_rgba(0,0,0,0.25)] backdrop-blur-2xl text-left select-none ${usePortal ? 'fixed' : `absolute ${getPositionClasses()}`}`}
                    style={usePortal && coords ? {
                        top: coords.top,
                        left: coords.left,
                    } : undefined}
                    onMouseEnter={() => {
                        if (closeTimeoutRef.current) {
                            clearTimeout(closeTimeoutRef.current);
                            closeTimeoutRef.current = null;
                        }
                    }}
                    onMouseLeave={handleMouseLeave}
                >
                    {/* Pointed notch on the left attached to the tick (vertically centered) */}
                    {position === 'right' && (
                        <div className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-3 h-3 bg-[var(--bg-secondary)] border-l border-b border-[var(--border-color)] rotate-45 pointer-events-none" />
                    )}
                    {position === 'left' && (
                        <div className="absolute -right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 bg-[var(--bg-secondary)] border-r border-t border-[var(--border-color)] rotate-45 pointer-events-none" />
                    )}

                    {cleanUser || cleanAi ? (
                            /* Clean Turn Preview: 1-line User SMS (...) + 2-line AI SMS (...) + Bookmark Action */
                            <div className="text-left">
                                <div className="flex items-center justify-between gap-sm">
                                    <div className="flex-1 min-w-0">
                                        {cleanUser && (
                                            <p className="text-sm font-medium text-[var(--text-primary)] truncate leading-snug">
                                                {cleanUser}
                                            </p>
                                        )}
                                    </div>
                                    {onToggleBookmark && (
                                        <button
                                            type="button"
                                            aria-pressed={Boolean(isBookmarked)}
                                            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark'}
                                            title={isBookmarked ? 'Remove bookmark' : 'Bookmark'}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onToggleBookmark();
                                            }}
                                            data-no-press
                                            className="group/bookmark -mr-xs flex h-6 w-6 shrink-0 items-center justify-center bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] aria-pressed:text-[var(--text-primary)] transition-colors cursor-pointer"
                                        >
                                            {/* Outline at rest, solid on hover; a saved turn stays solid. No background in any state. */}
                                            <BookmarkMark size={14} strokeWidth={2} className={`transition-[fill] duration-fast ${isBookmarked ? 'fill-current' : 'fill-transparent group-hover/bookmark:fill-current'}`} />
                                        </button>
                                    )}
                                </div>
                                {cleanAi && (
                                    <p className={`text-px-11.5 leading-relaxed text-[var(--text-primary)] line-clamp-2 ${cleanUser ? 'mt-sm pt-sm border-t border-[var(--border-color)]' : ''}`}>
                                        {cleanAi}
                                    </p>
                                )}
                            </div>
                        ) : (
                            /* Standard File / Document preview */
                            <>
                                <div className="flex items-center justify-between gap-sm mb-sm pb-1.5 border-b border-[var(--border-color)]">
                                    <div className="flex items-center gap-1.5 min-w-0 pr-xs">
                                        {filePath ? (
                                            <span className="w-3.5 h-3.5 shrink-0 flex items-center justify-center">
                                                <FileIcon fileName={displayName} fileExtension={ext} size={13} />
                                            </span>
                                        ) : (
                                            <FileText size={13} className="text-[var(--text-secondary)] shrink-0" />
                                        )}
                                        <span className="text-px-11.5 font-mono font-bold text-[var(--text-primary)] truncate">
                                            {filePath ? <FileLabel name={displayName} /> : displayName}
                                        </span>
                                        {lineRange && (
                                            <span className="text-px-9 font-mono text-[var(--accent-color)] bg-[var(--accent-color)]/10 px-xs py-0.2 rounded-sm font-semibold shrink-0">
                                                {lineRange}
                                            </span>
                                        )}
                                    </div>
                                    {onOpenInEditor ? (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onOpenInEditor();
                                                setIsOpen(false);
                                            }}
                                            className="text-2xs font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-1.5 py-0.5 rounded-sm hover:bg-[var(--text-primary)]/10 transition-colors"
                                        >
                                            Open
                                        </button>
                                    ) : (
                                        <Bookmark size={13} className="text-[var(--text-secondary)] shrink-0 fill-current/20" />
                                    )}
                                </div>

                                {stepBadge && (
                                    <div className="mb-sm text-px-10.5 font-mono font-semibold text-[var(--accent-color)] tracking-wide truncate">
                                        {stepBadge}
                                    </div>
                                )}

                                {isLoading ? (
                                    <div className="space-y-sm py-sm animate-pulse">
                                        <div className="h-2.5 w-3/4 rounded-[var(--radius-full)] bg-[var(--text-primary)]/10" />
                                        <div className="h-2.5 w-full rounded-[var(--radius-full)] bg-[var(--text-primary)]/10" />
                                        <div className="h-2.5 w-5/6 rounded-[var(--radius-full)] bg-[var(--text-primary)]/10" />
                                        <div className="h-2.5 w-1/3 rounded-[var(--radius-full)] bg-[var(--text-primary)]/10" />
                                    </div>
                                ) : content ? (
                                    <div className="text-xs leading-relaxed text-[var(--text-primary)] font-mono line-clamp-3">
                                        {content}
                                    </div>
                                ) : (
                                    <div className="text-xs text-[var(--text-secondary)] italic font-mono whitespace-normal [overflow-wrap:anywhere] select-text max-h-[30vh] overflow-y-auto">
                                        {filePath || 'No preview available'}
                                    </div>
                                )}
                            </>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        );

        return (
            <span
                ref={triggerRef}
                className={`relative inline-flex items-center ${className}`}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
                onClick={handleClick}
            >
                {children}
                {usePortal ? (typeof document !== 'undefined' ? createPortal(cardContent, document.body) : null) : cardContent}
            </span>
        );
};
