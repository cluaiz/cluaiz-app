import { useEffect, useState, type RefObject } from 'react';

export interface RowWindow {
    /** First row to draw, and the one after the last. */
    start: number;
    end: number;
    /** Empty space (px) above and below the drawn rows. */
    before: number;
    after: number;
}

/** The rows of a list with equal row heights that are on the screen, and `extra` more on both sides. */
export function rowWindow(count: number, rowHeight: number, scrollTop: number, viewHeight: number, extra = 8): RowWindow {
    const total = Math.max(0, Math.floor(count));
    const first = Math.min(Math.max(0, Math.floor(scrollTop / rowHeight)), total);
    const start = Math.max(0, first - extra);
    const end = Math.min(total, first + Math.ceil(viewHeight / rowHeight) + 1 + extra);
    return { start, end, before: start * rowHeight, after: (total - end) * rowHeight };
}

/** `rowWindow` of a scrolling element. It draws again only when other rows come into view. */
export function useVirtualRows(scroller: RefObject<HTMLElement | null>, count: number, rowHeight: number, extra = 8): RowWindow {
    const [shown, setShown] = useState(() => rowWindow(count, rowHeight, 0, 800, extra));
    useEffect(() => {
        const element = scroller.current;
        if (!element) return;
        const read = () => setShown(old => {
            const next = rowWindow(count, rowHeight, element.scrollTop, element.clientHeight, extra);
            return old.start === next.start && old.end === next.end && old.after === next.after && old.before === next.before ? old : next;
        });
        read();
        element.addEventListener('scroll', read, { passive: true });
        const size = new ResizeObserver(read);
        size.observe(element);
        return () => { element.removeEventListener('scroll', read); size.disconnect(); };
    }, [scroller, count, rowHeight, extra]);
    // The list may have become shorter since the last read
    return shown.end <= count ? shown : rowWindow(count, rowHeight, Math.max(0, count - 1) * rowHeight, 0, extra);
}
