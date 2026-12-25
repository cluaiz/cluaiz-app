import { useEffect, useRef, type RefObject } from 'react';
import { Button } from '@cluaiz/ui/button';
import { CHAT_LIST_ROW_HEIGHT, ChatListRow } from '@cluaiz/ui/chat';
import { EmptyState, Skeleton } from '@cluaiz/ui/feedback';
import { ArrowUp, Search, SlidersHorizontal, WifiOff } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import { useVirtualRows } from '@cluaiz/ui/table';
import type { ChatRow, ChatView } from '../../data/chatRecords.ts';
import type { Counts } from '../../data/source.ts';
import { EVERYTHING, MORE_VIEWS, SINCE, filterCount, isNarrowed, shownViews, type InboxChoice, type Since } from './inboxQuery.ts';
import { problemText } from '../../shared/problemText.ts';
import { rowView } from './inboxText.ts';
import { useListState, type ChatList } from './useInbox.ts';

/** Views whose number asks for work. The others have none, so that the tabs fit beside each other. */
const COUNTED = new Set<ChatView>(['needs_person']);

function RowSkeleton() {
    return <div className="flex items-center gap-md px-sm" style={{ height: CHAT_LIST_ROW_HEIGHT }}><Skeleton className="h-9 w-9 rounded-full!" />
        <div className="flex-1 space-y-sm"><Skeleton className="h-3.5 w-2/5" /><Skeleton className="h-3 w-4/5" /></div></div>;
}

function Filters({ choice, counts, onChoice }: { choice: InboxChoice; counts: Counts<'view' | 'tag'>; onChoice(next: InboxChoice): void }) {
    const tags = [...new Set([...choice.tags, ...Object.entries(counts.tag ?? {}).sort((a, b) => b[1] - a[1]).map(([tag]) => tag)])];
    return <Dropdown trigger="icon" size="md" align="end" icon={SlidersHorizontal} badge={filterCount(choice)} aria-label="More filters" select="none" options={[
        { type: 'section', label: 'Show' },
        ...MORE_VIEWS.map(({ id, label }) => ({ value: `view-${id}`, label, selected: choice.view === id, onSelect: () => onChoice({ ...choice, view: choice.view === id ? 'all' : id }) })),
        { type: 'section', label: 'Last message' },
        ...SINCE.map(({ id, label }) => ({ value: `since-${id}`, label, selected: choice.since === id, onSelect: () => onChoice({ ...choice, since: id as Since }) })),
        { type: 'section', label: 'Visitor' },
        { value: 'unknown', label: 'No name, phone or email', selected: choice.unknown, keepOpen: true, onSelect: () => onChoice({ ...choice, unknown: !choice.unknown }) },
        ...(tags.length ? [{ type: 'section' as const, label: 'Tags' }, ...tags.map(tag => ({
            value: `tag-${tag}`, label: tag, hint: counts.tag?.[tag]?.toLocaleString(), selected: choice.tags.includes(tag), keepOpen: true,
            onSelect: () => onChoice({ ...choice, tags: choice.tags.includes(tag) ? choice.tags.filter(one => one !== tag) : [...choice.tags, tag] }),
        }))] : []),
        ...(filterCount(choice) ? [{ type: 'separator' as const }, { value: 'clear', label: 'Clear filters', onSelect: () => onChoice({ ...EVERYTHING, view: choice.view, search: choice.search }) }] : []),
    ]} />;
}

export interface ChatListPaneProps {
    list: ChatList;
    choice: InboxChoice;
    onChoice(next: InboxChoice): void;
    counts: Counts<'view' | 'tag'>;
    me: string;
    now: number;
    openId: string | null;
    onOpen(row: ChatRow): void;
    onOpenInstall(): void;
    /** Left out for somebody who may only look: then the rows have no menu */
    onMenu?(row: ChatRow, at: { x: number; y: number }): void;
    /** Selection mode; null: off */
    isSelected: ((id: string) => boolean) | null;
    searchBox: RefObject<HTMLInputElement | null>;
    scroller: RefObject<HTMLDivElement | null>;
}

export function ChatListPane({ list, choice, onChoice, counts, me, now, openId, onOpen, onOpenInstall, onMenu, isSelected, searchBox, scroller }: ChatListPaneProps) {
    const state = useListState(list), waitingRows = state.ended || state.pageError ? 0 : 3;
    const { start, end, before, after } = useVirtualRows(scroller, state.phase === 'ready' ? state.count + waitingRows : 0, CHAT_LIST_ROW_HEIGHT);
    const question = JSON.stringify([choice.view, choice.search, choice.tags, choice.unknown, choice.since]), asked = useRef(question);
    useEffect(() => { if (asked.current !== question) { asked.current = question; scroller.current?.scrollTo({ top: 0 }); } }, [question, scroller]);
    useEffect(() => { if (state.phase === 'ready') list.want(start, Math.max(start, end - 1)); }, [list, state.phase, state.count, start, end]);
    const everything = <Button size="sm" variant="outline" onClick={() => onChoice(EVERYTHING)}>Show all chats</Button>;
    const news = state.fresh > 0 || state.changed;

    return <>
        <div className="space-y-sm p-sm">
            <div className="flex items-center gap-sm">
                <Input ref={searchBox} className="min-w-0 flex-1" aria-label="Search chats" placeholder="Search name, number or message" value={choice.search} onChange={event => onChoice({ ...choice, search: event.target.value })}
                    leftIcon={<Search size={14} />} clearable onClear={() => onChoice({ ...choice, search: '' })} />
                <Filters choice={choice} counts={counts} onChoice={onChoice} />
            </div>
            <Tabs variant="pill" size="sm" aria-label="Which chats" value={choice.view} onChange={view => onChoice({ ...choice, view })}
                items={shownViews(choice.view).map(({ id, label }) => ({ id, label, badge: COUNTED.has(id) && counts.view?.[id] ? counts.view[id].toLocaleString(undefined, { notation: 'compact' }) : undefined }))} />
            {isNarrowed(choice) && state.phase === 'ready' && <div role="status" className="px-xs text-xs text-[var(--text-secondary)]">{state.waiting ? 'Searching…' : state.total !== null ? `${state.total.toLocaleString()} ${state.total === 1 ? 'chat' : 'chats'} found` : `${state.count.toLocaleString()}${state.ended ? '' : ' or more'} chats found`}</div>}
        </div>
        <div className="relative min-h-0 flex-1">
            {news && state.phase === 'ready' && <div className="absolute inset-x-0 top-xs z-sticky flex justify-center"><Button size="sm" onClick={() => { list.showNew(); scroller.current?.scrollTo({ top: 0 }); }}>
                <ArrowUp size={14} />{state.fresh ? `${state.fresh}${state.freshIsLeast ? ' or more' : ''} new` : 'New order'}</Button></div>}
            <div ref={scroller} className="h-full overflow-y-auto px-xs" aria-busy={state.phase === 'loading' || state.waiting || undefined}>
                {state.phase === 'loading' && Array.from({ length: 8 }, (_, i) => <RowSkeleton key={i} />)}
                {state.phase === 'unsupported' && <EmptyState icon={<WifiOff />} title="Not possible with this server" description={problemText(state.error)} action={everything} />}
                {state.phase === 'error' && <EmptyState icon={<WifiOff />} title="The chats could not be read" description={problemText(state.error)} action={<Button size="sm" variant="outline" onClick={() => list.start()}>Try again</Button>} />}
                {state.phase === 'ready' && state.ended && !state.count && <EmptyState icon={<Search />} title={isNarrowed(choice) ? 'No chat found' : 'No chats here'}
                    description={isNarrowed(choice) ? 'Try another word or filter.' : choice.view === 'all' ? 'A chat appears here when a visitor writes in the widget. The widget must be on your website for that.' : undefined} action={isNarrowed(choice) || choice.view !== 'all' ? everything : <Button size="sm" variant="outline" onClick={onOpenInstall}>Open Installation</Button>} />}
                {state.phase === 'ready' && <>
                    <div style={{ height: before }} />
                    {Array.from({ length: end - start }, (_, i) => {
                        const row = list.row(start + i);
                        return row ? <ChatListRow key={row.session_id} id={row.session_id} {...rowView(row, me, now)} active={row.session_id === openId} selectable={isSelected !== null} selected={isSelected?.(row.session_id)}
                            onOpen={() => onOpen(row)} onMenu={onMenu && (at => onMenu(row, at))} /> : <RowSkeleton key={`empty-${start + i}`} />;
                    })}
                    <div style={{ height: after }} />
                    {state.pageError && <div role="alert" className="flex items-center justify-between gap-sm p-sm text-sm text-[var(--text-secondary)]"><span>More chats could not be read.</span><Button size="sm" variant="outline" onClick={() => list.retry()}>Try again</Button></div>}
                </>}
            </div>
        </div>
    </>;
}
