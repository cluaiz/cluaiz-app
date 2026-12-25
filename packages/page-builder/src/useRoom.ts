import { useEffect, useRef, useState, type RefObject } from 'react';

/** The width of the element in pixels, 0 before it is known. The editor follows it, not the window: a sidebar of the host takes a part of the window. */
export function useRoom(): [RefObject<HTMLDivElement | null>, number] {
    const box = useRef<HTMLDivElement>(null), [width, setWidth] = useState(0);
    useEffect(() => {
        const element = box.current;
        if (!element) return;
        const size = new ResizeObserver(() => setWidth(element.clientWidth));
        setWidth(element.clientWidth);
        size.observe(element);
        return () => size.disconnect();
    }, []);
    return [box, width];
}
