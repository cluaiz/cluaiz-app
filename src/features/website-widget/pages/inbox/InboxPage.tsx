import { useEffect, useMemo, useRef, useState } from 'react';
import { IconButton } from '@cluaiz/ui/button';
import { CHAT_LIST_ROW_HEIGHT, type ChatWindowComposerHandle } from '@cluaiz/ui/chat';
import { Badge } from '@cluaiz/ui/display';
import { toast } from '@cluaiz/ui/feedback';
import { CheckSquare, RefreshCw, X } from '@cluaiz/ui/icon';
import { PageBar } from '@cluaiz/ui/layout';
import { ActionListMenu } from '@cluaiz/ui/menu';
import { Drawer, useEscape } from '@cluaiz/ui/overlay';
import { ANY_TIME, periodRange, periodText, type Period } from '@cluaiz/ui/table';
import type { ChatChange, ChatMessage, ChatRow, ChatView } from '../../data/chatRecords.ts';
import type { WidgetSource } from '../../data/source.ts';
import { AskAi } from '../../shared/AskAi';
import { NotConnected } from '../../shared/NotConnected';
import { TWO_PANES } from '../../shared/room.ts';
import { problemText } from '../../shared/problemText.ts';
import type { SavedReply } from '../../studio/types';
import { AiPanel } from './AiPanel';
import { ChatListPane } from './ChatListPane';
import { ChatPane } from './ChatPane';
import { forgetAiChats } from './aiHelp.ts';
import { chatsWithDraft, forgetDrafts, hasDraft, type Drafts } from './drafts.ts';
import { chatActions } from './chatActions.ts';
import { filterWords } from './deleteChats.ts';
import { ArchiveDialog, BlockDialog, DeleteDialog, KeysDialog, LIST_WIDTH, ListDivider, NoChat, PickedBar } from './InboxParts';
import { LabelDialog, useLabels } from './LabelParts';
import { labelChange, sameLabel } from './labels.ts';
import { EVERYTHING, SINCE, chatQuery, isNarrowed, type InboxChoice } from './inboxQuery.ts';
import { nameOf } from './inboxText.ts';
import { PersonPane } from './PersonPane';
import { SavedReplies } from './SavedReplies';
import { useChatList, useInboxKeys, useListState, useNow, useSource, useWidth } from './useInbox.ts';
import { useAiHelp } from './useAiHelp.ts';
import { useChangeMany } from './useChangeMany.ts';
import { useDeleteChats } from './useDeleteChats.ts';
import { useOpenChat } from './useOpenChat.ts';
import { usePicked } from './usePicked.ts';

export interface InboxPageProps {
    userId: string;
    userName: string;
    readOnly: boolean;
    /** Owner or admin of the organisation: only they can delete chats */
    admin: boolean;
    replies: readonly SavedReply[];
    onSaveReplies(next: SavedReply[]): void;
    /** Opens this lead in Leads */
    onOpenLead(leadId: string): void;
    onOpenInstall(): void;
    /** Open this chat, for example from a lead */
    startChatId?: string;
    /** Begin with this view, label and days, for example from a number of the Overview */
    startWith?: InboxStart;
}
export interface InboxStart { view?: ChatView; tag?: string; period?: Period }

/** The days get the name of the filter "Last message" when it has one */
function choiceOf({ view = 'all', tag, period = ANY_TIME }: InboxStart, now: number): InboxChoice {
    const since = period.kind === 'days' ? SINCE.find(one => one.days === period.days)?.id : undefined, range = since ? null : periodRange(period, now);
    return { ...EVERYTHING, view, tags: tag ? [tag] : [], since: since ?? 'any', ...(range && { period: { ...range, label: periodText(period) } }) };
}

export function InboxPage(props: InboxPageProps) {
    const source = useSource();
    return source ? <Inbox {...props} source={source} /> : <PageBar title="Inbox" />;
}

function Inbox({ source, userId, userName, readOnly, admin, replies, onSaveReplies, onOpenLead, onOpenInstall, startChatId, startWith }: InboxPageProps & { source: WidgetSource }) {
    const me = source.sampleUser ?? userId, now = useNow(source), box = useRef<HTMLDivElement>(null), width = useWidth(box), narrow = width > 0 && width < TWO_PANES, wide = width >= 1040;
    const [choice, setChoice] = useState<InboxChoice>(() => (startWith ? choiceOf(startWith, now) : EVERYTHING)), day = new Date(now).toDateString();
    const query = useMemo(() => chatQuery(choice, now), [choice, day]); // eslint-disable-line react-hooks/exhaustive-deps
    const list = useChatList(source, query), state = useListState(list);
    /** The chat whose details are open: only a click opens them, and another chat begins without them */
    const [personOf, setPersonOf] = useState<string | null>(null), [noteFocus, setNoteFocus] = useState(0);
    const picked = usePicked(state.total, query);
    const [menu, setMenu] = useState<{ row: ChatRow; x: number; y: number } | null>(null), [asking, setAsking] = useState<ChatRow | null>(null);
    /** Whose labels are being changed: one chat, or the ones that are selected */
    const [labelling, setLabelling] = useState<ChatRow | 'picked' | null>(null);
    const [help, setHelp] = useState(false), [editing, setEditing] = useState(false), [listWidth, setListWidth] = useState(LIST_WIDTH.start);
    /** On a small page the chat keeps at least as much room as the list */
    const shownWidth = width ? Math.max(LIST_WIDTH.least, Math.min(listWidth, Math.floor(width * LIST_WIDTH.share))) : listWidth;
    const searchBox = useRef<HTMLInputElement>(null), writeBox = useRef<ChatWindowComposerHandle | null>(null), scroller = useRef<HTMLDivElement>(null), drafts = useRef<Drafts>(new Map()).current;
    /** Deleted on the server, by this page or by somebody else. The newest one is called, because deleting many takes a while */
    const onDeleted = useRef<(ids: string[]) => void>(() => {});
    const { open, openId, setOpened, readAgain, refresh, live, news, counts, apply, change, drop, hold } = useOpenChat(source, list, now, scroller, onDeleted);
    const ai = useAiHelp(open, writeBox, drafts), person = open !== null && personOf === open.session_id && !ai.open, setPerson = (on: boolean) => { if (on) ai.close(); setPersonOf(on && open ? open.session_id : null); };
    /** The button that was pressed is gone, so the keys go on in the list. A question keeps the focus while it fades away. */
    const keysToList = (tries = 12) => setTimeout(() => {
        if (document.activeElement === document.body) scroller.current?.querySelector<HTMLElement>('[data-chat-row][tabindex="0"]')?.focus({ preventScroll: true });
        else if (tries && document.activeElement?.closest('[role="alertdialog"], [role="dialog"]')) keysToList(tries - 1);
    }, 150);
    const deleting = useDeleteChats({
        source, admin, onGone: ids => onDeleted.current(ids), onReadAgain: () => { list.start(); refresh(); },
        known: () => [...(openId.current ? [openId.current] : []), ...chatsWithDraft(drafts)],
        onEnd: selected => {
            if (selected) picked.end();
            keysToList();
        },
    });
    const many = useChangeMany({
        source, apply, onReadAgain: () => { list.start(); refresh(); }, onEnd: () => { picked.end(); keysToList(); },
        before: id => { const row = picked.row(id); return row && list.latest(row); },
        // They stand in their old places again. A few are read one by one, so that the list stays where it is
        onBack: ids => { if (ids.length > 50) list.start(); else for (const id of ids) void readAgain(id); },
    });
    const busy = deleting.busy ?? many.busy;
    // Before anything else that Escape does, such as leaving the page on a phone
    useEscape(picked.on || busy !== null, () => { if (busy === null) { picked.end(); keysToList(); } });
    onDeleted.current = ids => {
        if (!ids.length) return;
        const name = open && !deleting.isMine(open.session_id) ? nameOf(open).text : null, covers = (row: ChatRow | null) => row !== null && ids.includes(row.session_id);
        for (const id of ids) forgetDrafts(drafts, id);
        forgetAiChats(ids);
        ai.forget(ids);
        picked.forget(ids);
        if (menu && covers(menu.row)) setMenu(null);
        if (covers(asking)) setAsking(null);
        if (labelling !== 'picked' && covers(labelling)) setLabelling(null);
        if (drop(ids) && name) toast.info(`The chat with ${name} was deleted by somebody of your team.`);
    };
    /** The messages of the open chat, for the AI */
    const talk = useRef<readonly ChatMessage[]>([]);
    const labelled = labelling && labelling !== 'picked' ? list.latest(labelling) : null, labels = useLabels(counts.tag ?? {}, [...(open?.tags ?? []), ...(labelled?.tags ?? [])]);
    const changeOne = (row: ChatRow, wanted: ChatChange, quiet?: boolean) => change({ ids: [row.session_id] }, id => id === row.session_id, wanted, quiet);

    /** On a phone the list goes away while a chat is open: the row and the place to come back to */
    const left = useRef<{ id: string; top: number } | null>(null);
    const show = (row: ChatRow) => {
        if (narrow) left.current = { id: row.session_id, top: scroller.current?.scrollTop ?? 0 };
        setOpened(row);
        setPersonOf(null);
        // On a small page the panel would lie over the chat that was just opened
        if (!wide) ai.close();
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
        if (!await changeOne(row, { archived })) return;
        if (undo) { void readAgain(row.session_id); return; }
        toast.success(`${nameOf(row).text} ${archived ? 'is archived' : 'is back in the Inbox'}.`, { action: { label: 'Undo', variant: 'secondary', onClick: () => void archive(row, !archived, true) } });
    };
    /** It is said and can be taken back */
    const block = async (row: ChatRow, blocked: boolean, undo = false) => {
        if (!await changeOne(row, { blocked })) return;
        if (undo) { void readAgain(row.session_id); return; }
        toast.success(`${nameOf(row).text} ${blocked ? 'is blocked' : 'can write again'}.`, { action: { label: 'Undo', variant: 'secondary', onClick: () => void block(row, !blocked, true) } });
    };
    const act = (row: ChatRow, id: string) => {
        const action = chatActions(row, { deleteOff: deleting.off }).find(one => one.id === id);
        if (id === 'select') picked.start(false, [row]);
        else if (id === 'delete') deleting.ask({ ids: [row.session_id] }, false, nameOf(row).text);
        else if (id === 'label') setLabelling(row);
        else if (id === 'block') { if (row.blocked_at === null) setAsking(row); else void block(row, false); }
        else if (id === 'archive') void archive(row, row.archived_at === null);
        else if (action?.change) void changeOne(row, action.change);
    };
    const step = (by: number) => {
        const at = openId.current ? list.indexOf(openId.current) : -1, row = list.row(at < 0 ? 0 : at + by);
        if (!row) return;
        show(row);
        const view = scroller.current, top = (at < 0 ? 0 : at + by) * CHAT_LIST_ROW_HEIGHT;
        if (view && (top < view.scrollTop || top + CHAT_LIST_ROW_HEIGHT > view.scrollTop + view.clientHeight)) view.scrollTo({ top: top - view.clientHeight / 2 });
    };
    const writeReply = () => { if (open?.mode === 'human' && open.assignee_user_id === me) requestAnimationFrame(() => writeBox.current?.focus()); };
    const writeNote = () => { if (open && !readOnly) { setPerson(true); setNoteFocus(one => one + 1); } };
    useInboxKeys({ next: () => step(1), before: () => step(-1), reply: writeReply, note: writeNote, archive: () => { if (open && !readOnly) act(open, 'archive'); },
        search: () => searchBox.current?.focus(), help: () => setHelp(true) },
        () => openId.current !== null && hasDraft(drafts, openId.current));

    const changePicked = (wanted: ChatChange) => {
        if (picked.target) void many.run(picked.target, wanted, picked.count);
    };
    const archivePicked = () => { if (picked.target && picked.all) many.ask(picked.target); else changePicked({ archived: choice.view !== 'archived' }); };
    const deletePicked = () => {
        if (!picked.target) return;
        const one = 'ids' in picked.target && picked.target.ids.length === 1 ? picked.row(picked.target.ids[0]) : undefined;
        deleting.ask(picked.target, true, one && nameOf(one).text);
    };
    const toggleLabel = (label: string) => {
        if (labelling === 'picked') { changePicked({ add_tags: [label] }); setLabelling(null); }
        else if (labelled) void changeOne(labelled, labelChange(labelled.tags, label));
    };
    /** Off every chat of the team: the three views together hold them all */
    const deleteLabel = async (tags: string[]) => {
        const filters = [{ field: 'tags', op: 'in' as const, values: tags }];
        for (const view of ['all', 'archived', 'blocked'] as const) if (!await change({ matching: { view, filters, search: '' }, except: [] }, () => view === 'all', { remove_tags: tags })) return;
        setChoice(old => ({ ...old, tags: old.tags.filter(tag => !tags.some(one => sameLabel(one, tag))) }));
    };
    const pick = (next: InboxChoice) => { setChoice(next); picked.end(); };
    const missing = (state.phase === 'unsupported' || state.phase === 'error') && choice.view === 'all' && !isNarrowed(choice), showList = !narrow || !open, showChat = !narrow || open !== null;
    const details = open && <PersonPane key={open.session_id} source={source} row={open} me={me} now={now} news={news} drafts={drafts} noteFocus={noteFocus} readOnly={readOnly} onChange={wanted => void changeOne(open, wanted)} onLabel={() => setLabelling(open)} onOpenLead={onOpenLead} />;
    const helper = open && ai.open && <AiPanel key={open.session_id} row={open} talk={talk} talking={ai.talking} onTalkStart={ai.talkStarted} onCalling={ai.setCalling} onDraft={ai.draft} placeOf={ai.placeOf} onShowReply={wide ? undefined : () => { ai.close(); requestAnimationFrame(() => writeBox.current?.focus()); }} />;
    return <>
        {showList && <PageBar title="Inbox" actions={<>{!missing && <>
            {source.sample && <Badge size="sm" tone="warning">Sample data</Badge>}
            {!live && <IconButton size="sm" iconSize={16} aria-label="Look for new messages" title="Look for new messages. This server does not send news by itself." onClick={refresh}><RefreshCw /></IconButton>}
            {!readOnly && <IconButton size="sm" iconSize={16} aria-label="Select chats" disabled={busy !== null} active={picked.on} onClick={() => (picked.on ? picked.end() : picked.start(false))}><CheckSquare /></IconButton>}</>}<AskAi /></>} />}
        <div ref={box} className="flex min-h-0 min-w-0 flex-1">
            {missing ? <NotConnected what="Chats" failed={state.phase === 'error'} error={state.error} onAgain={() => list.start()} onOpenInstall={onOpenInstall} /> : <>
                {showList && <section aria-label="Chats" className={`flex min-h-0 min-w-0 flex-col bg-[var(--bg-secondary)] ${narrow ? 'flex-1' : 'shrink-0'}`} style={narrow ? undefined : { width: shownWidth }}>
                    <ChatListPane source={source} list={list} choice={choice} onChoice={pick} counts={counts} labels={labels} me={me} now={now} openId={open?.session_id ?? null} onOpen={!picked.on ? show : busy ? () => {} : picked.toggle} onMenu={readOnly || picked.on ? undefined : (row, at) => setMenu({ row, ...at })}
                        onSlide={readOnly || picked.on ? undefined : (row, id) => { if (id === 'delete') deleting.one(row); else act(list.latest(row), id); }} canDelete={deleting.off === ''}
                        onOpenInstall={onOpenInstall} isSelected={picked.has} searchBox={searchBox} scroller={scroller} />
                    {(picked.on || busy) && <PickedBar picked={picked} total={state.total} archived={choice.view === 'archived'} deleteOff={deleting.off} busy={busy} onChange={changePicked} onArchive={archivePicked} onLabel={() => setLabelling('picked')} onDelete={deletePicked} />}
                </section>}
                {!narrow && <ListDivider width={shownWidth} onWidth={setListWidth} />}
                {showChat && <section aria-label="Chat" className="min-h-0 min-w-0 flex-1">
                    {open ? <ChatPane key={open.session_id} source={source} row={open} me={me} myName={userName} now={now} readOnly={readOnly} drafts={drafts} news={news} replies={replies}
                        onManageReplies={readOnly ? undefined : () => setEditing(true)} onHold={async on => { if (await hold(on) && on) requestAnimationFrame(() => writeBox.current?.focus()); }} onPerson={() => setPerson(!person)} personOpen={person} onBack={narrow ? () => { setOpened(null); setPersonOf(null); } : undefined} writeBox={writeBox} help={ai.help} talk={talk}
                        onSent={row => { if (row) list.put(row); else void readAgain(open.session_id); }}
                        menu={readOnly ? [] : chatActions(open, { deleteOff: deleting.off }).map(({ id, label, icon: Icon, danger, disabled, hint }) => ({ id, label, danger, disabled, hint, icon: Icon && <Icon size={14} />, onSelect: () => act(open, id) }))} />
                        : state.phase === 'ready' && state.count > 0 && <NoChat waiting={counts.view?.needs_person ?? 0} onShow={() => pick({ ...EVERYTHING, view: 'needs_person' })} />}
                </section>}
                {open && (wide ? person && <aside aria-label="Details" className="flex w-[300px] shrink-0 flex-col border-l border-[var(--border-color)]">
                    <div className="flex h-[var(--control-h-lg)] shrink-0 items-center justify-between gap-sm border-b border-[var(--border-color)] pl-md pr-sm"><h2 className="m-0 text-sm font-semibold text-[var(--text-primary)]">Details</h2>
                        <IconButton size="sm" iconSize={16} aria-label="Close the details" onClick={() => setPerson(false)}><X /></IconButton></div>
                    <div className="min-h-0 flex-1 overflow-y-auto">{details}</div></aside>
                    : <Drawer open={person} onClose={() => setPerson(false)} title="Details" size="sm">{details}</Drawer>)}
                {helper && (wide ? <aside aria-label="Reply with AI" className="flex w-[340px] shrink-0 flex-col border-l border-[var(--border-color)]">
                    <div className="flex h-[var(--control-h-lg)] shrink-0 items-center justify-between gap-sm border-b border-[var(--border-color)] pl-md pr-sm"><h2 className="m-0 text-sm font-semibold text-[var(--text-primary)]">Reply with AI</h2>
                        <IconButton size="sm" iconSize={16} aria-label="Close the chat with the AI" onClick={ai.close}><X /></IconButton></div>
                    <div className="flex min-h-0 flex-1 flex-col">{helper}</div></aside>
                    : <Drawer open onClose={ai.close} title="Reply with AI" size="md"><div className="flex h-full min-h-0 flex-col">{helper}</div></Drawer>)}
            </>}
        </div>
        {menu && <ActionListMenu isOpen x={menu.x} y={menu.y} showClose={false} title={nameOf(menu.row).text} actions={chatActions(list.latest(menu.row), { inList: true, deleteOff: deleting.off })} onAction={id => act(list.latest(menu.row), id)} onClose={() => setMenu(null)} />}
        <LabelDialog open={labelling !== null} labels={labels} active={labelled?.tags ?? []} onToggle={toggleLabel} onDelete={tags => void deleteLabel(tags)} onClose={() => setLabelling(null)} />
        <BlockDialog name={asking && nameOf(asking).text} onBlock={() => { if (asking) void block(asking, true); }} onClose={() => setAsking(null)} />
        <ArchiveDialog question={many.question} filter={filterWords(choice)} archived={choice.view === 'archived'} onConfirm={() => many.confirm({ archived: choice.view !== 'archived' })} onClose={many.close} />
        <DeleteDialog question={deleting.question} filter={filterWords(choice)} onConfirm={deleting.confirm} onClose={deleting.close} />
        <KeysDialog open={help} onClose={() => setHelp(false)} />
        <SavedReplies open={editing} replies={replies} onSave={onSaveReplies} onClose={() => setEditing(false)} />
    </>;
}
