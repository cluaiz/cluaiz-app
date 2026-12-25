import { useEffect } from 'react';
import { useSpeechHighlightStore } from '../../store/chat/useSpeechHighlightStore';
import { dimOf } from './speechDim';
import { wordsOf, type SpeechWord } from './speechWords';

/**
 * Marks the word that is spoken in an answer, for Read aloud and for a voice call. In a call, where the answer is new,
 * what is not spoken yet is a little lighter. An answer that is read aloud was there before: it keeps its look.
 *
 * The answer is read once as one list of words, and sentences are found in it in reading order: each one behind the
 * one before, so a word or a sentence that stands there twice is marked where it is read. A sentence that is spoken in
 * other words than it is written ("2 kg", "two kilos") is laid beside the text word by word.
 * Both marks are painted with the CSS Custom Highlight API, so the answer's DOM is not changed. React replaces parts
 * of it while the answer is still written; a mark on a replaced part is gone, so it is painted again before the
 * browser draws. The answer is the element `data-speech-root` inside `#msg-turn-<message id>` (ChatMessageBubble).
 */

const WORD = 'speech-word', REST = 'speech-rest';
const STYLE = `::highlight(${WORD}){background-color:color-mix(in srgb, var(--accent-color) 25%, transparent);color:var(--accent-color)}`;

/** What is spoken: `sentence` counts up within one `speech`; no `text` means that nothing was heard yet. `dim`: what is not spoken yet is lighter. */
export interface SpeechMark { speech: string; sentence: number; text: string | null; word: number; dim?: boolean }

interface ShownWord extends SpeechWord { start: { node: Text; offset: number }; end: { node: Text; offset: number } }
/** A sentence on the screen: its first word and the one behind its last, and the shown word for each spoken one. */
interface Place { text: string; from: number; to: number; words: number[] }

const INLINE = new Set(['A', 'ABBR', 'B', 'CITE', 'CODE', 'DEL', 'EM', 'I', 'INS', 'KBD', 'MARK', 'S', 'SMALL', 'SPAN', 'STRONG', 'SUB', 'SUP', 'U']);
const blockOf = (node: Node): Node | null => { let at = node.parentNode; while (at && INLINE.has((at as Element).tagName)) at = at.parentNode; return at; };

/** The words of an answer as they stand on the screen. */
function shownWords(root: HTMLElement): { words: ShownWord[]; texts: Text[] } {
    const nodes: { node: Text; at: number }[] = [];
    let text = '', block: Node | null = null;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
        const own = blockOf(node);
        // Two blocks have no space between them in the DOM
        if (nodes.length && own !== block) text += '\n';
        block = own;
        nodes.push({ node, at: text.length });
        text += node.data;
    }
    let first = 0;
    const place = (at: number, isEnd: boolean) => {
        while (first + 1 < nodes.length && (isEnd ? nodes[first + 1].at < at : nodes[first + 1].at <= at)) first++;
        return { node: nodes[first].node, offset: at - nodes[first].at };
    };
    return { words: wordsOf(text).map(word => ({ ...word, start: place(word.from, false), end: place(word.to, true) })), texts: nodes.map(({ node }) => node) };
}

const equal = (shown: { text: string }[], at: number, words: { text: string }[]) => at + words.length <= shown.length && words.every((word, i) => shown[at + i].text === word.text);

/** Words that are looked at behind the last sentence when the spoken words are not all on the screen. */
const NEAR = 400;

/** Finds the spoken words among the shown ones, at or behind `from`; null when they are not there (yet). */
export function placeWords(shown: { text: string }[], spoken: { text: string }[], from: number): Omit<Place, 'text'> | null {
    if (!spoken.length) return null;
    for (let at = from; at + spoken.length <= shown.length; at++) {
        if (equal(shown, at, spoken)) return { from: at, to: at + spoken.length, words: spoken.map((_, i) => at + i) };
    }
    // The best local match: each spoken word against each shown one, where a left out or another word costs
    const width = Math.min(NEAR + spoken.length, shown.length - from), scores = [new Array<number>(width + 1).fill(0)];
    let best = { score: 0, i: 0, j: 0 };
    for (let i = 1; i <= spoken.length; i++) {
        const row = [0];
        for (let j = 1; j <= width; j++) {
            const same = spoken[i - 1].text === shown[from + j - 1].text;
            row[j] = Math.max(0, scores[i - 1][j - 1] + (same ? 3 : -1), scores[i - 1][j] - 1, row[j - 1] - 1);
            if (row[j] > best.score) best = { score: row[j], i, j };
        }
        scores.push(row);
    }
    const words = new Array<number>(spoken.length).fill(-1);
    let { i, j } = best, found = 0;
    while (i > 0 && j > 0 && scores[i][j] > 0) {
        const same = spoken[i - 1].text === shown[from + j - 1].text;
        if (scores[i][j] === scores[i - 1][j - 1] + (same ? 3 : -1)) { if (same) { words[i - 1] = from + j - 1; found++; } i--; j--; }
        else if (scores[i][j] === scores[i - 1][j] - 1) i--;
        else j--;
    }
    if (found * 3 < spoken.length) return null;
    // A word that is written in another way lies between its neighbours
    const first = words.findIndex(at => at >= 0), start = Math.max(from, words[first] - first);
    for (let a = 0; a < words.length;) {
        if (words[a] >= 0) { a++; continue; }
        let b = a;
        while (b < words.length && words[b] < 0) b++;
        const before = a ? words[a - 1] : start - 1, behind = b < words.length ? words[b] : Math.min(shown.length, before + 1 + b - a), free = behind - before - 1;
        for (let k = a; k < b; k++) words[k] = free > 0 ? before + 1 + Math.floor((k - a) * free / (b - a)) : Math.max(before, start);
        a = b;
    }
    return { from: start, to: words.at(-1)! + 1, words };
}

/** Everything that is known of the speech that is marked now. */
let speech = '';
let places = new Map<number, Place>();
let shown: ShownWord[] = [];
let range: Range | null = null;

/** The dim colour of each element whose text was dim in this speech, for the look the answer has now. */
let dims = new WeakMap<Element, string | null>(), look = '';
/** The colours that are painted now. Each has a highlight of its own: one highlight has one colour. */
let dimmed = new Set<string>();

function dimName(element: Element): string | null {
    let name = dims.get(element);
    if (name === undefined) { const colour = dimOf(element); name = colour && `${REST}-${colour.join('-')}`; dims.set(element, name); }
    return name;
}

/** Everything from this place on gets its lighter colour. */
function paintRest(root: HTMLElement, texts: Text[], start: { node: Text; offset: number } | undefined): void {
    // Another theme while the voice speaks
    const { color, backgroundColor } = getComputedStyle(root), now = `${color} ${getComputedStyle(document.documentElement).backgroundColor} ${backgroundColor}`;
    if (now !== look) { look = now; dims = new WeakMap(); }
    const groups = new Map<string, Range[]>();
    let before: string | null = null;
    for (let at = start ? texts.indexOf(start.node) : 0; at < texts.length; at++) {
        const node = texts[at], from = node === start?.node ? start.offset : 0, name: string | null = from < node.data.length ? dimName(node.parentElement!) : before;
        if (name) {
            const ranges = groups.get(name) ?? groups.set(name, []).get(name)!;
            // Texts of one colour that follow each other are one range
            if (name !== before) { const range = document.createRange(); range.setStart(node, from); ranges.push(range); }
            ranges.at(-1)!.setEnd(node, node.data.length);
        }
        before = name;
    }
    for (const name of dimmed) if (!groups.has(name)) paint(name, null);
    for (const [name, ranges] of groups) paint(name, ranges);
    dimmed = new Set(groups.keys());
}

const paint = (name: string, value: Range[] | null): void => {
    const css = (globalThis as { CSS?: { highlights?: Map<string, unknown> } }).CSS, Mark = (globalThis as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight;
    if (!css?.highlights || !Mark) return;
    if (!value) { css.highlights.delete(name); return; }
    if (name !== WORD) colourIn(value[0], name);
    css.highlights.set(name, new Mark(...value));
};

/** The marks' own style sheet. It is made with the page: a new rule for all elements makes the browser work out the style of the whole chat. */
function sheet(): HTMLStyleElement {
    const made = document.getElementById('speech-word-style') as HTMLStyleElement | null;
    if (made) return made;
    const style = document.createElement('style');
    style.id = 'speech-word-style';
    style.textContent = STYLE;
    document.head.appendChild(style);
    return style;
}
/** The rows and colours that have a rule. */
const ruled = new Set<string>();
/** A lighter colour for one message only, so the others keep the style they have. */
function colourIn(range: Range, name: string): void {
    const row = range.startContainer.parentElement?.closest?.('[id^="msg-turn-"]'), rule = `${row ? `#${CSS.escape(row.id)} ` : ''}::highlight(${name})`;
    if (ruled.has(rule)) return;
    ruled.add(rule);
    sheet().sheet?.insertRule(`${rule}{color:rgb(${name.slice(REST.length + 1).split('-').join(' ')})}`);
}

/** Everything has its normal look again. */
export function clearSpeechMark(): void {
    speech = '';
    places = new Map();
    shown = [];
    range = null;
    look = '';
    paint(WORD, null);
    for (const name of dimmed) paint(name, null);
    dimmed = new Set();
}

/**
 * Marks the spoken word inside an answer, and with `dim` makes what comes after it lighter. To be called again after the answer has changed.
 * It needs nothing of the App: the showcase uses it as well.
 */
export function markSpeech(root: HTMLElement, mark: SpeechMark): void {
    if (mark.speech !== speech) { clearSpeechMark(); speech = mark.speech; }
    const { words, texts } = shownWords(root);
    if (!texts.length) return;
    // The text grows at its end, so most sentences stay where they were
    for (const [sentence, place] of [...places].sort(([a], [b]) => a - b)) {
        if (!equal(words, place.from, shown.slice(place.from, place.to))) places.delete(sentence);
    }
    shown = words;
    const before = Math.max(0, ...[...places].filter(([sentence]) => sentence < mark.sentence).map(([, place]) => place.to));
    let place = places.get(mark.sentence);
    if (mark.text !== null && place?.text !== mark.text) {
        const spoken = wordsOf(mark.text), at = placeWords(words, spoken, before) ?? (before ? placeWords(words, spoken, 0) : null);
        place = at ? { ...at, text: mark.text } : undefined;
        if (place) places.set(mark.sentence, place);
    }
    const word = place && words[place.words[Math.min(Math.max(mark.word, 0), place.words.length - 1)]];
    range = null;
    if (word) {
        range = document.createRange();
        range.setStart(word.start.node, word.start.offset);
        range.setEnd(word.end.node, word.end.offset);
    }
    paint(WORD, range && [range]);
    if (mark.dim) paintRest(root, texts, word?.end ?? words[before - 1]?.end);
}

/** The element that scrolls an answer. */
function scrollerOf(element: Element | null): HTMLElement | null {
    for (let at = element as HTMLElement | null; at; at = at.parentElement) {
        if (at.scrollHeight > at.clientHeight && /auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
    }
    return null;
}

/** The spoken word is kept between these parts of the list's height. */
const TOP = 0.08, BOTTOM = 0.8, GOAL = 0.35;
const SCROLL_KEYS = ['PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End'];

/** Keeps the spoken word on the screen, until the user scrolls it away; it goes on when the user has brought it back. */
class Follower {
    private list: HTMLElement | null = null;
    private away = false;
    private moving = 0;

    follow(word: Range | null): void {
        const list = scrollerOf(word?.startContainer.parentElement ?? null);
        if (!word || !list) return;
        if (list !== this.list) { this.stop(); this.list = list; for (const type of ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const) list.addEventListener(type, this.byUser, { passive: true }); }
        const box = list.getBoundingClientRect(), at = (word.getBoundingClientRect().top - box.top) / Math.max(1, list.clientHeight);
        if (this.away) { this.away = at < TOP || at > BOTTOM; return; }
        if ((at >= TOP && at <= BOTTOM) || performance.now() < this.moving) return;
        const top = Math.min(list.scrollHeight - list.clientHeight, Math.max(0, list.scrollTop + (at - GOAL) * list.clientHeight));
        if (Math.abs(top - list.scrollTop) < 2) return;
        this.moving = performance.now() + 500;
        list.scrollTo({ top, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }

    stop(): void {
        for (const type of ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const) this.list?.removeEventListener(type, this.byUser);
        this.list = null;
        this.away = false;
        this.moving = 0;
    }

    private byUser = (event: Event): void => {
        // A click inside the list is no scroll; the bar beside it is the list itself
        if (event.type === 'pointerdown' && event.target !== this.list) return;
        if (event.type === 'keydown' && !SCROLL_KEYS.includes((event as KeyboardEvent).key)) return;
        this.away = true;
    };
}
const follower = new Follower();

const rootOf = (id: string | null) => id ? document.querySelector<HTMLElement>(`[id="msg-turn-${CSS.escape(id)}"] [data-speech-root]`) : null;
/** Counts the speeches: the same answer read again starts from its beginning. */
let count = 0;
let answer: string | null = null;

function update(): void {
    const { activeMessageId, movedFrom, isNew, sentenceText, sentenceIndex, activeWordIndex } = useSpeechHighlightStore.getState();
    if (!activeMessageId) {
        if (answer) { answer = null; follower.stop(); clearSpeechMark(); }
        return;
    }
    if (activeMessageId !== answer) { if (movedFrom !== answer || !answer) { count++; follower.stop(); } answer = activeMessageId; }
    // Between two draws of the list an answer can be missing for a moment: its marks stay as they are
    const root = rootOf(activeMessageId) ?? rootOf(movedFrom);
    if (!root) return;
    markSpeech(root, { speech: String(count), sentence: sentenceIndex, text: sentenceText, word: activeWordIndex, dim: isNew });
    follower.follow(range);
}

let mounted = 0, stop = () => {};
function start(): () => void {
    if ((globalThis as { CSS?: { highlights?: unknown } }).CSS?.highlights) sheet();
    /** Told before the browser draws, so a replaced part is never seen without its mark. */
    let changes: MutationObserver | null = null;
    const watch = () => {
        const active = Boolean(useSpeechHighlightStore.getState().activeMessageId);
        if (active && !changes) { changes = new MutationObserver(update); changes.observe(document.body, { childList: true, characterData: true, subtree: true }); }
        else if (!active) { changes?.disconnect(); changes = null; }
        update();
    };
    watch();
    const unsubscribe = useSpeechHighlightStore.subscribe((state, before) => {
        if (state.activeMessageId !== before.activeMessageId || state.sentenceText !== before.sentenceText || state.sentenceIndex !== before.sentenceIndex || state.activeWordIndex !== before.activeWordIndex) watch();
    });
    return () => { unsubscribe(); changes?.disconnect(); answer = null; follower.stop(); clearSpeechMark(); };
}

/** Paints the marks while something that speaks is mounted: the sound bar, or the chat with its call. */
export function useSpeechHighlightPainter() {
    useEffect(() => {
        if (mounted++ === 0) stop = start();
        return () => { if (--mounted === 0) stop(); };
    }, []);
}

/** Scrolls the spoken word into view; false when nothing is marked */
export function scrollToSpeechHighlight(): boolean {
    const element = range?.startContainer.parentElement;
    if (!element) return false;
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return true;
}
