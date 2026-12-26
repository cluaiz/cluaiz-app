import { useEffect, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';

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
    const first = Math.min(Math.max(0, Math.floor(scrollTop / rowHeight)), Math.max(0, total - 1));
    const start = Math.max(0, first - extra);
    const end = Math.min(total, first + Math.ceil(viewHeight / rowHeight) + 1 + extra);
    return { start, end, before: start * rowHeight, after: (total - end) * rowHeight };
}

const same = (a: RowWindow, b: RowWindow) =>
    a.start === b.start && a.end === b.end && a.before === b.before && a.after === b.after;

/**
 * `rowWindow` of a scrolling element. It draws again only when other rows come into view. A scroll draws at once
 * (flushSync): the browser sends scroll events before it paints, so the new rows are in the same frame.
 * A browser cuts elements at about 33 million px, which is 800,000 rows of 40px.
 */
export function useVirtualRows(scroller: RefObject<HTMLElement | null>, count: number, rowHeight: number, extra = 8): RowWindow {
    const [view, setView] = useState({ top: 0, height: 800 });
    const shown = rowWindow(count, rowHeight, view.top, view.height, extra);
    useEffect(() => {
        const element = scroller.current;
        if (!element) return;
        let last = { top: element.scrollTop, height: element.clientHeight };
        const changed = () => {
            const next = { top: element.scrollTop, height: element.clientHeight };
            if (same(rowWindow(count, rowHeight, next.top, next.height, extra), rowWindow(count, rowHeight, last.top, last.height, extra))) return null;
            last = next;
            return next;
        };
        const onScroll = () => { const next = changed(); if (next) flushSync(() => setView(next)); };
        const size = new ResizeObserver(() => { const next = changed(); if (next) setView(next); });
        setView(old => old.top === last.top && old.height === last.height ? old : last);
        element.addEventListener('scroll', onScroll, { passive: true });
        size.observe(element);
        return () => { element.removeEventListener('scroll', onScroll); size.disconnect(); };
    }, [scroller, count, rowHeight, extra]);
    return shown;
}
