import { useEffect, useMemo, useRef, useState } from 'react';
import { IconButton } from '@cluaiz/ui/button';
import { CHAT_LIST_ROW_HEIGHT, type ChatWindowComposerHandle } from '@cluaiz/ui/chat';
import { Badge } from '@cluaiz/ui/display';
import { toast } from '@cluaiz/ui/feedback';
import { CheckSquare, RefreshCw } from '@cluaiz/ui/icon';
import { PageBar } from '@cluaiz/ui/layout';
import { ActionListMenu } from '@cluaiz/ui/menu';
import { Drawer } from '@cluaiz/ui/overlay';
import type { ChatChange, ChatRow } from '../../data/chatRecords.ts';
import type { WidgetSource } from '../../data/source.ts';
import { AskAi } from '../../shared/AskAi';
import { NotConnected } from '../../shared/NotConnected';
import { TWO_PANES } from '../../shared/room.ts';
import { problemText } from '../../shared/problemText.ts';
import type { SavedReply } from '../../studio/types';
import { ChatListPane } from './ChatListPane';
import { ChatPane } from './ChatPane';
import { hasDraft, type Drafts, type WriteMode } from './drafts.ts';
import { chatActions } from './chatActions.ts';
import { BlockDialog, KeysDialog, LIST_WIDTH, ListDivider, NoChat, PickedBar } from './InboxParts';
import { EVERYTHING, chatQuery, isNarrowed, type InboxChoice } from './inboxQuery.ts';
import { nameOf } from './inboxText.ts';
import { PersonPane } from './PersonPane';
import { SavedReplies } from './SavedReplies';
import { useChatList, useInboxKeys, useListState, useNow, useSource, useWidth } from './useInbox.ts';
import { useOpenChat } from './useOpenChat.ts';
import { usePicked } from './usePicked.ts';

export interface InboxPageProps {
    userId: string;
    userName: string;
    readOnly: boolean;
    replies: readonly SavedReply[];
    onSaveReplies(next: SavedReply[]): void;
    /** Opens this lead in Leads */
    onOpenLead(leadId: string): void;
    onOpenInstall(): void;
    /** Open this chat, for example from a lead */
    startChatId?: string;
}

export function InboxPage(props: InboxPageProps) {
    const source = useSource();
    return source ? <Inbox {...props} source={source} /> : <PageBar title="Inbox" />;
}

function Inbox({ source, userId, userName, readOnly, replies, onSaveReplies, onOpenLead, onOpenInstall, startChatId }: InboxPageProps & { source: WidgetSource }) {
    const me = source.sampleUser ?? userId, now = useNow(source), box = useRef<HTMLDivElement>(null), width = useWidth(box), narrow = width > 0 && width < TWO_PANES, wide = width >= 1040;
    const [choice, setChoice] = useState<InboxChoice>(EVERYTHING), day = new Date(now).toDateString();
    const query = useMemo(() => chatQuery(choice, now), [choice, day]); // eslint-disable-line react-hooks/exhaustive-deps
    const list = useChatList(source, query), state = useListState(list);
    const [personAsked, setPerson] = useState<boolean | null>(null), [mode, setMode] = useState<WriteMode>('reply');
    /** On a wide page the details are open until they are closed by hand */
    const person = personAsked ?? wide;
    const picked = usePicked(state.total, query);
    const [menu, setMenu] = useState<{ row: ChatRow; x: number; y: number } | null>(null), [asking, setAsking] = useState<ChatRow | null>(null);
    const [help, setHelp] = useState(false), [editing, setEditing] = useState(false), [listWidth, setListWidth] = useState(LIST_WIDTH.start);
    /** On a small page the chat keeps at least as much room as the list */
    const shownWidth = width ? Math.max(LIST_WIDTH.least, Math.min(listWidth, Math.floor(width * LIST_WIDTH.share))) : listWidth;
    const searchBox = useRef<HTMLInputElement>(null), writeBox = useRef<ChatWindowComposerHandle | null>(null), scroller = useRef<HTMLDivElement>(null), drafts = useRef<Drafts>(new Map()).current;
    const { open, openId, setOpened, readAgain, refresh, live, news, counts, change, hold } = useOpenChat(source, list, now, scroller);
    const changeOne = (row: ChatRow, wanted: ChatChange, quiet?: boolean) => change({ ids: [row.session_id] }, id => id === row.session_id, wanted, quiet);

    /** On a phone the list goes away while a chat is open: the row and the place to come back to */
    const left = useRef<{ id: string; top: number } | null>(null);
    const show = (row: ChatRow) => {
        if (narrow) left.current = { id: row.session_id, top: scroller.current?.scrollTop ?? 0 };
        setOpened(row);
        setMode('reply');
        if (row.unread_operator_count && !readOnly) void changeOne(row, { read: true }, true);
    };
    const asked = useRef<string | undefined>(undefined);
    useEffect(() => {
        if (startChatId && asked.current !== startChatId) {
            asked.current = startChatId;
            source.chat(startChatId).then(show, error => toast.error(problemText(error)));
        // On a wide page the last chat is open at the start; on a phone the list is what is wanted. Only opening by hand marks it as read.
        } else if (!startChatId && asked.current === undefined && state.phase === 'ready' && width > 0) {
            asked.current = '';
            const first = list.row(0);
            if (first && !narrow && !openId.current) setOpened(first);
        }
    }, [startChatId, source, state.phase, width]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        const from = left.current, view = scroller.current;
        if (open || !from || !view) return;
        left.current = null;
        const top = list.indexOf(from.id) * CHAT_LIST_ROW_HEIGHT, seen = top >= from.top && top + CHAT_LIST_ROW_HEIGHT <= from.top + view.clientHeight;
        view.scrollTop = seen || top < 0 ? from.top : top - view.clientHeight / 2;
        // The row is drawn after the list has seen where it stands
        let tries = 0, frame = requestAnimationFrame(function find() {
            const row = view.querySelector<HTMLElement>(`[data-chat-row="${CSS.escape(from.id)}"]`);
            if (row) row.focus({ preventScroll: true });
            else if (++tries < 10) frame = requestAnimationFrame(find);
            // The chat came from a lead, or has left this view
            else view.querySelector<HTMLElement>('[data-chat-row]')?.focus({ preventScroll: true });
        });
        return () => cancelAnimationFrame(frame);
    }, [open === null]); // eslint-disable-line react-hooks/exhaustive-deps

    /** An archived chat goes out of the list, also by one key: it is said, and can be taken back */
    const archive = async (row: ChatRow, archived: boolean, undo = false) => {
        if (!await changeOne(row, { archived }) || undo) return;
        toast.success(`${nameOf(row).text} ${archived ? 'is archived' : 'is back in the Inbox'}.`, { action: { label: 'Undo', variant: 'secondary', onClick: () => void archive(row, !archived, true) } });
    };
    const act = (row: ChatRow, id: string) => {
        const action = chatActions(row).find(one => one.id === id);
        if (id === 'block' && row.blocked_at === null) setAsking(row);
        else if (id === 'archive') void archive(row, row.archived_at === null);
        else if (action) void changeOne(row, action.change);
    };
    const step = (by: number) => {
        const at = openId.current ? list.indexOf(openId.current) : -1, row = list.row(at < 0 ? 0 : at + by);
        if (!row) return;
        show(row);
        const view = scroller.current, top = (at < 0 ? 0 : at + by) * CHAT_LIST_ROW_HEIGHT;
        if (view && (top < view.scrollTop || top + CHAT_LIST_ROW_HEIGHT > view.scrollTop + view.clientHeight)) view.scrollTo({ top: top - view.clientHeight / 2 });
    };
    /** The focus goes to the box with the mode, so the next letter is a word of the message */
    const writeAs = (next: WriteMode) => { setMode(next); requestAnimationFrame(() => writeBox.current?.focus()); };
    const write = (next: WriteMode) => { if (open?.mode === 'human' && open.assignee_user_id === me) writeAs(next); };
    useInboxKeys({ next: () => step(1), before: () => step(-1), reply: () => write('reply'), note: () => write('note'), archive: () => { if (open && !readOnly) act(open, 'archive'); },
        search: () => searchBox.current?.focus(), help: () => setHelp(true) },
        () => openId.current !== null && hasDraft(drafts, openId.current));

    const changePicked = (wanted: ChatChange) => {
        if (picked.target && picked.has) void change(picked.target, picked.has, wanted);
        picked.end();
    };
    const pick = (next: InboxChoice) => { setChoice(next); picked.end(); };
    const missing = (state.phase === 'unsupported' || state.phase === 'error') && choice.view === 'all' && !isNarrowed(choice), showList = !narrow || !open, showChat = !narrow || open !== null;
    const details = open && <PersonPane key={open.session_id} source={source} row={open} now={now} knownTags={Object.keys(counts.tag ?? {})} readOnly={readOnly} onChange={wanted => void changeOne(open, wanted)} onOpenLead={onOpenLead} />;
    return <>
        {showList && <PageBar title="Inbox" actions={<>{!missing && <>
            {source.sample && <Badge size="sm" tone="warning">Sample data</Badge>}
            {!live && <IconButton size="sm" aria-label="Look for new messages" title="Look for new messages. This server does not send news by itself." onClick={refresh}><RefreshCw /></IconButton>}
            {!readOnly && <IconButton size="sm" aria-label="Select chats" active={picked.on} onClick={() => (picked.on ? picked.end() : picked.start(false))}><CheckSquare /></IconButton>}</>}<AskAi /></>} />}
        <div ref={box} className="flex min-h-0 min-w-0 flex-1">
            {missing ? <NotConnected what="Chats" failed={state.phase === 'error'} error={state.error} onAgain={() => list.start()} onOpenInstall={onOpenInstall} /> : <>
                {showList && <section aria-label="Chats" className={`flex min-h-0 min-w-0 flex-col ${narrow ? 'flex-1' : 'shrink-0'}`} style={narrow ? undefined : { width: shownWidth }}>
                    <ChatListPane list={list} choice={choice} onChoice={pick} counts={counts} me={me} now={now} openId={open?.session_id ?? null} onOpen={picked.on ? picked.toggle : show} onMenu={readOnly || picked.on ? undefined : (row, at) => setMenu({ row, ...at })}
                        onOpenInstall={onOpenInstall} isSelected={picked.has} searchBox={searchBox} scroller={scroller} />
                    {picked.on && <PickedBar picked={picked} total={state.total} archived={choice.view === 'archived'} onChange={changePicked} />}
                </section>}
                {!narrow && <ListDivider width={shownWidth} onWidth={setListWidth} />}
                {showChat && <section aria-label="Chat" className="min-h-0 min-w-0 flex-1">
                    {open ? <ChatPane key={open.session_id} source={source} row={open} me={me} myName={userName} now={now} readOnly={readOnly} drafts={drafts} mode={mode} onMode={writeAs} news={news} replies={replies}
                        onManageReplies={readOnly ? undefined : () => setEditing(true)} onHold={async on => { if (await hold(on) && on) requestAnimationFrame(() => writeBox.current?.focus()); }} onPerson={() => setPerson(!person)} personOpen={person} onBack={narrow ? () => { setOpened(null); setPerson(null); } : undefined} writeBox={writeBox}
                        onSent={row => { if (row) list.put(row); else void readAgain(open.session_id); }}
                        menu={readOnly ? [] : chatActions(open).map(({ id, label, icon: Icon, danger }) => ({ id, label, danger, icon: Icon && <Icon size={14} />, onSelect: () => act(open, id) }))} />
                        : state.phase === 'ready' && state.count > 0 && <NoChat waiting={counts.view?.needs_person ?? 0} onShow={() => pick({ ...EVERYTHING, view: 'needs_person' })} />}
                </section>}
                {open && (wide ? person && <aside aria-label="Details" className="w-[300px] shrink-0 overflow-y-auto border-l border-[var(--border-color)]">{details}</aside>
                    : <Drawer open={person} onClose={() => setPerson(false)} title="Details" size="sm">{details}</Drawer>)}
            </>}
        </div>
        {menu && <ActionListMenu isOpen x={menu.x} y={menu.y} showClose={false} title={nameOf(menu.row).text} actions={chatActions(list.latest(menu.row))} onAction={id => act(list.latest(menu.row), id)} onClose={() => setMenu(null)} />}
        <BlockDialog name={asking && nameOf(asking).text} onBlock={() => { if (asking) void changeOne(asking, { blocked: true }); }} onClose={() => setAsking(null)} />
        <KeysDialog open={help} onClose={() => setHelp(false)} />
        <SavedReplies open={editing} replies={replies} onSave={onSaveReplies} onClose={() => setEditing(false)} />
    </>;
}
