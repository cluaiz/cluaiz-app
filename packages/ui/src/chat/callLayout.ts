import React from 'react';

/** Screen px of one CSS px in this element. The App also zooms what is inside a narrow chat, so the chat and its parts differ. */
export const zoomOf = (element: HTMLElement): number => element.currentCSSZoom || element.getBoundingClientRect().width / (element.offsetWidth || 1) || 1;

/** The parts of the chat around the place of the voice. `tall`: the height of the chat in the CSS px of the message box, as the height of the voice needs it. */
export function chatParts(spot: HTMLElement) {
    const chat = spot.closest<HTMLElement>('[data-chat-window]')!, composer = spot.closest<HTMLElement>('[data-composer-root]')!;
    return { chat, box: composer.lastElementChild as HTMLElement, tall: chat.getBoundingClientRect().height / zoomOf(composer) };
}

/** The part with the messages, which scrolls: the highest one above the message box that does. */
function scrollerOf(spot: HTMLElement): HTMLElement | null {
    const chat = spot.closest('[data-chat-window]'), composer = spot.closest('[data-composer-root]');
    let best: HTMLElement | null = null;
    for (const element of chat?.querySelectorAll<HTMLElement>('.overflow-y-auto') ?? []) if (!composer?.contains(element) && element.clientHeight > (best?.clientHeight ?? 0)) best = element;
    return best;
}

/** While the voice takes or gives back height, the messages keep their distance to it: what was read just above the box stays there. */
export function useKeptScroll(spot: React.RefObject<HTMLElement | null>, live: boolean): void {
    React.useLayoutEffect(() => {
        const list = live && spot.current ? scrollerOf(spot.current) : null;
        if (!list) return;
        // Before the browser moves it, because a list that grows is moved by itself
        let top = list.scrollTop, height = list.clientHeight;
        const scrolled = () => { if (list.clientHeight === height) top = list.scrollTop; };
        const sizes = new ResizeObserver(() => {
            if (list.clientHeight === height) return;
            top = Math.max(0, top + height - list.clientHeight);
            height = list.clientHeight;
            list.scrollTop = top;
            top = list.scrollTop;
        });
        list.addEventListener('scroll', scrolled, { passive: true });
        sizes.observe(list);
        return () => { sizes.disconnect(); list.removeEventListener('scroll', scrolled); };
    }, [live, spot]);
}
