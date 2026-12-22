import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, MessageSquarePlus } from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { Tabs } from '@cluaiz/ui/navigation';
import { useChatStore } from '../../../store/chat/useChatStore';
import { ChatWorkspace } from '../../chat/components/ChatWorkspace';
import { SwipeableChatCard } from '../../../components/layout/SwipeableChatCard';
import { mapSessionsToSidebarChats } from '../../../components/layout/sidebarChatGrouping';

/** What "Ask the chat" hands over: a card of text (a step and its file) for the message box */
export interface ChatContext { name: string; text: string }

/** `undefined`: the list of chats; `null`: a new chat; an id: that chat */
type Open = string | null | undefined;

/**
 * The Chat tab beside the nodes in the editor's sidebar: this home's chats (the project's, or Personal ones), the App's
 * own chat window for the open one, and a new chat. With one chat or none it opens straight into it. "Ask the chat"
 * on a card opens a chat here and puts the card into its message box. The chats this automation's ask and agent steps
 * keep (`session`; the Engine marks them with the automation) are the same chats, picked out by a filter.
 */
export function FlowChats({ projectId, root, automation, context, onContextTaken }: {
    projectId?: string; root?: string;
    /** The open automation's name: its steps' chats carry it (`app.automation`) */
    automation?: string;
    context: ChatContext | null; onContextTaken: () => void;
}) {
    const sessions = useChatStore(state => state.sessions);
    const hydrated = useChatStore(state => state.isHydrated);
    const [only, setOnly] = useState<'all' | 'automation'>('all');
    const home = useMemo(() => Object.entries(sessions).filter(([, chat]) => !chat.archived && !chat.extensionId && (chat.engineProjectId ?? undefined) === projectId), [sessions, projectId]);
    const ownCount = home.filter(([, chat]) => automation && chat.automation === automation).length;
    const chats = useMemo(() => {
        const mine = Object.fromEntries(only === 'automation' ? home.filter(([, chat]) => automation && chat.automation === automation) : home);
        return mapSessionsToSidebarChats(mine).sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
    }, [home, only, automation]);
    const [open, setOpenState] = useState<Open>(undefined);
    /** Each pick draws the chat window anew; a new chat that gets its id with its first message keeps its window */
    const [view, setView] = useState(0);
    const setOpen = (next: Open) => { setOpenState(next); setView(count => count + 1); };
    const active = useChatStore(state => state.activeSessionId);
    const decided = useRef(false);
    // The first time the chats are known: one chat or none opens straight into it, more show the list
    useEffect(() => {
        if (!hydrated || decided.current) return;
        decided.current = true;
        if (chats.length <= 1) setOpen(chats[0]?.id ?? null);
    }, [hydrated, chats]);
    // A card to ask about goes to the open chat; from the list, to the latest chat (a new one when there is none)
    useEffect(() => { if (context && open === undefined && decided.current) setOpen(chats[0]?.id ?? null); }, [context, open, chats]); // eslint-disable-line react-hooks/exhaustive-deps
    const shownId = open ?? active;

    if (!hydrated) return <PageSkeleton variant="list" count={6} label="Loading automation chats" />;
    if (open === undefined) return <div className="flex min-h-0 flex-1 flex-col" aria-label="Chats">
        {automation && <Tabs<'all' | 'automation'> variant="segment" size="sm" aria-label="Which chats" value={only} onChange={setOnly} className="mx-md mt-sm"
            items={[{ id: 'all', label: 'All chats' }, { id: 'automation', label: `This automation (${ownCount})` }]} />}
        <div className="flex items-center justify-between gap-sm px-md py-sm">
            <span className="text-xs text-[var(--text-muted)]">{chats.length} chat{chats.length === 1 ? '' : 's'}</span>
            <Button size="sm" variant="outline" onClick={() => setOpen(null)}><MessageSquarePlus className="h-3.5 w-3.5" />New chat</Button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-sm pb-sm space-y-0.5">
            {chats.map(chat => <SwipeableChatCard key={chat.id} chat={chat} isSelected={false} selectMode={false} isStreaming={false} selectedIds={new Set()}
                onSelectChat={() => setOpen(chat.id)} onToggleSelect={() => undefined} onContextMenu={event => event.preventDefault()}
                onDeleteChat={id => void useChatStore.getState().deleteSession(id)}
                onToggleArchive={id => useChatStore.getState().updateSession(id, session => ({ ...session, archived: !session.archived }))}
                onTogglePin={id => useChatStore.getState().updateSession(id, session => ({ ...session, pinned: !session.pinned, pinnedAt: session.pinned ? undefined : Date.now() }))} />)}
        </div>
    </div>;
    return <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-sm border-b border-[var(--border-color)] px-sm py-1">
            <Button size="sm" variant="ghost" onClick={() => setOpen(undefined)} aria-label="All chats"><ArrowLeft className="h-3.5 w-3.5" />Chats{chats.length ? ` (${chats.length})` : ''}</Button>
            <span className="min-w-0 flex-1 truncate text-xs text-[var(--text-secondary)]">{(shownId && chats.find(chat => chat.id === shownId)?.name) || 'New chat'}</span>
            <Button size="sm" variant="ghost" onClick={() => setOpen(null)} aria-label="New chat" title="New chat"><MessageSquarePlus className="h-3.5 w-3.5" /></Button>
        </div>
        <OpenChat key={view} chatId={open} projectId={projectId} root={root} context={context} onContextTaken={onContextTaken} />
    </div>;
}

/** One chat of the home, as Work's project chats open theirs: the store switches to it, then the window draws it */
function OpenChat({ chatId, projectId, root, context, onContextTaken }: {
    chatId: string | null; projectId?: string; root?: string; context: ChatContext | null; onContextTaken: () => void;
}) {
    const [shown, setShown] = useState(false);
    useEffect(() => {
        let alive = true;
        void useChatStore.getState().switchSession(chatId, false, projectId).then(() => { if (alive) setShown(true); });
        return () => { alive = false; if (projectId && useChatStore.getState().draftProjectId === projectId) useChatStore.setState({ draftProjectId: undefined }); };
    }, [chatId, projectId]);
    // The window's message box listens for cards once drawn (its effects ran before this one)
    useEffect(() => {
        if (!shown || !context) return;
        document.dispatchEvent(new CustomEvent('insert-chat-context', { detail: context }));
        onContextTaken();
    }, [shown, context, onContextTaken]);
    if (!shown) return <PageSkeleton variant="chat" label="Opening chat" />;
    return <div className="flex min-h-0 flex-1 flex-col"><ChatWorkspace projectChat={Boolean(projectId)} projectRoot={root} /></div>;
}
