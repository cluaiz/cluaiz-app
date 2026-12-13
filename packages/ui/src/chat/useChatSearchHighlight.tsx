import React from 'react';

const HIGHLIGHT = 'chat-search';

/** Marks every match of `words` inside the messages under `root` with the CSS Highlight API (messages render unchanged). */
function markWords(root: ParentNode, words: string) {
    const registry = (CSS as unknown as { highlights?: Map<string, unknown> }).highlights;
    const HighlightClass = (window as unknown as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight;
    if (!registry || !HighlightClass) return;
    registry.delete(HIGHLIGHT);
    if (!words) return;
    const ranges: Range[] = [], needle = words.toLowerCase();
    root.querySelectorAll('[data-message-index]').forEach(element => {
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const text = node.textContent?.toLowerCase() ?? '';
            for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + needle.length)) {
                const range = new Range(); range.setStart(node, at); range.setEnd(node, at + needle.length); ranges.push(range);
            }
        }
    });
    registry.set(HIGHLIGHT, new HighlightClass(...ranges));
}

/**
 * Search hits for a chat: every match of `query` is marked in the messages, and with `shown` (indices of matching
 * messages) every other message row is hidden in place. Returns the <style> element to draw next to the field.
 */
export function useChatSearchHighlight({ query, shown, active, enabled = true, root }: {
    query: string; shown: number[]; active: boolean; enabled?: boolean;
    /** Where the messages are; default the whole document. */
    root?: React.RefObject<HTMLElement | null>;
}) {
    React.useEffect(() => {
        if (!enabled) return;
        const timer = setTimeout(() => markWords(root?.current ?? document, query), 30);
        return () => clearTimeout(timer);
    }, [query, shown, enabled]); // eslint-disable-line react-hooks/exhaustive-deps
    React.useEffect(() => () => markWords(document, ''), []);
    const hide = active ? `[data-message-index]${shown.map(index => `:not([data-message-index="${index}"])`).join('')}{display:none!important}` : '';
    return <style>{`${enabled ? `::highlight(${HIGHLIGHT}){background-color:color-mix(in srgb, var(--accent-color) 40%, transparent);color:inherit}` : ''}${hide}`}</style>;
}
