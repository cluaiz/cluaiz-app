import { useCallback, useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type RefObject } from 'react';

export interface ChatRowKeysOptions {
    scroller: RefObject<HTMLElement | null>;
    /** Rows that can be scrolled to, and the ones that are drawn now: `start` up to `end`, without it. */
    count: number;
    start: number;
    end: number;
    rowHeight: number;
    /** `undefined`: the row is still being read. */
    idAt(index: number): string | undefined;
    /** -1: not loaded. */
    indexOf(id: string): number;
    /** The open chat: Tab goes to it first. */
    openId?: string | null;
}

/** Where a key leads to from row `at`; null: the key is not for the list. `page` is the number of rows that are seen. */
export function rowAfterKey(key: string, at: number, count: number, page: number): number | null {
    const by: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: Math.max(1, page - 1), PageUp: -Math.max(1, page - 1), Home: -count, End: count };
    return key in by && count > 0 ? Math.min(count - 1, Math.max(0, at + by[key])) : null;
}

/**
 * One Tab stop for a list of `ChatListRow` of any length: Tab goes to one row and then out of the list, the arrow keys, Page
 * Up and Down, Home and End go from row to row. The rows that are not drawn are scrolled to first.
 */
export function useChatRowKeys({ scroller, count, start, end, rowHeight, idAt, indexOf, openId = null }: ChatRowKeysOptions) {
    const [last, setLast] = useState<string | null>(null), going = useRef<{ to: number; frame: number } | null>(null), latest = useRef({ count, idAt });
    latest.current = { count, idAt };
    const stopGoing = () => { if (going.current) cancelAnimationFrame(going.current.frame); going.current = null; };
    useEffect(() => stopGoing, []);

    const drawn = (id: string | null) => { const at = id === null ? -1 : indexOf(id); return at >= start && at < end ? at : -1; };
    const first = Math.min(Math.max(start, Math.ceil((scroller.current?.scrollTop ?? 0) / rowHeight)), end - 1);
    const stop = [drawn(last), drawn(openId), first].find(at => at >= 0) ?? 0;

    const goTo = useCallback((to: number) => {
        const view = scroller.current;
        if (!view) return;
        stopGoing();
        const top = to * rowHeight;
        if (top < view.scrollTop) view.scrollTop = top;
        else if (top + rowHeight > view.scrollTop + view.clientHeight) view.scrollTop = top + rowHeight - view.clientHeight + 8;
        const until = performance.now() + 3000;
        const find = () => {
            const id = latest.current.idAt(to), row = id === undefined ? null : view.querySelector<HTMLElement>(`[data-chat-row="${CSS.escape(id)}"]`);
            if (row) { going.current = null; row.focus({ preventScroll: true }); }
            // The page of the row is still being read. Somebody who went elsewhere in the meantime is not called back
            else if (performance.now() < until && to < latest.current.count && (document.activeElement === document.body || view.contains(document.activeElement))) going.current = { to, frame: requestAnimationFrame(find) };
            else going.current = null;
        };
        going.current = { to, frame: 0 };
        find();
    }, [scroller, rowHeight]);

    return {
        /** The index of the row that Tab goes to. */
        stop,
        listProps: {
            onFocus: (event: FocusEvent) => { const id = (event.target as HTMLElement).dataset.chatRow; if (id) setLast(id); },
            onKeyDown: (event: KeyboardEvent) => {
                const id = (event.target as HTMLElement).dataset.chatRow;
                if (!id || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
                const to = rowAfterKey(event.key, going.current?.to ?? indexOf(id), count, Math.floor((scroller.current?.clientHeight ?? 0) / rowHeight));
                if (to === null) return;
                event.preventDefault();
                goTo(to);
            },
        },
    };
}
