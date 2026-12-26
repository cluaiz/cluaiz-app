import { useEffect, useRef, type RefObject } from 'react';
import { Button } from '@cluaiz/ui/button';
import { CHAT_LIST_ROW_HEIGHT, ChatListRow, useChatRowKeys, type ChatRowAction } from '@cluaiz/ui/chat';
import { EmptyState, Skeleton } from '@cluaiz/ui/feedback';
import { Tag } from '@cluaiz/ui/display';
import { Archive, ArchiveRestore, ArrowUp, CalendarDays, ChevronDown, Clock, Ghost, ShieldAlert, Mail, MessageSquare, Pin, Search, SlidersHorizontal, Sparkles, Star, Trash2, User, WifiOff } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import { useVirtualRows } from '@cluaiz/ui/table';
import type { ChatRow, ChatView } from '../../data/chatRecords.ts';
import type { Counts, WidgetSource } from '../../data/source.ts';
import { EVERYTHING, MORE_VIEWS, SINCE, WAITING_ORDERS, chosenFilters, filterCount, isNarrowed, shownViews, withLabel, type InboxChoice, type Since } from './inboxQuery.ts';
import { LabelDot, LabelTag, type useLabels } from './LabelParts';
import { labelName, sameLabel } from './labels.ts';
import { problemText } from '../../shared/problemText.ts';
import { groupName, rowView } from './inboxText.ts';
import { emptyWords } from './emptyList.ts';
import { useElsewhere, useListState, type ChatList } from './useInbox.ts';

/** Views whose number asks for work. The others have none, so that the tabs fit beside each other. */
const COUNTED = new Set<ChatView>(['needs_person']);
const VIEW_ICONS = { all: MessageSquare, needs_person: Clock, unread: Mail, mine: User, ai: Sparkles, favourites: Star, archived: Archive, blocked: ShieldAlert } satisfies Record<ChatView, unknown>;

function RowSkeleton() {
    return <div className="flex items-center px-md" style={{ height: CHAT_LIST_ROW_HEIGHT }}>
        <div className="flex-1 space-y-sm"><Skeleton className="h-3.5 w-2/5" /><Skeleton className="h-3 w-4/5" /></div></div>;
}

type Labels = ReturnType<typeof useLabels>;
function Filters({ choice, labels, onChoice }: { choice: InboxChoice; labels: Labels; onChoice(next: InboxChoice): void }) {
    return <Dropdown trigger="icon" size="sm" align="end" icon={SlidersHorizontal} badge={filterCount(choice)} aria-label="More filters" select="none" searchable={labels.pool.length > 12} panelClassName="w-64 max-h-[min(36rem,var(--dd-room,100vh))]!" options={[
        { type: 'section', label: 'Show' },
        ...MORE_VIEWS.map(({ id, label }) => ({ value: `view-${id}`, label, icon: VIEW_ICONS[id], selected: choice.view === id, onSelect: () => onChoice({ ...choice, view: choice.view === id ? 'all' : id }) })),
        { type: 'section', label: 'Last message' },
        ...SINCE.map(({ id, label }) => ({ value: `since-${id}`, label, icon: id === 'any' ? Clock : CalendarDays, selected: !choice.period && choice.since === id, onSelect: () => onChoice({ ...choice, since: id as Since, period: undefined }) })),
        { type: 'section', label: 'Visitor' },
        { value: 'unknown', label: 'No name, phone or email', icon: Ghost, selected: choice.unknown, keepOpen: true, onSelect: () => onChoice({ ...choice, unknown: !choice.unknown }) },
        ...(labels.pool.length ? [{ type: 'section' as const, label: 'Labels' }, ...labels.pool.map(tag => ({
            value: `label-${labelName(tag)}`, label: labelName(tag), icon: <LabelDot tag={tag} />, hint: labels.count(tag) ? labels.count(tag).toLocaleString() : undefined, selected: choice.tags.some(one => sameLabel(one, tag)), keepOpen: true,
            onSelect: () => onChoice(withLabel(choice, tag, labels.known)),
        }))] : []),
    ]} />;
}

export interface ChatListPaneProps {
    source: WidgetSource;
    list: ChatList;
    choice: InboxChoice;
    onChoice(next: InboxChoice): void;
    counts: Counts<'view' | 'tag'>;
    labels: Labels;
    me: string;
    now: number;
    openId: string | null;
    onOpen(row: ChatRow): void;
    onOpenInstall(): void;
    /** Left out for somebody who may only look: then the rows have no menu */
    onMenu?(row: ChatRow, at: { x: number; y: number }): void;
    /** What a slide of a row offers: pin on the left, archive and delete on the right. Left out for somebody who may only look */
    onSlide?(row: ChatRow, id: 'pin' | 'archive' | 'delete'): void;
    /** False: a slide does not offer Delete. The menu says why. */
    canDelete: boolean;
    /** Selection mode; null: off */
    isSelected: ((id: string) => boolean) | null;
    searchBox: RefObject<HTMLInputElement | null>;
    scroller: RefObject<HTMLDivElement | null>;
}

export function ChatListPane({ source, list, choice, onChoice, counts, labels, me, now, openId, onOpen, onOpenInstall, onMenu, onSlide, canDelete, isSelected, searchBox, scroller }: ChatListPaneProps) {
    const state = useListState(list), waitingRows = state.ended || state.pageError ? 0 : 3;
    const { start, end, before, after } = useVirtualRows(scroller, state.phase === 'ready' ? state.count + waitingRows : 0, CHAT_LIST_ROW_HEIGHT);
    const question = JSON.stringify([choice.view, choice.search, choice.tags, choice.unknown, choice.since, choice.period, choice.waitingOrder]), asked = useRef(question);
    useEffect(() => { if (asked.current !== question) { asked.current = question; scroller.current?.scrollTo({ top: 0 }); } }, [question, scroller]);
    useEffect(() => { if (state.phase === 'ready') list.want(start, Math.max(start, end - 1)); }, [list, state.phase, state.count, start, end]);
    const keys = useChatRowKeys({ scroller, count: state.phase === 'ready' ? state.count : 0, start, end: Math.min(end, state.count), rowHeight: CHAT_LIST_ROW_HEIGHT, idAt: at => list.row(at)?.session_id, indexOf: id => list.indexOf(id), openId });
    const everything = <Button size="sm" variant="outline" onClick={() => onChoice(EVERYTHING)}>Show all chats</Button>;
    const nothing = state.phase === 'ready' && state.ended && !state.count, elsewhere = useElsewhere(source, nothing && choice.view === 'all' && !isNarrowed(choice), counts), empty = emptyWords(choice, elsewhere);
    const news = state.fresh > 0 || state.changed, chosen = chosenFilters(choice);
    /** The heading of the row that is on top now. It stands over the list, so that every row keeps its height */
    const top = state.phase === 'ready' && state.count ? list.row(Math.min(state.count - 1, Math.floor((scroller.current?.scrollTop ?? 0) / CHAT_LIST_ROW_HEIGHT))) : undefined, waiting = choice.view === 'needs_person' && state.phase === 'ready' && state.count > 0;
    // The days say nothing about a list that is in the order of waiting
    const group = !top || (waiting && choice.waitingOrder === 'longest' && top.pinned_at === null) ? undefined : groupName(top, now);
    const slides = (row: ChatRow): { startActions?: ChatRowAction[]; endActions?: ChatRowAction[] } => {
        if (!onSlide) return {};
        const pinned = row.pinned_at !== null, archived = row.archived_at !== null;
        return {
            startActions: [{ id: 'pin', label: pinned ? 'Unpin chat' : 'Pin chat', tone: 'accent', icon: <Pin className={`h-4 w-4 ${pinned ? 'rotate-45 fill-current' : ''}`} />, onAct: () => onSlide(row, 'pin') }],
            endActions: [
                { id: 'archive', label: archived ? 'Unarchive chat' : 'Archive chat', icon: archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />, onAct: () => onSlide(row, 'archive') },
                ...(canDelete ? [{ id: 'delete', label: 'Delete chat', tone: 'danger' as const, icon: <Trash2 className="h-4 w-4" />, onAct: () => onSlide(row, 'delete') }] : []),
            ],
        };
    };

    return <>
        <div className="flex shrink-0 items-center gap-sm px-lg py-sm">
            <Input ref={searchBox} sizeVariant="sm" wrapperClassName="min-w-0 flex-1" aria-label="Search chats" placeholder="Search chats..." title="Searches names, numbers, emails and messages" value={choice.search} onChange={event => onChoice({ ...choice, search: event.target.value })}
                leftIcon={<Search className="h-4 w-4 text-[var(--text-muted)]" size={16} />} clearable clearLabel="Clear search" onClear={() => onChoice({ ...choice, search: '' })} />
            <Filters choice={choice} labels={labels} onChoice={onChoice} />
        </div>
        <Tabs variant="pill" size="xs" className="mb-xs shrink-0 px-sm" aria-label="Which chats" value={choice.view} onChange={view => onChoice({ ...choice, view })}
            items={shownViews(choice.view).map(({ id, label }) => ({ id, label, icon: VIEW_ICONS[id], badge: COUNTED.has(id) && counts.view?.[id] ? counts.view[id].toLocaleString(undefined, { notation: 'compact' }) : undefined }))} />
        {chosen.length > 0 && <div role="group" aria-label="Filters that are on" className="flex shrink-0 flex-wrap items-center gap-xs px-lg py-xs">
            {chosen.map(({ id, label, tag, without }) => (tag ? <LabelTag key={id} tag={tag} removeLabel={`Remove the filter ${label}`} onRemove={() => onChoice(without)} />
                : <Tag key={id} size="sm" icon={id === 'since' || id === 'period' ? <CalendarDays /> : <Ghost />} removeLabel={`Remove the filter ${label}`} onRemove={() => onChoice(without)}>{label}</Tag>))}
            <Button size="sm" variant="ghost" onClick={() => onChoice({ ...EVERYTHING, view: choice.view, search: choice.search, waitingOrder: choice.waitingOrder })}>Clear</Button></div>}
        {state.phase === 'ready' && (group || waiting || isNarrowed(choice)) && <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-sm px-[18px] pb-xs pt-sm text-xs text-[var(--text-secondary)]">
            {waiting && <Dropdown select="single" size="sm" aria-label="Order of the waiting chats" value={choice.waitingOrder} onChange={order => onChoice({ ...choice, waitingOrder: order as InboxChoice['waitingOrder'] })} options={WAITING_ORDERS.map(({ id, label }) => ({ value: id, label }))} panelClassName="w-52"
                trigger={<Button size="sm" variant="ghost" className="-ml-sm px-sm!">{WAITING_ORDERS.find(one => one.id === choice.waitingOrder)!.label}<ChevronDown size={14} aria-hidden="true" /></Button>} />}
            {group && <span className="font-semibold tracking-wide">{group}</span>}
            {isNarrowed(choice) && <span role="status">{state.waiting ? 'Searching…' : state.total !== null ? `${state.total.toLocaleString()} ${state.total === 1 ? 'chat' : 'chats'}` : `${state.count.toLocaleString()}${state.ended ? '' : ' or more'} chats`}</span>}</div>}
        <div className="relative min-h-0 flex-1">
            {news && state.phase === 'ready' && <div className="absolute inset-x-0 top-xs z-sticky flex justify-center"><Button size="sm" onClick={() => { list.showNew(); scroller.current?.scrollTo({ top: 0 }); }}>
                <ArrowUp size={14} />{state.fresh ? `${state.fresh}${state.freshIsLeast ? ' or more' : ''} new` : 'New order'}</Button></div>}
            {/* `isolate`: a row has a layer of its own, as high as that of the button for new chats, and lay over it */}
            <div ref={scroller} className="custom-scrollbar isolate h-full overflow-y-auto px-sm py-xs" aria-busy={state.phase === 'loading' || state.waiting || undefined} {...keys.listProps}>
                {state.phase === 'loading' && Array.from({ length: 8 }, (_, i) => <RowSkeleton key={i} />)}
                {state.phase === 'unsupported' && <EmptyState icon={<WifiOff />} title="Not possible with this server" description={problemText(state.error)} action={everything} />}
                {state.phase === 'error' && <EmptyState icon={<WifiOff />} title="The chats could not be read" description={problemText(state.error)} action={<Button size="sm" variant="outline" onClick={() => list.start()}>Try again</Button>} />}
                {nothing && <EmptyState icon={<Search />} title={empty.title} description={empty.description} action={empty.action === 'everything' ? everything : empty.action === 'install' ? <Button size="sm" variant="outline" onClick={onOpenInstall}>Open Installation</Button>
                    : empty.action ? <Button size="sm" variant="outline" onClick={() => onChoice({ ...EVERYTHING, view: empty.action as 'archived' | 'blocked' })}>{empty.action === 'archived' ? 'Show archived chats' : 'Show blocked chats'}</Button> : undefined} />}
                {state.phase === 'ready' && <>
                    <div style={{ height: before }} />
                    {Array.from({ length: end - start }, (_, i) => {
                        const row = list.row(start + i);
                        const { named: _named, ...words } = row ? rowView(row, me, now) : ({} as ReturnType<typeof rowView>);
                        return row ? <ChatListRow key={row.session_id} id={row.session_id} {...words} active={row.session_id === openId} tabStop={start + i === keys.stop} selectable={isSelected !== null} selected={isSelected?.(row.session_id)}
                            onOpen={() => onOpen(row)} onMenu={onMenu && (at => onMenu(row, at))} {...slides(row)} /> : <RowSkeleton key={`empty-${start + i}`} />;
                    })}
                    <div style={{ height: after }} />
                    {state.pageError && <div role="alert" className="flex items-center justify-between gap-sm p-sm text-sm text-[var(--text-secondary)]"><span>More chats could not be read.</span><Button size="sm" variant="outline" onClick={() => list.retry()}>Try again</Button></div>}
                </>}
            </div>
        </div>
    </>;
}
