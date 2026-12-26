import React from 'react';
import { GripVertical, Trash2 } from '../icon/lucide';
import { IconButton } from '../button/IconButton';
import { Tabs } from '../navigation/Tabs';
import { useReducedMotion } from '../motion/useReducedMotion';
import { cardPlaceAt, moveCard, type CardGridSize, type CardPlace } from './cardOrder';

export interface CardGridItem {
    id: string;
    size: CardGridSize;
    /** What the card is, for the row of tools and for screen readers: "Chats per day". */
    label: string;
}

export interface CardGridProps<Item extends CardGridItem> {
    'aria-label': string;
    items: readonly Item[];
    /** One card. While `editing` its own buttons do not answer. */
    children: (item: Item) => React.ReactNode;
    /** Shows the tools over every card: grip, size, remove. */
    editing?: boolean;
    /** A card was moved, resized or removed. Needed with `editing`. */
    onItemsChange?: (items: Item[]) => void;
    /** More tools of a card, before its remove button. */
    tools?: (item: Item) => React.ReactNode;
    /** Sizes to choose from. Default: all three. */
    sizes?: readonly CardGridSize[];
    className?: string;
}

/** Four columns with room, two on a phone */
const SPAN: Record<CardGridSize, string> = { small: 'col-span-1', half: 'col-span-2', full: 'col-span-2 @2xl:col-span-4' };
const SIZE_NAME: Record<CardGridSize, { short: string; long: string }> = { small: { short: 'S', long: 'Small: a quarter of the row' }, half: { short: 'M', long: 'Medium: half of the row' }, full: { short: 'L', long: 'Large: the whole row' } };
const ALL: readonly CardGridSize[] = ['small', 'half', 'full'];
/** How long a new card stays marked (ms) */
const MARKED = 2500;
/** So near to the edge of the scrolling page (px) it scrolls while a card is carried */
const EDGE = 56;

const scrollerOf = (from: Element | null): Element | null => {
    for (let at = from?.parentElement ?? null; at; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at).overflowY) && at.scrollHeight > at.clientHeight) return at;
    return document.scrollingElement;
};

/** Cards the user puts in order and sizes: a dashboard, a report. The grip is dragged, or moved with the arrow keys. */
export function CardGrid<Item extends CardGridItem>({ items, children, editing = false, onItemsChange, tools, sizes = ALL, className = '', ...props }: CardGridProps<Item>) {
    const list = React.useRef<HTMLUListElement>(null), stop = React.useRef<(() => void) | null>(null);
    const [carried, setCarried] = React.useState<string | null>(null), [place, setPlace] = React.useState<CardPlace | null>(null), [said, setSaid] = React.useState('');
    const latest = React.useRef(items);
    latest.current = items;
    React.useEffect(() => () => stop.current?.(), []);
    // A new card is brought into sight and marked: it is often added at the end, under the edge of the page
    const [added, setAdded] = React.useState<string | null>(null), known = React.useRef(items.map(item => item.id)), still = useReducedMotion(), ids = items.map(item => item.id).join('\n');
    React.useEffect(() => {
        const before = new Set(known.current), fresh = items.filter(item => !before.has(item.id));
        known.current = items.map(item => item.id);
        if (!editing || fresh.length !== 1) return;
        const at = items.indexOf(fresh[0]);
        // After the dialog that made it has given the focus back, which scrolls too
        const frame = requestAnimationFrame(() => list.current?.children[at]?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }));
        setAdded(fresh[0].id);
        setSaid(`${fresh[0].label} is added: place ${at + 1} of ${items.length}`);
        return () => cancelAnimationFrame(frame);
    }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps
    React.useEffect(() => {
        if (added === null) return;
        const timer = setTimeout(() => setAdded(null), MARKED);
        return () => clearTimeout(timer);
    }, [added]);
    // A card that is carried when editing ends stays where it was
    React.useEffect(() => { if (!editing) stop.current?.(); }, [editing]);

    const change = (next: Item[]) => onItemsChange?.(next);
    const moveTo = (id: string, to: number) => {
        const from = items.findIndex(item => item.id === id), place = Math.min(items.length - 1, Math.max(0, to));
        if (from === place) return;
        change(moveCard(items, id, place));
        setSaid(`${items[from].label}: place ${place + 1} of ${items.length}`);
    };

    const lift = (event: React.PointerEvent<HTMLButtonElement>, id: string) => {
        if (event.button !== 0 || !list.current) return;
        event.preventDefault();
        event.currentTarget.focus();
        const root = list.current, page = scrollerOf(root), at = { x: event.clientX, y: event.clientY };
        let found: CardPlace | null = null;
        const look = () => {
            const boxes = Array.from(root.children, child => { const { left, top, right, bottom } = child.getBoundingClientRect(); return { left, top, right, bottom }; });
            const next = cardPlaceAt(boxes, latest.current.map(item => item.size === 'full'), at.x, at.y, latest.current.findIndex(item => item.id === id));
            if (next?.over !== found?.over || next?.after !== found?.after) setPlace(next);
            found = next;
        };
        const timer = setInterval(() => {
            if (!page) return;
            const box = page === document.scrollingElement ? { top: 0, bottom: innerHeight } : page.getBoundingClientRect();
            const by = at.y < box.top + EDGE ? -14 : at.y > box.bottom - EDGE ? 14 : 0;
            if (by) { page.scrollBy(0, by); look(); }
        }, 16);
        const move = (next: PointerEvent) => { at.x = next.clientX; at.y = next.clientY; look(); };
        const end = () => {
            clearInterval(timer);
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', drop);
            window.removeEventListener('pointercancel', end);
            window.removeEventListener('keydown', key, true);
            stop.current = null;
            setCarried(null);
            setPlace(null);
        };
        const drop = () => {
            const now = latest.current, from = now.findIndex(item => item.id === id);
            if (found && from >= 0) change(moveCard(now, id, found.index));
            end();
        };
        const key = (pressed: KeyboardEvent) => { if (pressed.key === 'Escape') { pressed.preventDefault(); pressed.stopPropagation(); end(); } };
        stop.current?.();
        stop.current = end;
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', drop);
        window.addEventListener('pointercancel', end);
        window.addEventListener('keydown', key, true);
        setCarried(id);
    };

    return (
        <div className={`@container ${className}`}>
            <ul {...props} ref={list} className="m-0 grid list-none grid-cols-2 gap-[var(--space-4)] p-0 @2xl:grid-cols-4">
                {items.map((item, index) => {
                    const mark = place?.over === index ? place : null, wide = item.size === 'full';
                    return (
                        <li key={item.id} className={`relative flex min-w-0 flex-col gap-[var(--space-1)] ${SPAN[item.size]} ${carried === item.id ? 'opacity-50' : ''}`}>
                            {editing && (
                                <div className="flex flex-wrap items-center gap-[var(--space-1)]" role="group" aria-label={item.label}>
                                    <IconButton size="xs" className="cursor-grab touch-none active:cursor-grabbing" data-no-press aria-label={`Move ${item.label}`} title="Drag, or use the arrow keys" onPointerDown={event => lift(event, item.id)}
                                        onKeyDown={event => {
                                            const to = { ArrowLeft: index - 1, ArrowUp: index - 1, ArrowRight: index + 1, ArrowDown: index + 1, Home: 0, End: items.length - 1 }[event.key];
                                            if (to === undefined) return;
                                            event.preventDefault();
                                            moveTo(item.id, to);
                                        }}><GripVertical aria-hidden="true" /></IconButton>
                                    {sizes.length > 1 && <Tabs variant="segment" size="sm" overflow={false} aria-label={`Size of ${item.label}`} value={item.size} onChange={size => change(items.map(one => (one.id === item.id ? { ...one, size } : one)))}
                                        items={sizes.map(size => ({ id: size, label: SIZE_NAME[size].short, title: SIZE_NAME[size].long }))} />}
                                    <span className="ml-auto flex items-center">{tools?.(item)}
                                        <IconButton size="xs" aria-label={`Remove ${item.label}`} title="Remove" onClick={() => change(items.filter(one => one.id !== item.id))}><Trash2 aria-hidden="true" /></IconButton></span>
                                </div>
                            )}
                            <div className={`flex min-h-0 min-w-0 flex-1 flex-col rounded-[var(--radius-lg)] outline-2 outline-offset-2 transition-[outline-color] ${added === item.id ? 'outline-[color:var(--accent-color)]' : 'outline-transparent'}`} inert={editing}>{children(item)}</div>
                            {mark && <span aria-hidden="true" className={`pointer-events-none absolute rounded-full bg-[var(--accent-color)] ${wide ? `inset-x-0 h-[3px] ${mark.after ? '-bottom-[9px]' : '-top-[9px]'}` : `inset-y-0 w-[3px] ${mark.after ? '-right-[9px]' : '-left-[9px]'}`}`} />}
                        </li>
                    );
                })}
            </ul>
            <span role="status" className="sr-only">{said}</span>
        </div>
    );
}
