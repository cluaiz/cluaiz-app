import { useEffect } from 'react';
import { useSpeechHighlightStore } from '../../store/chat/useSpeechHighlightStore';

/**
 * Marks the word being read aloud in the answer, while the sound bar plays.
 *
 * Before (SpeechWordHighlighter), every paragraph and list item searched for the spoken sentence on its own,
 * falling back to its first words or even its first word. A word like "the" or a sentence start that appears
 * in several paragraphs was then marked in all of them, or in the wrong one (owner, 2026-11-29).
 *
 * Now the answer is read once as one text, and sentences are found in reading order: each sentence is searched
 * from where the previous one ended, so repeated words or sentences resolve to the one being read. The active
 * word is the n-th word of that one sentence. The mark is painted with the CSS Custom Highlight API, so the
 * answer's DOM is not changed. The answer root is the element with `data-speech-root` inside
 * `#msg-turn-<message id>` (MessageBubble).
 */

const HIGHLIGHT = 'speech-word';
const WORD = /[\p{L}\p{N}]/u;

interface Located { messageId: string; sentenceIndex: number; start: number; end: number }
/** Where the current sentence was found, so the next sentence is searched after it */
let located: Located | null = null;
let lastRange: Range | null = null;

/** Letters and digits in lower case, every other run of characters as one space, with each kept char's origin */
function flatten(root: HTMLElement) {
    let text = '';
    const origin: { node: Text; offset: number }[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
        const value = node.data;
        for (let i = 0; i < value.length; i++) {
            if (WORD.test(value[i])) {
                text += value[i].toLowerCase();
                origin.push({ node, offset: i });
            } else if (text.length > 0 && !text.endsWith(' ')) {
                text += ' ';
                origin.push({ node, offset: i });
            }
        }
        // A block ends without a space in the DOM text; keep words of two blocks apart
        if (text.length > 0 && !text.endsWith(' ')) {
            text += ' ';
            origin.push({ node, offset: value.length });
        }
    }
    return { text, origin };
}

/** The sentence as the flattened text writes it */
function normalize(sentence: string): string {
    let out = '';
    for (const char of sentence.replace(/(\*\*|__)(.*?)\1/g, '$2').replace(/`([^`]*)`/g, '$1')) {
        if (WORD.test(char)) out += char.toLowerCase();
        else if (out.length > 0 && !out.endsWith(' ')) out += ' ';
    }
    return out.trim();
}

function paint(range: Range | null) {
    lastRange = range;
    const css = (globalThis as { CSS?: { highlights?: Map<string, unknown> } }).CSS;
    const HighlightCtor = (globalThis as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight;
    if (!css?.highlights || !HighlightCtor) return;
    if (!range) {
        css.highlights.delete(HIGHLIGHT);
        return;
    }
    if (!document.getElementById('speech-word-style')) {
        const style = document.createElement('style');
        style.id = 'speech-word-style';
        style.textContent = `::highlight(${HIGHLIGHT}){background-color:color-mix(in srgb, var(--accent-color) 25%, transparent);color:var(--accent-color)}`;
        document.head.appendChild(style);
    }
    css.highlights.set(HIGHLIGHT, new HighlightCtor(range));
}

function update() {
    const state = useSpeechHighlightStore.getState();
    const { activeMessageId, sentenceText, sentenceIndex, activeWordIndex, isPlaying } = state;
    if (!activeMessageId || !sentenceText || (!isPlaying && activeWordIndex < 0)) {
        paint(null);
        return;
    }
    const root = document.querySelector<HTMLElement>(`[id="msg-turn-${CSS.escape(activeMessageId)}"] [data-speech-root]`);
    const sentence = normalize(sentenceText);
    if (!root || !sentence) {
        paint(null);
        return;
    }
    const { text, origin } = flatten(root);

    // Search after the previous sentence of the same message; from the start for a new message or a jump back
    const from = located && located.messageId === activeMessageId && located.sentenceIndex < sentenceIndex ? located.end : 0;
    const sameSentence = located && located.messageId === activeMessageId && located.sentenceIndex === sentenceIndex;
    let start = sameSentence ? located!.start : text.indexOf(sentence, from);
    if (start === -1) start = text.indexOf(sentence);
    if (start === -1) {
        // The answer text may differ a little from what was spoken: match the sentence's first words
        const head = sentence.split(' ').slice(0, 6).join(' ');
        start = text.indexOf(head, from);
        if (start === -1) start = text.indexOf(head);
    }
    if (start === -1) {
        paint(null);
        return;
    }
    if (!sameSentence) located = { messageId: activeMessageId, sentenceIndex, start, end: start + sentence.length };

    const words = sentence.split(' ');
    const index = Math.min(Math.max(activeWordIndex, 0), words.length - 1);
    let position = start;
    for (let i = 0; i < index; i++) position += words[i].length + 1;
    const length = words[index].length;
    if (text.slice(position, position + length) !== words[index] || position + length > origin.length) {
        paint(null);
        return;
    }
    const first = origin[position];
    const last = origin[position + length - 1];
    const range = document.createRange();
    range.setStart(first.node, first.offset);
    range.setEnd(last.node, last.offset + 1);
    paint(range);
}

/** Paints the spoken word while mounted (the sound bar mounts it) */
export function useSpeechHighlightPainter() {
    useEffect(() => {
        update();
        const unsubscribe = useSpeechHighlightStore.subscribe(update);
        return () => {
            unsubscribe();
            located = null;
            paint(null);
        };
    }, []);
}

/** Scrolls the spoken word into view; false when nothing is marked */
export function scrollToSpeechHighlight(): boolean {
    const element = lastRange?.startContainer.parentElement;
    if (!element) return false;
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return true;
}
