import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { chatBelongs } from '../../data/chatChanges.ts';
import type { ChatRow, ChatView } from '../../data/chatRecords.ts';
import type { ListQuery } from '../../data/page.ts';
import { PagedList } from '../../data/pagedList.ts';
import { CHAT_DELETED, NotSupported, type Counts, type WidgetEvent, type WidgetSource } from '../../data/source.ts';
import { openWidgetSource, previewAsked, sampleShown } from '../../data/widgetSource.ts';
import { askElsewhere, type Elsewhere } from './emptyList.ts';
import { inboxKey, type InboxKey } from './inboxKeys.ts';

export type ChatList = PagedList<ChatRow, ListQuery<ChatView>>;

/** The server of the widget. A change to sample records closes the page first, because its lists belong to one source. */
export function useSource(): WidgetSource | null {
    const [source, setSource] = useState<WidgetSource | null>(null), sample = useSyncExternalStore(sampleShown.subscribe, sampleShown.get);
    useEffect(() => {
        let gone = false;
        setSource(null);
        void openWidgetSource(import.meta.env.DEV && sample || previewAsked(window.location.search, import.meta.env.DEV)).then(opened => { if (!gone) setSource(opened); });
        return () => { gone = true; };
    }, [sample]);
    return source;
}

export function useChatList(source: WidgetSource, query: ListQuery<ChatView>): ChatList {
    const [list] = useState<ChatList>(() => new PagedList({
        query, read: (request, signal) => source.chats(request, signal), idOf: row => row.session_id, fits: (row, asked) => chatBelongs(row, asked.view),
        carry: (newer, read) => ({ ...newer, match: read.match, match_count: read.match_count }),
    }));
    const words = useRef(query.search);
    useEffect(() => { list.start(); return () => list.stop(); }, [list]);
    useEffect(() => {
        const typed = words.current !== query.search && query.search !== '';
        words.current = query.search;
        list.ask(query, typed);
    }, [list, query]);
    return list;
}
export const useListState = (list: ChatList) => useSyncExternalStore(list.subscribe, list.state);

/** While many chats are being deleted every answer has news at once: without a pause a page asked 28 times a second */
const DELETING_PAUSE_MS = 2000;

/** Follows the news of the server while the page is open. False when this server sends none; then the page needs a refresh button. */
export function useNews(source: WidgetSource, onNews: (events: WidgetEvent[], reset: boolean) => void): boolean {
    const [live, setLive] = useState(true), latest = useRef(onNews);
    latest.current = onNews;
    useEffect(() => {
        const stop = new AbortController();
        void (async () => {
            for (let after = 0, first = true; !stop.signal.aborted;) {
                try {
                    // The first question does not wait: on a quiet server it would hold until the first news and take them for old ones
                    const news = await source.events(after, first ? 0 : 25_000, stop.signal);
                    if (stop.signal.aborted) return;
                    after = news.cursor;
                    setLive(true);
                    // The first answer holds what happened before the page was opened; the lists already have that
                    if (!first && (news.events.length || news.reset)) latest.current(news.events, news.reset);
                    first = false;
                    if (news.events.filter(event => event.kind === CHAT_DELETED).length > 1) await new Promise(done => setTimeout(done, DELETING_PAUSE_MS));
                } catch (error) {
                    if (stop.signal.aborted) return;
                    setLive(false);
                    if (error instanceof NotSupported) return;
                    await new Promise(done => setTimeout(done, 10_000));
                }
            }
        })();
        return () => stop.abort();
    }, [source]);
    return live;
}

/** Numbers of the views and tags. `round` goes up when they have to be read again; a server without them gives none. */
export function useCounts(source: WidgetSource, round: number): Counts<'view' | 'tag'> {
    const [counts, setCounts] = useState<Counts<'view' | 'tag'>>({});
    useEffect(() => {
        const stop = new AbortController();
        // Several changes in a row are one reading
        const timer = setTimeout(() => {
            source.chatCounts({ view: 'all', filters: [], search: '' }, ['view', 'tag'], stop.signal).then(found => { if (!stop.signal.aborted) setCounts(found); }, () => { /* no numbers are shown */ });
        }, round ? 1000 : 0);
        return () => { clearTimeout(timer); stop.abort(); };
    }, [source, round]);
    return counts;
}

/** What "All" does not show, read when the list is empty and again with every new number */
export function useElsewhere(source: WidgetSource, empty: boolean, counts: unknown): Elsewhere | null {
    const [found, setFound] = useState<Elsewhere | null>(null);
    useEffect(() => {
        if (!empty) { setFound(null); return; }
        const stop = new AbortController();
        // Without an answer nothing is said about other chats
        askElsewhere(source, stop.signal).then(next => { if (!stop.signal.aborted) setFound(next); }, () => { if (!stop.signal.aborted) setFound(null); });
        return () => stop.abort();
    }, [source, empty, counts]);
    return found;
}

/** The present time, once a minute, for "5 min" */
export function useNow(source: WidgetSource): number {
    const read = () => (source.sample ? Date.UTC(2026, 11, 25, 9, 0) : Date.now());
    const [now, setNow] = useState(read);
    useEffect(() => { const timer = setInterval(() => setNow(read()), 30_000); return () => clearInterval(timer); }, [source]); // eslint-disable-line react-hooks/exhaustive-deps
    return now;
}

/** The room the page has: the App's own sidebar takes some of the window */
export function useWidth(box: RefObject<HTMLElement | null>): number {
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const element = box.current;
        if (!element) return;
        const size = new ResizeObserver(() => setWidth(element.clientWidth));
        setWidth(element.clientWidth);
        size.observe(element);
        return () => size.disconnect();
    }, [box]);
    return width;
}

/** One-letter keys, only while nothing is being written (`unsentText`) and no dialog or menu is open */
export function useInboxKeys(keys: Record<InboxKey, () => void>, unsentText: () => boolean): void {
    const latest = useRef({ keys, unsentText });
    latest.current = { keys, unsentText };
    useEffect(() => {
        const press = (event: KeyboardEvent) => {
            const name = inboxKey({
                key: event.key, taken: event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing, target: event.target instanceof Element ? event.target : null,
                dialogOpen: document.querySelector('[aria-modal="true"]') !== null, unsentText: latest.current.unsentText(),
            });
            if (!name) return;
            event.preventDefault();
            latest.current.keys[name]();
        };
        window.addEventListener('keydown', press);
        return () => window.removeEventListener('keydown', press);
    }, []);
}
