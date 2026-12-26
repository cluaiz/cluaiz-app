import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ChatWindow } from '@cluaiz/ui/chat';
import { EmptyState, Skeleton, Spinner } from '@cluaiz/ui/feedback';
import { MessageSquare, WifiOff } from '@cluaiz/ui/icon/lucide';
import { MessageLog } from '../../data/messageLog.ts';
import type { WidgetSource } from '../../data/source.ts';
import { problemText } from '../../shared/problemText.ts';
import { windowMessages } from '../inbox/inboxText.ts';

const NOTHING = () => undefined;

/** The chat of a lead, to read. Answers are written in the Inbox, so there is one place that writes to the visitor. Give it the chat's id as `key`. */
export function LeadChat({ source, sessionId, now, round, onOpenChat }: { source: WidgetSource; sessionId: string; now: number; /** Goes up when news came */ round: number; onOpenChat?: (sessionId: string) => void }) {
    const [log] = useState(() => new MessageLog({ read: (page, signal) => source.messages(sessionId, page, signal), send: async () => undefined }));
    const state = useSyncExternalStore(log.subscribe, log.state), list = useRef<HTMLDivElement>(null), first = useRef(round), day = new Date(now).toDateString();
    useEffect(() => { void log.start(); return () => log.stop(); }, [log]);
    useEffect(() => { if (round !== first.current) void log.loadNewer(); }, [log, round]);
    const messages = useMemo(() => windowMessages(state.messages, [], '', now, NOTHING), [state.messages, day]); // eslint-disable-line react-hooks/exhaustive-deps
    // A short first page has no scroll bar, and then nothing would ask for the older ones
    useEffect(() => { const box = list.current; if (state.more && !state.olderError && box && box.scrollHeight <= box.clientHeight) void log.loadOlder(); }, [log, state.more, state.olderError, messages]);
    const waiting = state.phase === 'loading' ? <div role="status" aria-label="Loading messages" className="flex w-full flex-1 flex-col gap-lg p-md">{['w-3/5', 'ml-auto w-2/3', 'w-1/2'].map(width => <Skeleton key={width} className={`h-12 ${width}`} />)}</div>
        : state.phase !== 'ready' ? <div className="flex flex-1 items-center justify-center"><EmptyState icon={<WifiOff />} title={state.phase === 'unsupported' ? 'This server cannot show messages yet' : 'The messages could not be read'} description={problemText(state.error)}
            action={<Button size="sm" variant="outline" onClick={() => void log.start()}>Try again</Button>} /></div> : undefined;
    return <ChatWindow showHeader={false} messages={messages} messageList={waiting} listRef={list} onListScroll={event => { if (event.currentTarget.scrollTop < 200 && !state.olderError) void log.loadOlder(); }}
        listTop={state.loadingOlder ? <div role="status" className="flex justify-center py-xs"><Spinner size="sm" aria-label="Loading older messages" /></div>
            : state.olderError ? <div role="alert" className="flex items-center justify-center gap-sm py-xs text-sm text-[var(--text-secondary)]">Older messages could not be read.<Button size="sm" variant="outline" onClick={() => void log.loadOlder()}>Try again</Button></div> : <></>}
        modelPlacement="none" showMinimap={false} showSpeaker={false} showContext={false} showChatMenu={false} emptyState={<EmptyState icon={<MessageSquare />} title="No messages yet" />}
        readOnly readOnlyLabel={onOpenChat && <Button size="sm" variant="outline" onClick={() => onOpenChat(sessionId)}><MessageSquare size={14} aria-hidden="true" />Open in Inbox</Button>} />;
}
