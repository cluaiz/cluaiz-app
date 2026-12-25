import { speakable, spokenText, wordAt, type SpokenText } from '../../../components/ui/speechWords';
import { useSpeechHighlightStore } from '../../../store/chat/useSpeechHighlightStore';
import type { CallEvent } from '../utils/callState';
import type { SoundPosition } from './callPlayer';

/** Number of a word in what the voice reads of the sentence, split at white space; start, end: ms from the first sample of the sentence. */
export type WordTime = [word: number, start: number, end: number];

interface Sentence { spoken: SpokenText; /** Told by the Engine: the first letter of a word and its start. A long sentence gets them in several parts. */ times: { from: number; start: number }[] }

/** Seconds that one unit of a word's weight takes, until sentences of this call have shown it. */
const PACE = 0.075;

const whole = (weights: number[]) => weights.reduce((sum, weight) => sum + weight, 0);

/**
 * Tells the painter which word of the answer is heard now. The place comes from the sound that has really been played
 * (`CallPlayer.position`), never from a timer of its own, so an interrupt, a late part and a stopped sound output need
 * no handling here. What is asked for each frame is only: which sentence, and how much of its sound is over.
 */
export class SpokenWord {
    private readonly sentences = new Map<number, Sentence>();
    private row: string | null = null;
    /** A turn is answered: its rows are marked. */
    private on = false;
    private frame: number | null = null;
    private at = { sentence: -1, word: 0 };
    private pace = PACE;
    private measured = new Set<number>();

    constructor(private readonly position: () => SoundPosition | null) {}

    /** A sentence as it is written, and in the words the voice reads when the Engine tells them. */
    text(sentence: number, text: string, spoken?: string): void {
        const said = spoken ?? speakable(text);
        if (said.trim()) this.sentences.set(sentence, { spoken: spokenText(said), times: [] });
    }

    times(sentence: number, times: WordTime[]): void {
        const known = this.sentences.get(sentence);
        if (!known) return;
        const places = [...known.spoken.text.matchAll(/\S+/g)].map(word => word.index!);
        known.times.push(...times.filter(([word]) => word in places).map(([word, start]) => ({ from: places[word], start })));
    }

    /** The row that shows the answer: the growing one, later the logged one. */
    show(row: string): void {
        const before = this.row, store = useSpeechHighlightStore.getState();
        this.row = row;
        if (!this.on || before === row) return;
        if (before && store.activeMessageId === before) store.moveTo(row); else store.expect(row);
    }

    /** What happens in the call. Every end of a turn makes the text normal at once. */
    follow({ type }: CallEvent): void {
        if (type === 'send' || type === 'report') this.start();
        else if (type === 'audio') { if (this.on && this.frame === null) this.tick(); }
        else if (['talk', 'cancel', 'listen', 'stopped', 'pause', 'end', 'close'].includes(type)) this.stop();
    }

    private start(): void { this.stop(); this.on = true; }

    stop(): void {
        if (this.frame !== null) cancelAnimationFrame(this.frame);
        this.frame = null;
        if (this.row) useSpeechHighlightStore.getState().clear(this.row);
        this.on = false;
        this.row = null;
        this.at = { sentence: -1, word: 0 };
        for (const kept of [this.sentences, this.measured]) kept.clear();
    }

    private tick = (): void => {
        this.frame = requestAnimationFrame(this.tick);
        const now = this.position(), store = useSpeechHighlightStore.getState();
        if (!now || !this.row) return;
        const sentence = this.sentences.get(now.sentence);
        // Its text is on the way: the mark stays where it is
        if (!sentence?.spoken.words.length) return;
        // The estimate gets better with each part of the sound; the mark never goes back
        const word = now.sentence === this.at.sentence ? Math.max(this.at.word, this.wordOf(sentence, now)) : this.wordOf(sentence, now);
        if (now.sentence !== this.at.sentence) store.setActiveSentence({ messageId: this.row, sentenceText: sentence.spoken.text, sentenceIndex: now.sentence });
        this.at = { sentence: now.sentence, word };
        store.updateWordProgress(word, sentence.spoken.words[word].text);
    };

    private wordOf({ spoken, times }: Sentence, { sentence, seconds, curve }: SoundPosition): number {
        if (times.length) {
            const now = [...times].reverse().find(({ start }) => start <= seconds * 1000) ?? times[0], at = spoken.words.findIndex(word => word.to > now.from);
            return at < 0 ? spoken.words.length - 1 : at;
        }
        const known = curve.heard(), all = whole(spoken.weights);
        if (curve.complete && known && !this.measured.has(sentence)) { this.measured.add(sentence); this.pace += (known / all - this.pace) / Math.min(4, this.measured.size); }
        return wordAt(spoken, curve, seconds, curve.complete ? known : Math.max(known, all * this.pace));
    }
}
