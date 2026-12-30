import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MessageSquarePlus, Search } from '@cluaiz/ui/icon';
import { BackButton, Button } from '@cluaiz/ui/button';
import { EmptyState, PageSkeleton } from '@cluaiz/ui/feedback';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { useChatStore } from '../../../store/chat/useChatStore';
import type { ChatSession } from '../../../store/chat/types';
import { SwipeableChatCard } from '../../../components/layout/SwipeableChatCard';
import type { OpenSideChat } from '../origins/sideChat';
import { chatTimeWithDay, filterAndSortSidebarChats, mapSessionsToSidebarChats } from '../../../components/layout/sidebarChatGrouping';

type Which = 'own' | 'all';

/** A chat that was made but never got a message is not worth a row */
const hasWords = (chat: ChatSession) => chat.messageCount !== 0 || chat.messages.length > 0;

/**
 * The chats beside a page (an automation, a website widget): the list first, then the App's own chat window for the open
 * one. They are the App's normal chats, but only those of the section: an ordinary chat stays in Chats.
 */
export function SideChats({ projectId, belongs, own, ownLabel, allLabel, empty, start, asked, before, onOpen, onPick, placeOf, wanted, children }: {
    /** The project a new chat is made in */
    projectId?: string;
    /** Which chats are listed at all */
    belongs: (chat: ChatSession) => boolean;
    /** The chats of this page among them. A choice stands above the list while there are others too; it begins with these when there are some */
    own?: (chat: ChatSession) => boolean; ownLabel?: string; allLabel?: string;
    /** When a chat appears here, said while there is none */
    empty: string;
    /** What was open before, and what is open now */
    start?: OpenSideChat; onOpen?: (open: OpenSideChat) => void;
    /** A chat to show now: each new object opens its chat */
    asked?: { id: string } | null;
    /** Other rows above the chats, drawn for the words of the search, with `row` for a chat among them; null: none */
    before?: (words: string, row: (chat: ChatSession) => ReactNode) => ReactNode;
    /** A row was pressed; its chat opens here as well */
    onPick?: (chatId: string) => void;
    /** A line under a chat's row, such as its place (Personal or a project); empty for none */
    placeOf?: (chat: ChatSession) => string;
    /** Something waits for a message box: from the list, the latest chat of this page opens for it, else a new one */
    wanted?: boolean;
    /** The chat window, drawn when the store has switched to the chat */
    children: ReactNode;
}) {
    const sessions = useChatStore(state => state.sessions), hydrated = useChatStore(state => state.isHydrated), failed = useChatStore(state => state.historyError);
    const [picked, setPicked] = useState<Which | null>(null);
    const home = useMemo(() => Object.entries(sessions).filter(([, chat]) => !chat.archived && !chat.extensionId && hasWords(chat) && belongs(chat)), [sessions, belongs]);
    const mine = useMemo(() => (own ? home.filter(([, chat]) => own(chat)) : []), [home, own]);
    const which: Which = own ? mine.length === home.length ? 'all' : picked ?? (mine.length ? 'own' : 'all') : 'all';
    const chats = useMemo(() => filterAndSortSidebarChats(mapSessionsToSidebarChats(Object.fromEntries(which === 'own' ? mine : home)), '', 'all'), [which, mine, home]);
    const [search, setSearch] = useState(''), words = search.trim();
    /** The same search as the App's own chat list: names and last messages */
    const found = useMemo(() => {
        if (!words) return chats;
        const named = new Set(filterAndSortSidebarChats(chats, words, 'all'));
        return chats.filter(chat => named.has(chat) || placeOf?.(sessions[chat.id]).toLowerCase().includes(words.toLowerCase()));
    }, [chats, words, sessions, placeOf]);
    const [open, setOpenState] = useState<OpenSideChat>(start);
    /** Each pick draws the chat window anew; a new chat that gets its id with its first message keeps its window */
    const [view, setView] = useState(0);
    const setOpen = (next: OpenSideChat) => { setOpenState(next); setView(count => count + 1); onOpen?.(next); };
    const active = useChatStore(state => state.activeSessionId);
    const decided = useRef(false);
    // A failed read (the Engine still starts) also counts as hydrated, with no chats: that is not "no chats yet".
    // The first time the chats are known, one that is gone gives way to the list
    useEffect(() => {
        if (!hydrated || failed || decided.current) return;
        decided.current = true;
        if (open && !sessions[open]) setOpen(undefined);
    }, [hydrated, failed]); // eslint-disable-line react-hooks/exhaustive-deps
    // Never the chat of another automation or widget
    useEffect(() => { if (wanted && open === undefined && decided.current) setOpen((own ? filterAndSortSidebarChats(mapSessionsToSidebarChats(Object.fromEntries(mine)), '', 'all') : chats)[0]?.id ?? null); }, [wanted, open, chats, mine]); // eslint-disable-line react-hooks/exhaustive-deps
    const taken = useRef(asked);
    useEffect(() => {
        if (!asked || asked === taken.current) return;
        taken.current = asked;
        if (asked.id !== (open === null ? active : open)) setOpen(asked.id);
    }, [asked]); // eslint-disable-line react-hooks/exhaustive-deps
    const shownId = open ?? (projectId && active && sessions[active]?.engineProjectId !== projectId ? null : active);
    // A new chat has its id with the first message; coming back opens it again
    useEffect(() => { if (open === null) onOpen?.(active); }, [open, active]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!hydrated) return <PageSkeleton variant="list" count={6} label="Loading chats" />;
    const row = (chat: (typeof chats)[number]) => <SwipeableChatCard key={chat.id} chat={chat.updatedAt ? { ...chat, time: chatTimeWithDay(chat.updatedAt, Date.now()) } : chat} isSelected={false} selectMode={false} isStreaming={false} selectedIds={new Set()}
        onSelectChat={() => { setOpen(chat.id); onPick?.(chat.id); }}
        footer={placeOf?.(sessions[chat.id]) && <span className="mt-0.5 block truncate text-2xs text-[var(--text-muted)]">{placeOf(sessions[chat.id])}</span>} onToggleSelect={() => undefined} onContextMenu={event => event.preventDefault()}
        onDeleteChat={id => void useChatStore.getState().deleteSession(id)}
        onToggleArchive={id => useChatStore.getState().updateSession(id, session => ({ ...session, archived: !session.archived }))}
        onTogglePin={id => useChatStore.getState().updateSession(id, session => ({ ...session, pinned: !session.pinned, pinnedAt: session.pinned ? undefined : Date.now() }))} />;
    const first = open === undefined ? before?.(words, chat => mapSessionsToSidebarChats({ [chat.id]: chat }).map(row)) : null;
    if (open === undefined) return <div className="flex min-h-0 flex-1 flex-col" role="region" aria-label="Chats">
        {own && mine.length < home.length && <Tabs<Which> variant="segment" size="sm" aria-label="Which chats" value={which} onChange={setPicked} className="mx-md mt-sm"
            items={[{ id: 'own', label: `${ownLabel} (${mine.length})` }, { id: 'all', label: `${allLabel} (${home.length})` }]} />}
        {(home.length > 0 || first || words) && <div className="px-md pt-sm"><Input sizeVariant="sm" aria-label="Search chats" placeholder="Search chats..." title={placeOf ? 'Searches names, last messages and places' : 'Searches names and last messages'} value={search} onChange={event => setSearch(event.target.value)}
            leftIcon={<Search className="h-4 w-4 text-[var(--text-muted)]" size={16} />} clearable clearLabel="Clear search" onClear={() => setSearch('')} /></div>}
        <div className="flex items-center justify-between gap-sm px-md py-sm">
            <span role="status" className="text-xs text-[var(--text-secondary)]">{failed ? '' : `${words ? `${found.length} of ` : ''}${chats.length} chat${chats.length === 1 ? '' : 's'}`}</span>
            <Button size="sm" variant="outline" onClick={() => setOpen(null)}><MessageSquarePlus className="h-3.5 w-3.5" />New chat</Button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-sm pb-sm space-y-0.5">
            {first}
            {first && found.length > 0 && <p className="px-2.5 pt-sm pb-xs text-xs font-semibold text-[var(--text-muted)]">Chats</p>}
            {!chats.length && !first && !failed && <EmptyState title="No chats here yet" description={empty} />}
            {chats.length > 0 && !found.length && !first && <EmptyState title="No chat found" description="Try another word." />}
            {failed && <EmptyState title="The chats could not be read" description="The Engine did not answer. Your chats are not lost."
                action={<Button size="sm" variant="outline" onClick={() => void useChatStore.getState().hydrateFromStorage()}>Try again</Button>} />}
            {found.map(row)}
        </div>
    </div>;
    return <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-10 shrink-0 items-center gap-md border-b border-[var(--border-color)] px-md">
            <BackButton label="Back to the chats" onClick={() => setOpen(undefined)}>Chats{chats.length ? ` (${chats.length})` : ''}</BackButton>
            <span className="min-w-0 flex-1 truncate text-xs text-[var(--text-secondary)]">{(shownId && sessions[shownId]?.title?.trim()) || 'New chat'}</span>
            <Button size="sm" variant="ghost" onClick={() => setOpen(null)} aria-label="New chat" title="New chat"><MessageSquarePlus className="h-3.5 w-3.5" /></Button>
        </div>
        <OpenChat key={view} chatId={open} projectId={projectId}>{children}</OpenChat>
    </div>;
}

/** One chat, as Work's project chats open theirs: the store switches to it, then the window is drawn */
export function OpenChat({ chatId, projectId, children }: { chatId: string | null; projectId?: string; children: ReactNode }) {
    const [shown, setShown] = useState(false);
    useEffect(() => {
        // A new chat that has its id stays open when the place for new chats changes
        if (shown && chatId === null && useChatStore.getState().activeSessionId) return;
        let alive = true;
        void useChatStore.getState().switchSession(chatId, false, projectId).then(() => { if (alive) setShown(true); });
        return () => { alive = false; if (projectId && useChatStore.getState().draftProjectId === projectId) useChatStore.setState({ draftProjectId: undefined }); };
    }, [chatId, projectId]); // eslint-disable-line react-hooks/exhaustive-deps
    if (!shown) return <PageSkeleton variant="chat" label="Opening chat" />;
    return <div className="flex min-h-0 flex-1 flex-col">{children}</div>;
}
