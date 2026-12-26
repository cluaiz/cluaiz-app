import React, { useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, type PanInfo } from 'framer-motion';
import { HoldButton } from '../button';
import { ChatRibbon } from '../display/ChatRibbon';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { CheckCheck } from '../icon/lucide';
import { Input } from '../input';

/** One thing that can be done with a row, behind its left or right end */
export interface ChatRowAction {
    id: string;
    label: string;
    icon: React.ReactNode;
    onAct(): void;
    /** `accent`: the tint of the theme. `danger`: red, and it must be held, so a slip of the finger does nothing. Default plain. */
    tone?: 'plain' | 'accent' | 'danger';
}

export interface ChatSwipeRowProps {
    /** Stands in `data-chat-row`, so that a list can find the row again. */
    id?: string;
    title: string;
    text: React.ReactNode;
    /** Already formatted. */
    time?: React.ReactNode;
    /** The first one is drawn as a ribbon on the corner. */
    tags?: string[];
    /** Quieter, for example an archived chat. */
    dimmed?: boolean;
    active?: boolean;
    /** Selection mode: a click selects, and nothing slides. */
    selectable?: boolean;
    selected?: boolean;
    /** The name is an input now. */
    editing?: boolean;
    onSaveTitle?(title: string): void;
    onCancelEdit?(): void;
    /** Before the text, over the full height. */
    leading?: React.ReactNode;
    /** Directly before the name, for example a dot for "online". */
    titleStart?: React.ReactNode;
    /** Seen while the pointer is on the row. */
    trailing?: React.ReactNode;
    /** On the upper right corner while the pointer or the focus is on the row, for example a menu button. It lies beside the row, because a button cannot hold a button. */
    corner?: React.ReactNode;
    /** Over the time: pin, numbers. */
    marks?: React.ReactNode;
    /** Under the text. */
    footer?: React.ReactNode;
    /** Seen after the row was slid to the right, and to the left. */
    startActions?: readonly ChatRowAction[];
    endActions?: readonly ChatRowAction[];
    /** A fixed height without a margin, for a list that draws only the rows on the screen. Such a row does not fade in while scrolling. */
    height?: number;
    /** The row can be reached with the Tab key and opened with Enter or Space. */
    focusable?: boolean;
    /** False: the row takes the focus, but Tab passes it. For a list with one Tab stop (`useChatRowKeys`). Default true. */
    tabStop?: boolean;
    onOpen(): void;
    onToggle?(): void;
    onMenu?(event: React.MouseEvent): void;
}

/** Closes the row that is open to a side now: there is one at a time, as in the lists of a phone */
let closeOpened: (() => void) | null = null;

const START_WIDTH = 42, END_WIDTH = 40;
const TONE = {
    plain: 'bg-[var(--bg-tertiary)] hover:bg-[color-mix(in_srgb,var(--text-muted)_20%,var(--bg-tertiary))] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
    accent: 'bg-[color-mix(in_srgb,var(--accent-color)_20%,var(--bg-tertiary))] hover:bg-[color-mix(in_srgb,var(--accent-color)_30%,var(--bg-tertiary))] text-[var(--accent-color)]',
};

function ActionButton({ action, width, onDone }: { action: ChatRowAction; width: number; onDone(): void }) {
    const act = () => { action.onAct(); onDone(); };
    if (action.tone === 'danger') return <div onClick={event => event.stopPropagation()} title={`Hold: ${action.label}`} className="h-full flex items-stretch" style={{ width }}>
        <HoldButton tone="danger" radius={0} size="sm" icon={action.icon} doneIcon={action.icon} doneLabel={<></>} onHold={act} className="h-full! w-full! px-0! border-0 rounded-none!">
            <span className="sr-only">{`Hold: ${action.label}`}</span>
        </HoldButton>
    </div>;
    return <button type="button" onClick={event => { event.stopPropagation(); act(); }} title={action.label} aria-label={action.label} style={{ width }}
        className={`h-full flex items-center justify-center cursor-pointer transition-colors border-0 rounded-none ${TONE[action.tone ?? 'plain']}`}>{action.icon}</button>;
}

/**
 * One chat in a list of chats: the row of the App's chat list and of every other one. It slides with the mouse or a
 * finger and shows what can be done behind its ends. ChatListRow is this row for a chat with a person.
 */
export function ChatSwipeRow(p: ChatSwipeRowProps) {
    const x = useMotionValue(0), scrollReveal = useScrollReveal({ disabled: p.height !== undefined });
    const [isOpened, setIsOpened] = useState(false), [isDragging, setIsDragging] = useState(false);
    const [editTitle, setEditTitle] = useState(p.title), editInput = useRef<HTMLInputElement>(null);
    const start = p.startActions ?? [], end = p.endActions ?? [], slides = start.length + end.length > 0;
    const toStart = start.length * START_WIDTH, toEnd = end.length * END_WIDTH;

    useEffect(() => {
        if (!p.editing) return;
        setEditTitle(p.title);
        const timer = setTimeout(() => { editInput.current?.focus(); editInput.current?.select(); }, 50);
        return () => clearTimeout(timer);
    }, [p.editing, p.title]);
    const saveTitle = () => p.onSaveTitle?.(editTitle.trim() || p.title);

    const latestSnap = useRef<(target: number) => void>(() => {});
    const snapTo = (target: number) => {
        animate(x, target, { type: 'spring', stiffness: 450, damping: 32, mass: 0.8 });
        setIsOpened(target !== 0);
        if (target === 0 && closeOpened === closeMine) closeOpened = null;
    };
    const [closeMine] = useState(() => () => latestSnap.current(0));
    latestSnap.current = snapTo;
    /** This row moves: another one that is open closes */
    const takeTurn = () => { if (closeOpened !== closeMine) closeOpened?.(); closeOpened = closeMine; };
    useEffect(() => () => { if (closeOpened === closeMine) closeOpened = null; }, [closeMine]);
    // Nothing slides while chats are being selected, so a row that is open to a side closes and shows its tick
    useEffect(() => { if (p.selectable && x.get() !== 0) latestSnap.current(0); }, [p.selectable, x]);
    const onDragEnd = (_: unknown, { velocity }: PanInfo) => {
        setIsDragging(false);
        const at = x.get();
        snapTo(toEnd && (at < -26 || velocity.x < -180) ? -toEnd : toStart && (at > 20 || velocity.x > 180) ? toStart : 0);
    };
    const open = (event: React.SyntheticEvent) => {
        if (isDragging) return;
        // A click on a row that is open to a side closes it
        if (isOpened || Math.abs(x.get()) > 5) { snapTo(0); return; }
        if (p.selectable) { event.stopPropagation(); p.onToggle?.(); } else p.onOpen();
    };

    const seen = isOpened || isDragging, close = () => snapTo(0);
    const drawer = (side: 'left-0' | 'right-0', actions: readonly ChatRowAction[], width: number) => actions.length > 0 && (
        <div className={`absolute inset-y-0 ${side} flex items-stretch z-base transition-opacity duration-fast ${seen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
            {actions.map(action => <ActionButton key={action.id} action={action} width={width} onDone={close} />)}
        </div>
    );
    const quiet = p.dimmed ? 'opacity-60' : '';

    return (
        <motion.div className={`group/swipe relative overflow-hidden rounded-[var(--radius-lg)] select-none bg-transparent ${p.height === undefined ? 'my-xs' : ''}`}
            style={p.height === undefined ? undefined : { height: p.height }} {...scrollReveal}>
            {/* What lies behind a row with a place in the Tab order is drawn only while it is seen, so Tab goes from row to row */}
            {slides && (seen || !p.focusable) && <>
                {drawer('left-0', start, START_WIDTH)}
                {drawer('right-0', end, END_WIDTH)}
            </>}
            <motion.div
                drag={slides && !p.selectable ? 'x' : false}
                dragConstraints={{ left: -toEnd, right: toStart }}
                dragElastic={0.12}
                style={{ x }}
                onDragStart={() => { takeTurn(); setIsDragging(true); }}
                onDragEnd={onDragEnd}
                onClick={open}
                onContextMenu={event => {
                    if (p.onMenu && !p.selectable && !isOpened && Math.abs(x.get()) < 5) { event.preventDefault(); p.onMenu(event); }
                }}
                {...(p.focusable && {
                    role: 'button', tabIndex: p.tabStop === false ? -1 : 0, 'aria-current': p.active || undefined, 'aria-pressed': p.selectable ? Boolean(p.selected) : undefined,
                    // A key that is still held from a dialog before must not open the row
                    onKeyDown: (event: React.KeyboardEvent) => { if (!event.repeat && event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); open(event); } },
                })}
                data-chat-row={p.id}
                data-no-press=""
                className={`group/row relative z-sticky flex items-center gap-2.5 px-md w-full rounded-none cursor-pointer select-none transition-colors duration-fast border-0 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-color)] ${p.height === undefined ? '' : 'h-full'} ${p.tags?.length ? 'pt-lg pb-xs' : 'py-2.5'} ${
                    p.active || p.selected
                        ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] shadow-xs'
                        : 'bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
            >
                {/* The text of a row with a ribbon stands 6px lower, so the ribbon does not lie on the name; the row keeps its height */}
                {p.tags && p.tags.length > 0 && <ChatRibbon tags={p.tags} />}
                {p.selectable && (
                    <div className={`w-4 h-4 rounded-[var(--radius-md)] flex items-center justify-center border transition-all shrink-0 ${p.selected
                        ? 'bg-[var(--accent-color)] border-[var(--accent-color)] shadow-[var(--shadow-sm)]' : 'border-[var(--text-muted)]/35 bg-[var(--bg-secondary)]'}`}>
                        {p.selected && <CheckCheck className="w-3 h-3 text-[var(--accent-contrast)]" />}
                    </div>
                )}
                {p.leading}
                <div className={`flex flex-col flex-1 min-w-0 ${quiet}`}>
                    <div className="flex items-center gap-1.5 min-w-0">
                        {p.titleStart}
                        {p.editing ? (
                            <Input
                                variant="bare"
                                ref={editInput}
                                type="text"
                                value={editTitle}
                                onChange={event => setEditTitle(event.target.value)}
                                onKeyDown={event => {
                                    if (event.key === 'Enter') { event.preventDefault(); saveTitle(); }
                                    else if (event.key === 'Escape') { event.preventDefault(); p.onCancelEdit?.(); }
                                }}
                                onBlur={saveTitle}
                                onClick={event => event.stopPropagation()}
                                className="w-full text-sm font-semibold text-[var(--text-primary)] bg-[var(--bg-primary)] border border-[var(--accent-color)] rounded-sm px-1.5 py-0.5 outline-none focus:ring-1 focus:ring-[var(--accent-color)]"
                            />
                        ) : <span dir="auto" className="text-px-13 font-semibold text-[var(--text-primary)] truncate leading-snug">{p.title}</span>}
                    </div>
                    {!p.editing && <span dir="auto" className="text-xs text-[var(--text-secondary)] truncate leading-snug font-normal mt-0.5">{p.text}</span>}
                    {!p.editing && !p.selectable && p.footer}
                </div>
                {p.trailing && !p.selectable && !p.editing && !seen && (
                    <div className="shrink-0 opacity-0 group-hover/row:opacity-100 focus-within:opacity-100 transition-opacity" onClick={event => event.stopPropagation()}>{p.trailing}</div>
                )}
                <div className={`flex flex-col items-end justify-between shrink-0 self-stretch py-0.5 gap-1.5 ${quiet}`}>
                    <div className="flex items-center gap-1.5 min-h-[14px]">{p.marks}</div>
                    <span className="text-2xs font-medium text-[var(--text-secondary)]/80 font-mono leading-none">{p.time}</span>
                </div>
            </motion.div>
            {/* Gone from the first move of a slide until the row is closed: it would lie on the buttons behind the row */}
            {p.corner && !p.selectable && !p.editing && !seen && (
                <span data-row-corner="" className="absolute right-1.5 top-1 z-sticky rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] opacity-0 focus-within:opacity-100 group-hover/swipe:opacity-100 pointer-coarse:hidden">{p.corner}</span>
            )}
        </motion.div>
    );
}
