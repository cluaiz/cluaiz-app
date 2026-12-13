import { useEffect, useRef, type RefObject } from 'react';

/** A panel the scroll may happen in without closing: its ref, or a test for panels that are found at scroll time. */
export type ScrollInside = RefObject<HTMLElement | null> | ((node: Node) => boolean);

export function useCloseOnOutsideScroll(open: boolean, close: () => void, ...panels: ScrollInside[]) {
    const latest = useRef({ close, panels });
    latest.current = { close, panels };

    useEffect(() => {
        if (!open) return;
        const onScroll = (event: Event) => {
            const { close, panels } = latest.current;
            const target = event.target;
            if (target instanceof Node && panels.some((panel) => typeof panel === 'function' ? panel(target) : panel.current?.contains(target))) return;
            close();
        };
        window.addEventListener('scroll', onScroll, true);
        window.addEventListener('wheel', onScroll, { capture: true, passive: true });
        return () => {
            window.removeEventListener('scroll', onScroll, true);
            window.removeEventListener('wheel', onScroll, true);
        };
    }, [open]);
}
