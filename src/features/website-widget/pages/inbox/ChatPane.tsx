import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { ChatPersonLabel, ChatWindow, ChatWindowComposer, type ChatWindowComposerHandle, type ChatWindowMenuItem, type MentionItem } from '@cluaiz/ui/chat';
import { EmptyState, Skeleton, Spinner, toast } from '@cluaiz/ui/feedback';
import { ChevronLeft, Lock, MessageSquare, WifiOff } from '@cluaiz/ui/icon';
import { Tabs } from '@cluaiz/ui/navigation';
import type { ChatRow } from '../../data/chatRecords.ts';
import { MessageLog } from '../../data/messageLog.ts';
import type { WidgetSource } from '../../data/source.ts';
import type { SavedReply } from '../../studio/types';
import { problemText } from '../../shared/problemText.ts';
import { draftPlace, keepUnsent, type Drafts, type WriteMode } from './drafts.ts';
import { WRITING_AREA } from './inboxKeys.ts';
import { agoWords, isOnline, nameOf, pageName, whoAnswers, windowMessages } from './inboxText.ts';

const MANAGE = 'manage-saved-replies';

export interface ChatPaneProps {
    source: WidgetSource;
    row: ChatRow;
    me: string;
    myName: string;
    now: number;
    readOnly: boolean;
    drafts: Drafts;
    mode: WriteMode;
    onMode(mode: WriteMode): void;
    /** Goes up when news of this chat came */
    news: number;
    replies: readonly SavedReply[];
    onManageReplies?(): void;
    menu: ChatWindowMenuItem[];
    onHold(hold: boolean): Promise<void>;
    onSent(row: ChatRow | null): void;
    onPerson(): void;
    personOpen: boolean;
    onBack?(): void;
    writeBox: React.RefObject<ChatWindowComposerHandle | null>;
}

/** One open chat: the App's own chat window with the messages of the visitor, the AI and the team. Give it the chat's id as `key`. */
export function ChatPane({ source, row, me, myName, now, readOnly, drafts, mode, onMode, news, replies, onManageReplies, menu, onHold, onSent, onPerson, personOpen, onBack, writeBox }: ChatPaneProps) {
    const id = row.session_id, sent = useRef(onSent), left = useRef(false);
    sent.current = onSent;
    const [log] = useState(() => new MessageLog({
        read: (page, signal) => source.messages(id, page, signal),
        send: async message => {
            try { if (message.note) await source.note(id, message.text); else sent.current(await source.reply(id, message.text, message.id)); } catch (error) {
                // Another chat is open by now, so "Not sent" would be seen by nobody
                if (left.current) { keepUnsent(drafts, id, [message]); toast.error(`Your ${message.note ? 'note' : 'reply'} in the chat with ${nameOf(row).text} was not sent. ${problemText(error)}`); }
                throw error;
            }
        },
        now: source.sample ? () => now : undefined,
    }));
    const state = useSyncExternalStore(log.subscribe, log.state), [holding, setHolding] = useState(false), list = useRef<HTMLDivElement>(null);
    useEffect(() => {
        left.current = false;
        void log.start();
        return () => { left.current = true; log.stop(); keepUnsent(drafts, id, log.state().outgoing.filter(one => one.state === 'failed')); };
    }, [log]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => { if (news) void log.loadNewer(); }, [log, news]);

    const day = new Date(now).toDateString();
    const messages = useMemo(() => windowMessages(state.messages, state.outgoing, myName, now, one => void log.retry(one)), [state.messages, state.outgoing, myName, day, log]); // eslint-disable-line react-hooks/exhaustive-deps
    // A short first page may leave the list without a scroll bar, and then nothing would ask for the older ones
    useEffect(() => { const box = list.current; if (state.more && !state.olderError && box && box.scrollHeight <= box.clientHeight) void log.loadOlder(); }, [log, state.more, state.olderError, messages]);

    const { text: title, known } = nameOf(row), online = isOnline(row, now), page = row.page_url ? pageName(row.page_url) : '';
    const seen = online ? `Online${page && `, on ${page}`}` : row.last_seen_at ? `Last seen ${agoWords(row.last_seen_at, now)}${page && `, on ${page}`}` : page && `On ${page}`;
    const answers = whoAnswers(row, me, now);
    const hold = (on: boolean) => { setHolding(true); void onHold(on).finally(() => setHolding(false)); };
    const place = draftPlace(id, mode);
    const setBox = useCallback((handle: ChatWindowComposerHandle | null) => { writeBox.current = handle; }, [writeBox]);
    useEffect(() => { const draft = drafts.get(place); if (draft) writeBox.current?.setText(draft); }, [place, answers.mine, drafts, writeBox]);
    const saved = useMemo<MentionItem[]>(() => [...replies.map(reply => ({ id: reply.id, name: reply.title, kind: 'Saved reply' })), ...(onManageReplies ? [{ id: MANAGE, name: 'Edit saved replies', kind: '' }] : [])], [replies, onManageReplies]);

    const loading = state.phase === 'loading' ? <div role="status" aria-label="Loading messages" className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-lg p-lg">{['w-2/5', 'ml-auto w-1/2', 'w-1/3', 'ml-auto w-2/5'].map(width => <Skeleton key={width} className={`h-12 ${width}`} />)}</div>
        : state.phase !== 'ready' ? <div className="flex flex-1 items-center justify-center"><EmptyState icon={<WifiOff />} title={state.phase === 'unsupported' ? 'This server cannot show messages yet' : 'The messages could not be read'} description={problemText(state.error)}
            action={<Button size="sm" variant="outline" onClick={() => void log.start()}>Try again</Button>} /></div> : undefined;

    return <ChatWindow messages={messages} messageList={loading} listRef={list} onListScroll={event => { if (event.currentTarget.scrollTop < 200 && !state.olderError) void log.loadOlder(); }}
        listTop={state.loadingOlder ? <div role="status" className="flex justify-center py-xs"><Spinner size="sm" aria-label="Loading older messages" /></div>
            : state.olderError ? <div role="alert" className="flex items-center justify-center gap-sm py-xs text-sm text-[var(--text-secondary)]">Older messages could not be read.<Button size="sm" variant="outline" onClick={() => void log.loadOlder()}>Try again</Button></div> : <></>}
        modelPlacement="none" showMinimap={false} showSpeaker={false} showContext={false} showChatMenu={false}
        // The window searches the messages it has, so the search is there when it has all of them
        showSearch={state.phase === 'ready' && !state.more}
        modelStatus={<div className="flex min-w-0 items-center gap-xs">{onBack && <IconButton size="sm" aria-label="Back to the chats" onClick={onBack}><ChevronLeft /></IconButton>}
            <ChatPersonLabel title={title} named={known && Boolean(row.visitor_name?.trim())} online={online} note={seen || undefined} onClick={onPerson} clickLabel="Show details" expanded={personOpen} /></div>}
        headerEnd={!readOnly && (answers.mine ? <Button size="sm" variant="outline" disabled={holding} onClick={() => hold(false)}>Give back to AI</Button>
            : <Button size="sm" disabled={holding || answers.other} title={answers.other ? answers.text : undefined} onClick={() => hold(true)}>Take over</Button>)}
        menuItems={[...(state.more ? [{ id: 'whole', label: 'Load all, to search', onSelect: () => void (async () => { while (log.state().more && !log.state().olderError && log.state().phase === 'ready') await log.loadOlder(); })() }] : []), ...menu]}
        emptyState={<EmptyState icon={<MessageSquare />} title="No messages yet" />}
        readOnly={!answers.mine || readOnly}
        readOnlyLabel={<span className="flex flex-wrap items-center justify-center gap-sm">{answers.text}{!readOnly && !answers.other && <Button size="sm" variant="outline" disabled={holding} onClick={() => hold(true)}>Take over to reply</Button>}</span>}
        composer={answers.mine && !readOnly ? <div {...{ [WRITING_AREA]: '' }}>
            <Tabs variant="pill" size="sm" overflow={false} aria-label="What you write" className="mb-xs" value={mode} onChange={onMode} items={[{ id: 'reply', label: 'Reply' }, { id: 'note', label: 'Private note', icon: Lock }]} />
            <ChatWindowComposer key={place} composerRef={setBox} placeholderOnFocus placeholder={mode === 'note' ? 'Only your team sees this' : 'Write a reply, or / for a saved one'}
                onSend={text => { if (text.trim()) void log.send(text.trim(), mode === 'note'); }} onTextChange={text => { if (text) drafts.set(place, text); else drafts.delete(place); }}
                slashItems={mode === 'reply' ? saved : undefined} onSlashPick={item => { if (item.id === MANAGE) onManageReplies?.(); else writeBox.current?.insertText(replies.find(reply => reply.id === item.id)?.body ?? ''); }}
                textOnly showAttach={false} showEffort={false} showApproval={false} showSettings={false} showVoice={false} />
        </div> : undefined} />;
}
