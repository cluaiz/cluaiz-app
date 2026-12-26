import { useRef, useState, type RefObject } from 'react';
import { toast } from '@cluaiz/ui/feedback';
import { changedChat } from '../../data/chatChanges.ts';
import type { ChatChange, ChatRow } from '../../data/chatRecords.ts';
import type { ChangeResult, Target } from '../../data/page.ts';
import { CHAT_DELETED, isNotThere, type WidgetSource } from '../../data/source.ts';
import { problemText } from '../../shared/problemText.ts';
import { useCounts, useNews, type useChatList } from './useInbox.ts';

/** Which chat is open, and everything that changes a chat: news of the server, what the team does, taking over */
export function useOpenChat(source: WidgetSource, list: ReturnType<typeof useChatList>, now: number, scroller: RefObject<HTMLDivElement | null>, onDeleted: { current: (ids: string[]) => void }) {
    const [opened, setOpened] = useState<ChatRow | null>(null), openId = useRef<string | null>(null);
    const [round, setRound] = useState(0), [news, setNews] = useState(0), counts = useCounts(source, round);
    openId.current = opened?.session_id ?? null;

    /** Reads one chat again. An old server cannot; then the row stays as it is known. */
    const readAgain = async (id: string) => {
        const row = await source.chat(id).catch(error => { if (isNotThere(error)) onDeleted.current([id]); return null; });
        if (!row) return;
        list.put(row);
        if (openId.current === id) setOpened(row);
    };
    const look = (mine: boolean) => {
        void list.check();
        setRound(one => one + 1);
        if (mine) { setNews(one => one + 1); if (openId.current) void readAgain(openId.current); }
    };
    const live = useNews(source, (events, reset) => {
        const deleted = events.flatMap(event => (event.kind === CHAT_DELETED && event.session_id ? [event.session_id] : []));
        if (deleted.length) onDeleted.current(deleted);
        // Events were missed, so any row may be old: the first page alone would leave chats in the list that are gone
        if (reset) list.start();
        look(reset || events.some(event => event.kind !== CHAT_DELETED && event.session_id === openId.current));
    });
    /** The server deleted these: they leave the list, and the open one closes. True when the open one was among them. */
    const drop = (ids: string[]): boolean => {
        const mine = openId.current !== null && ids.includes(openId.current);
        list.drop(ids);
        if (mine) { openId.current = null; setOpened(null); }
        void list.check();
        setRound(one => one + 1);
        return mine;
    };

    /** Shown at once. The caller tells the result, also when the server refuses */
    const apply = async (target: Target, covers: (id: string) => boolean, wanted: ChatChange): Promise<ChangeResult> => {
        const result = await list.change(covers, row => changedChat(row, wanted, now), () => source.updateChats(target, wanted));
        if (openId.current && covers(openId.current)) void readAgain(openId.current);
        // The number that match has changed. Pinning is asked for by the user, so the row may move at once when the top of the list is seen
        await list.check();
        if (wanted.pinned !== undefined) { if ((scroller.current?.scrollTop ?? 0) < 40) list.showNew(); }
        setRound(one => one + 1);
        return result;
    };
    /** The same with a word when it failed. True when the server did it for all of them */
    const change = async (target: Target, covers: (id: string) => boolean, wanted: ChatChange, quiet = false): Promise<boolean> => {
        try {
            const { failed } = await apply(target, covers, wanted);
            if (failed.length) toast.error(`${failed.length === 1 ? 'One chat was' : `${failed.length} chats were`} not changed: ${failed[0].reason}`);
            return !failed.length;
        } catch (error) { if (!quiet) toast.error(problemText(error)); return false; }
    };
    /** Takes the open chat over, or gives it back to the AI. True when it worked. */
    const hold = async (on: boolean): Promise<boolean> => {
        const id = openId.current;
        if (!id) return false;
        try {
            const row = await (on ? source.claim(id) : source.release(id));
            if (row) { list.put(row); if (openId.current === id) setOpened(row); } else await readAgain(id);
            setNews(one => one + 1);
            setRound(one => one + 1);
            return true;
        } catch (error) { toast.error(problemText(error)); void readAgain(id); return false; }
    };
    return { open: opened && list.latest(opened), openId, setOpened, readAgain, drop, refresh: () => look(true), live, news, counts, apply, change, hold };
}
