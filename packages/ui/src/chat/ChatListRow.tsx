import React from 'react';
import { IconButton } from '../button';
import { Clock, MoreHorizontal, Pin, Star } from '../icon/lucide';
import { ChatSwipeRow, type ChatRowAction } from './ChatSwipeRow';
import type { ChatDelivery } from './ChatWindowMessages';
import { DELIVERY_SIGNS } from './deliverySigns';

const CARD = 55, GAP = 4;
/** Every row has this height, so a list of any length draws only the rows on the screen. The same as a row of the App's own chat list. */
export const CHAT_LIST_ROW_HEIGHT = CARD + GAP;

export interface ChatListRowProps {
    /** Stands in `data-chat-row` of the button, so that a list can give the row the focus again. */
    id?: string;
    /** What the person is called: a name, a number, "Visitor 4F2A". */
    title: string;
    online?: boolean;
    /** The last message, or the place of a search hit. */
    text: string;
    /** Parts of `text` that the search found: from, to. */
    hits?: readonly (readonly [number, number])[];
    /** Who wrote it, when it was not the person: "You", "AI". */
    by?: string;
    delivery?: ChatDelivery;
    /** Already formatted. */
    time?: string;
    unread?: number;
    /** How long the person has waited for somebody, already formatted: "13 min". */
    waiting?: string;
    pinned?: boolean;
    favourite?: boolean;
    /** `name` or `name:colour`. The first one is the ribbon, with the number of the others. */
    tags?: string[];
    archived?: boolean;
    /** This chat is open. */
    active?: boolean;
    /** False: Tab passes this row, and the arrow keys come to it. See `useChatRowKeys`. Default true. */
    tabStop?: boolean;
    /** Selection mode: a click selects. */
    selectable?: boolean;
    selected?: boolean;
    onOpen(): void;
    /** Right click, or the row's own button; the place where the menu opens. */
    onMenu?(at: { x: number; y: number }): void;
    /** What is seen after the row was slid to the right, and to the left. */
    startActions?: readonly ChatRowAction[];
    endActions?: readonly ChatRowAction[];
}

function marked(text: string, hits: ChatListRowProps['hits'] = []) {
    let at = 0;
    const parts = hits.flatMap(([from, to], i) => {
        const before = text.slice(at, from), hit = text.slice(Math.max(at, from), to);
        at = Math.max(at, to);
        return [before, hit && <mark key={i} className="rounded-sm bg-[color-mix(in_srgb,var(--accent-color)_28%,transparent)] text-[var(--text-primary)]">{hit}</mark>];
    });
    return <>{parts}{text.slice(at)}</>;
}

/** "VIP:hot" and two others: "VIP +2:hot" */
function ribbonOf([first, ...others]: string[]): string[] {
    if (!first || !others.length) return first ? [first] : [];
    const at = first.indexOf(':');
    return [`${at < 0 ? first : first.slice(0, at)} +${others.length}${at < 0 ? '' : first.slice(at)}`];
}

/** One chat in a list of chats with people: the row of the App's chat list (`ChatSwipeRow`) with who wrote last, what is unread and who waits. */
export function ChatListRow(p: ChatListRowProps) {
    const [Tick, tickWord] = DELIVERY_SIGNS[p.delivery ?? 'sent'], unread = p.unread ?? 0;
    return <div style={{ height: CHAT_LIST_ROW_HEIGHT }}>
        <ChatSwipeRow id={p.id ?? ''} height={CARD} focusable tabStop={p.tabStop} title={p.title} time={p.time} tags={ribbonOf(p.tags ?? [])} dimmed={p.archived} active={p.active} selectable={p.selectable} selected={p.selected}
            startActions={p.startActions} endActions={p.endActions} onOpen={p.onOpen} onToggle={p.onOpen} onMenu={p.onMenu && (event => p.onMenu?.({ x: event.clientX, y: event.clientY }))}
            titleStart={p.online && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--status-success)]" title="Online"><span className="sr-only">Online</span></span>}
            text={<span className={unread ? 'font-medium text-[var(--text-primary)]' : undefined}>
                {p.delivery && <><Tick size={12} className="mr-1 inline align-[-1px]" aria-hidden="true" /><span className="sr-only">{tickWord}. </span></>}{p.by && `${p.by}: `}{marked(p.text, p.hits)}</span>}
            marks={<>
                {p.waiting && <span className="inline-flex items-center gap-0.5 text-2xs font-semibold leading-none text-[color-mix(in_oklab,var(--status-warning)_45%,var(--text-primary))]" title="Waits for a person"><Clock size={11} aria-hidden="true" />{p.waiting}</span>}
                {unread > 0 && <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-color)] px-1 text-2xs font-semibold leading-none tabular-nums text-[var(--accent-contrast)]">{unread > 99 ? '99+' : unread}<span className="sr-only"> unread</span></span>}
                {p.favourite && <Star className="h-3 w-3 fill-current text-[var(--text-secondary)]" aria-label="Favourite" />}
                {p.pinned && <Pin className="h-3.5 w-3.5 rotate-45 fill-[var(--accent-color)] text-[var(--accent-color)]" aria-label="Pinned" />}
            </>}
            // A finger holds the row instead
            corner={p.onMenu && <IconButton size="xs" aria-label={`More for ${p.title}`} aria-haspopup="menu" tabIndex={-1}
                onClick={event => { const box = event.currentTarget.getBoundingClientRect(); p.onMenu?.({ x: box.left, y: box.bottom }); }}><MoreHorizontal /></IconButton>} />
    </div>;
}
