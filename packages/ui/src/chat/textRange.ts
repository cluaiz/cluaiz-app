/**
 * Finds a piece of text inside an element and marks it without changing the DOM.
 *
 * Used when the Reply tab jumps back to the text it quotes. Before, the text was searched line by line inside
 * single text nodes and wrapped in <mark> elements, so a selection that crossed bold text, inline code or a
 * paragraph break was marked in broken pieces (owner, 2026-11-29). Here the element's text is read as one
 * string (spaces and line breaks counted as one space, as in the selected text), the match becomes one Range
 * across all nodes, and the CSS Custom Highlight API paints it.
 */

/** One Range covering `text` inside `container`, or null when the text is not there */
export function findTextRange(container: HTMLElement, text: string): Range | null {
    const needle = text.replace(/\s+/g, ' ').trim();
    if (!needle) return null;

    // The container's text with runs of whitespace as one space, and where each kept character comes from
    let flat = '';
    const origin: { node: Text; offset: number }[] = [];
    // Paragraphs, list items and headings end without a space in the DOM text, but the selected text has a
    // line break there; the last text node of each block gets one space after it
    const blockEnds = new Set<Text>();
    container.querySelectorAll<HTMLElement>('p,li,h1,h2,h3,h4,h5,h6,pre,blockquote,td,th').forEach(block => {
        const last = lastTextOf(block);
        if (last) blockEnds.add(last);
    });
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
        const value = node.data;
        for (let i = 0; i < value.length; i++) {
            const space = /\s/.test(value[i]);
            if (space && (flat.length === 0 || flat.endsWith(' '))) continue;
            flat += space ? ' ' : value[i];
            origin.push({ node, offset: i });
        }
        if (blockEnds.has(node) && !flat.endsWith(' ')) {
            flat += ' ';
            origin.push({ node, offset: value.length });
        }
    }

    let start = flat.indexOf(needle);
    let length = needle.length;
    if (start === -1) {
        // The model's text may have changed a little (streaming); fall back to the first 40 characters
        const head = needle.slice(0, 40);
        start = flat.indexOf(head);
        length = Math.min(needle.length, flat.length - start);
        if (start === -1) return null;
    }
    const first = origin[start];
    const last = origin[start + length - 1];
    const range = document.createRange();
    range.setStart(first.node, first.offset);
    range.setEnd(last.node, Math.min(last.node.length, last.offset + 1));
    return range;
}

function lastTextOf(element: HTMLElement): Text | null {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let last: Text | null = null;
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) last = node;
    return last;
}

const HIGHLIGHT = 'reply-target';
let clearTimer: number | undefined;

/** Paints `range` with the accent for `ms` milliseconds (one highlight at a time) */
export function flashTextRange(range: Range, ms = 2200): boolean {
    const css = (globalThis as { CSS?: { highlights?: Map<string, unknown> } }).CSS;
    const HighlightCtor = (globalThis as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight;
    if (!css?.highlights || !HighlightCtor) return false;
    if (!document.getElementById('reply-target-style')) {
        const style = document.createElement('style');
        style.id = 'reply-target-style';
        style.textContent = `::highlight(${HIGHLIGHT}){background-color:color-mix(in srgb, var(--accent-color) 28%, transparent);color:inherit}`;
        document.head.appendChild(style);
    }
    css.highlights.set(HIGHLIGHT, new HighlightCtor(range));
    window.clearTimeout(clearTimer);
    clearTimer = window.setTimeout(() => css.highlights?.delete(HIGHLIGHT), ms);
    return true;
}

/** Scrolls to and flashes the message (or the quoted text inside it) a Reply card points at. */
export function jumpToChatMessage(messageIndex: number, textSnippet?: string) {
    const container = (document.querySelector(`[data-message-index="${messageIndex}"]`) as HTMLElement | null) ||
        document.getElementById(`msg-turn-${messageIndex}`);
    if (!container) return;
    const range = textSnippet ? findTextRange(container, textSnippet) : null;
    if (range && flashTextRange(range)) {
        (range.startContainer.parentElement ?? container).scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
        container.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    container.classList.remove('chat-turn-focused');
    void container.offsetWidth;
    container.classList.add('chat-turn-focused');
    setTimeout(() => container.classList.remove('chat-turn-focused'), 2200);
}
