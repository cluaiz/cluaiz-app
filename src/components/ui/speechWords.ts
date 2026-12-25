/**
 * Which word of a sentence is heard at a moment of its sound: shared by Read aloud and the voice call, and by the
 * painter, which finds the same words on the screen. No voice model gives word times by itself, so a word's time is
 * estimated: a long word takes longer than a short one, and a silence inside the sound belongs to no word.
 */

export interface SpeechWord { text: string; /** Its place in the text. */ from: number; to: number }

/** "3.5" and "don't" are one word. */
const RUN = /\p{N}+(?:[.,:]\p{N}+)+|[\p{L}\p{N}\p{M}]+(?:['’][\p{L}\p{M}]+)*/gu;
/** Scripts that write no spaces between words. */
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new (Intl as unknown as { Segmenter: new (locale: undefined, options: { granularity: 'word' }) => { segment(text: string): Iterable<{ segment: string; index: number }> } }).Segmenter(undefined, { granularity: 'word' }) : null;

/** The words of a text without its punctuation and Markdown signs. The same words on the screen and in the speech are equal. */
export function wordsOf(text: string): SpeechWord[] {
    const words: SpeechWord[] = [];
    const add = (run: string, from: number) => words.push({ text: run.normalize('NFC').toLowerCase().replace(/’/g, "'"), from, to: from + run.length });
    for (const match of text.matchAll(RUN)) {
        if (segmenter && UNSPACED.test(match[0])) for (const part of segmenter.segment(match[0])) add(part.segment, match.index! + part.index);
        else add(match[0], match.index!);
    }
    return words;
}

/** Markdown the voice should not read: code blocks, inline code marks, link targets, emphasis, horizontal rules, bullets. */
export const speakable = (markdown: string): string =>
    markdown
        // Remove code blocks entirely
        .replace(/```[\s\S]*?```/g, ' ')
        // Remove inline code ticks
        .replace(/`([^`]*)`/g, '$1')
        // Remove link targets, keep text: [text](url) -> text
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
        // Remove markdown headings: # Heading -> Heading
        .replace(/^\s{0,3}#{1,6}\s+/gm, '')
        // Remove markdown horizontal rules (---, ***, ___) so TTS never reads "minus minus minus"
        .replace(/^[ \t]*[-*_]{3,}[ \t]*$/gm, ' ')
        // Remove markdown table divider rows (e.g. |---|---|)
        .replace(/^[ \t]*\|?([ \t]*:?-+:?[ \t]*\|)+[ \t]*$/gm, ' ')
        // Remove markdown table cell pipes
        .replace(/\|/g, ' ')
        // Remove blockquote markers (> Quote)
        .replace(/^[ \t]*>\s*/gm, '')
        // Remove bullet markers at start of lines (* item, - item, + item)
        .replace(/^[ \t]*[-*+]\s+/gm, '')
        // Remove bold / italic formatting without destroying snake_case identifiers like execute_code
        .replace(/(\*\*|__)(.*?)\1/g, '$2')
        .replace(/[*~]{1,3}(?=\S)|(?<=\S)[*~]{1,3}/g, '')
        .replace(/(?<=^|\s)_(?=\S)(.*?)(?<=\S)_(?=\s|$|[.,!?;:।])/g, '$1')
        // Replace multiple dashes or em-dashes with a natural pause
        .replace(/-{2,}|[—–]/g, ', ')
        // Collapse whitespace
        .replace(/[ \t]{2,}/g, ' ')
        .trim();

/** How long each word takes, against the others. */
export function wordWeights(words: SpeechWord[]): number[] {
    return words.map(({ text }) => {
        const letters = [...text.replace(/[\p{M}\p{N}]/gu, '')].length, digits = [...text.replace(/[^\p{N}]/gu, '')].length;
        // A digit is read as a word of its own
        return Math.max(2, letters) * (letters ? 1 : 0) + digits * 4 || 2;
    });
}

/** Loudness is looked at in steps of this length (seconds). */
const STEP = 0.01;
/** A quiet part this long is a pause; a shorter one is inside a word. */
const PAUSE = 0.12;
/** Quiet against the loudest step of the sentence. */
const QUIET = 0.06;

/** Where a sentence has sound and where it is silent. Its parts are added as they arrive. */
export class SoundCurve {
    /** No more parts come. */
    complete = false;
    private readonly loud: number[] = [];
    private rest = { sum: 0, count: 0 };
    private sounding: number[] | null = null;
    private quiet: number[] = [];

    /** For a sound that is not known: loud from its beginning to its end. */
    static even(seconds: number): SoundCurve {
        const curve = Object.assign(new SoundCurve(), { complete: true });
        curve.loud.push(...new Array<number>(Math.max(1, Math.round(seconds / STEP))).fill(1));
        return curve;
    }

    add(samples: Float32Array, rate: number): this {
        const step = Math.max(1, Math.round(rate * STEP));
        for (const sample of samples) {
            this.rest.sum += sample * sample;
            if (++this.rest.count === step) { this.loud.push(Math.sqrt(this.rest.sum / step)); this.rest = { sum: 0, count: 0 }; }
        }
        this.sounding = null;
        return this;
    }

    /** Seconds with sound before a moment of the sentence; without a moment, in all of it that is known. */
    heard(until = Infinity): number {
        const before = this.sounding ??= this.count();
        const at = Math.min(until / STEP, before.length - 1), low = Math.floor(at);
        return (before[low] + ((before[low + 1] ?? before[low]) - before[low]) * (at - low)) * STEP;
    }

    /** How loud the sound is at a moment (root mean square of its samples). */
    loudness(seconds: number): number { return this.loud[Math.floor(seconds / STEP)] ?? 0; }

    /** Seconds with sound before each pause. */
    pauses(): number[] { this.heard(); return this.quiet; }

    /** Steps with sound before each step. */
    private count(): number[] {
        const least = Math.max(0.002, this.loud.reduce((most, step) => Math.max(most, step), 0) * QUIET), voiced = this.loud.map(step => step > least);
        const quiet: { from: number; to: number }[] = [];
        for (let from = 0; from < voiced.length;) {
            let to = from;
            while (to < voiced.length && !voiced[to]) to++;
            if (from > 0 && to < voiced.length && to > from) { if ((to - from) * STEP < PAUSE) voiced.fill(true, from, to); else quiet.push({ from, to }); }
            from = to + 1;
        }
        const before = [0];
        for (const sound of voiced) before.push(before.at(-1)! + Number(sound));
        this.quiet = quiet.map(({ from }) => before[from] * STEP);
        return before;
    }
}

/** A sentence that is read aloud. */
export interface SpokenText { text: string; words: SpeechWord[]; weights: number[]; /** Words with a sign behind them where a voice pauses. */ stops: number[] }

export function spokenText(text: string): SpokenText {
    const words = wordsOf(text);
    return { text, words, weights: wordWeights(words), stops: words.flatMap((word, at) => at + 1 < words.length && /[.,!?;:।…،؛؟、。，！？；：—–]/.test(text.slice(word.to, words[at + 1].from)) ? [at] : []) };
}

/** A place that is known in the text and in the sound: words before it, and seconds of sound before it. */
interface Anchor { words: number; heard: number }
/** What it costs to leave a pause or a sign without a partner, against seconds that a part is longer or shorter than its words. */
const ALONE = 0.2;

/**
 * Which pause belongs to which sign of the text. All are chosen together: each part between two of them should last as
 * long as its words weigh. A pause without a sign (a breath) and a sign without a pause (often a comma) are left out.
 */
function anchorsOf({ weights, stops }: SpokenText, pauses: number[], length: number): Anchor[] {
    const before = [0];
    for (const weight of weights) before.push(before.at(-1)! + weight);
    const pace = length / before.at(-1)!, end: Anchor = { words: weights.length, heard: length };
    interface Step { at: Anchor; cost: number; from: Step | null; stop: number; pause: number }
    const steps: Step[] = [{ at: { words: 0, heard: 0 }, cost: 0, from: null, stop: -1, pause: -1 }];
    const best = (at: Anchor, stop: number, pause: number): Step => {
        let found: Step | null = null;
        for (const from of steps) {
            if (from.stop >= stop || from.pause >= pause) continue;
            const expected = (before[at.words] - before[from.at.words]) * pace, off = at.heard - from.at.heard - expected;
            const cost = from.cost + off * off / Math.max(0.2, expected) + ALONE * (stop - from.stop + pause - from.pause - 2);
            if (!found || cost < found.cost) found = { at, cost, from, stop, pause };
        }
        return found!;
    };
    stops.forEach((word, stop) => pauses.forEach((heard, pause) => {
        // Only places that are near each other: a long text has thousands of pairs
        if (Math.abs(heard - before[word + 1] * pace) < 1 + length * 0.1) steps.push(best({ words: word + 1, heard }, stop, pause));
    }));
    const anchors = [end];
    for (let at = best(end, stops.length, pauses.length).from; at; at = at.from) anchors.unshift(at.at);
    return anchors;
}
const known = new WeakMap<SpokenText, { length: number; anchors: Anchor[] }>();

/**
 * Index of the word that is heard at a moment (seconds) of a sentence. `length`: seconds of sound in the whole sentence,
 * estimated while not all of it is there. Between two anchors each word takes its share by its weight, so an error does
 * not go on behind the next pause.
 */
export function wordAt(spoken: SpokenText, curve: SoundCurve, seconds: number, length = curve.heard()): number {
    if (!spoken.words.length || !length) return spoken.words.length ? 0 : -1;
    let found = known.get(spoken);
    if (found?.length !== length) known.set(spoken, found = { length, anchors: anchorsOf(spoken, curve.pauses(), length) });
    const heard = curve.heard(seconds), next = Math.max(1, found.anchors.findIndex(anchor => anchor.heard > heard)), last = found.anchors.at(-1)!;
    if (heard >= last.heard) return spoken.words.length - 1;
    const from = found.anchors[next - 1], to = found.anchors[next], share = (heard - from.heard) / (to.heard - from.heard);
    let left = share * spoken.weights.slice(from.words, to.words).reduce((sum, weight) => sum + weight, 0);
    for (let at = from.words; at < to.words; at++) if ((left -= spoken.weights[at]) < 0) return at;
    return to.words - 1;
}

/** The curve of a sound file; null when it cannot be decoded. */
export async function soundCurveOf(file: Blob): Promise<SoundCurve | null> {
    try {
        const sound = await new OfflineAudioContext(1, 1, 24_000).decodeAudioData(await file.arrayBuffer());
        return Object.assign(new SoundCurve().add(sound.getChannelData(0), sound.sampleRate), { complete: true });
    } catch { return null; }
}
