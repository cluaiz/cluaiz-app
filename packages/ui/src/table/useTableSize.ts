import { useLayoutEffect, useState, type RefObject } from 'react';
import { toCssPx } from '../utils/toCssPx';

/**
 * The height of one row in px, read from the header, which has the same token height as a row. So Compact mode and any
 * change of the token reach the virtual rows without a second number. It also marks the scroller `data-narrow` when the
 * first column would cover more than half of it, and `data-moved` while the table is scrolled sideways.
 */
export function useTableSize(scroller: RefObject<HTMLDivElement | null>, header: RefObject<HTMLDivElement | null>, pinnedWidth: number): number {
    const [height, setHeight] = useState(40);
    useLayoutEffect(() => {
        const box = scroller.current;
        const head = header.current;
        if (!box || !head) return;
        const read = () => {
            const next = toCssPx(head.getBoundingClientRect().height);
            if (next > 0) setHeight(old => Math.abs(old - next) < 0.01 ? old : next);
            box.toggleAttribute('data-narrow', box.clientWidth > 0 && (pinnedWidth + next) * 2 > box.clientWidth);
        };
        const onScroll = () => box.toggleAttribute('data-moved', box.scrollLeft > 0);
        read();
        const size = new ResizeObserver(read);
        size.observe(box);
        size.observe(head);
        box.addEventListener('scroll', onScroll, { passive: true });
        return () => { size.disconnect(); box.removeEventListener('scroll', onScroll); };
    }, [scroller, header, pinnedWidth]);
    return height;
}
