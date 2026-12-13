import { useEffect, useRef, type RefObject } from 'react';

export function useCloseOnOutsideScroll(open: boolean, close: () => void, ...panels: RefObject<HTMLElement | null>[]) {
    const latest = useRef({ close, panels });
    latest.current = { close, panels };

    useEffect(() => {
        if (!open) return;
        const onScroll = (event: Event) => {
            const { close, panels } = latest.current;
            if (event.target instanceof Node && panels.some((panel) => panel.current?.contains(event.target as Node))) return;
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
