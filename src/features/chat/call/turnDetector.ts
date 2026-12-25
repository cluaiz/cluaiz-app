import { CALL_RATE } from './callMicrophone';

/** Samples of one decision, 20 ms. */
const FRAME = CALL_RATE / 50, FRAME_MS = 20;
/** Speech is this much louder than the room, and never quieter than `LEAST`. */
const OVER_ROOM = 3, STILL_OVER_ROOM = 2, LEAST = 0.012, STILL_LEAST = 0.007;
/** A room louder than this is taken for speech that began at once. */
const LOUDEST_ROOM = 0.045;
/** The room is the quietest 60 ms of the last 5 s. */
const SMOOTH = 3, BLOCK = 10, BLOCKS = 25;
/** Voice this long is somebody talking; a click or a cough is shorter. */
const BEGIN_MS = 140;
/** Over an answer it takes longer, so a short "yes" or "hmm" while listening does not cut it off. */
const INTERRUPT_MS = 440;
const OVER_ANSWER = 1.2;
/**
 * At `maybe` the App makes its own voice quieter. An echo gets quieter with it, a person does not: only voice above
 * what the echo can be by then counts, and it takes this much. Without it for `ECHO_ONLY_MS` it was the echo, which
 * is then known to be that loud.
 */
const SURE_MS = 140, ECHO_ONLY_MS = 1200;
/** So much louder than the echo has been, it is a person without that proof. */
const FAR_OVER_ECHO = 8;
/**
 * How much of its own sound the App finds again in the microphone (loudness there, against loudness as it was played):
 * what is assumed first, and then the lower quarter of the last blocks of 0.3 s, so that a user who talks over it is
 * not learned as an echo. The user is louder than that by `OVER_ECHO`. Measured with real speech, see README.
 */
const ECHO = 0.3, ECHO_BLOCK = 15, ECHO_BLOCKS = 9, OVER_ECHO = 1.3;
/** Sound that is played quieter than this says nothing about its echo. */
const PLAYED = 0.02;
/** Silence after which the user has finished. */
const END_MS = 700;
/** Less voice than this in the whole recording was noise. */
const LEAST_VOICE_MS = 200;
/** Kept from before the voice was noticed, so the first sound of a word is not lost. */
const BEFORE_MS = 300;
/**
 * What the speech check says (`speechCheck.ts`): from here on a sound is speech, down to there speech goes on, and it takes
 * this much of it. While an answer is made more is asked for, because a mistake then costs the answer, and over one that is
 * heard still more, so that a "hmm" does not stop it in a loud room either. See README.
 */
const SPEECH = 0.65, SURE_SPEECH = 0.8, SPEECH_DROP = 0.15, SPEECH_MS = 160, SURE_SPEECH_MS = 200, OVER_SPEECH_MS = 300;
/** So much speech is remembered: a word that was no interruption is forgotten after that time. */
const MOST_SPEECH_MS = 300;
/** Kept from before the check found speech: its first sounds are often not known as speech yet. The loud noise before that is not kept. */
const BEFORE_SPEECH_MS = 500;
/** Without speech for this long the user has finished, however loud the room is. */
const NO_SPEECH_MS = 1000;

export type Heard =
    /** The user began to talk; `samples` hold it from its first sound. */
    | { type: 'begin'; samples: Int16Array }
    /** The user has finished, after so much voice (ms). */
    | { type: 'end'; voice: number }
    /** It was only noise. */
    | { type: 'noise' }
    /** Over an answer: something is heard that may become an interruption, or it was none. */
    | { type: 'maybe' } | { type: 'nothing' };

const root = (samples: Int16Array) => {
    let sum = 0;
    for (const sample of samples) sum += sample * sample;
    return Math.sqrt(sum / samples.length) / 0x8000;
};

/**
 * Finds the user's turns in the microphone by loudness against the room and by what the speech check says, for any language. It decides nothing about
 * the call: it says when a voice begins and ends.
 */
export class TurnDetector {
    private rest = new Int16Array(0);
    private before: Int16Array[] = [];
    private recent: number[] = [];
    private blocks: number[] = [];
    private low = Infinity;
    private count = 0;
    private talking = false;
    private maybe = false;
    /** Voice of the attempt or the turn, and how long the attempt lasts. */
    private voice = 0;
    private attempt = 0;
    private quiet = 0;
    /** The attempt over an answer: its loudest moment, how loud the App was then, the voice that is no echo, and how long it is tried. */
    private peak = 0;
    private peakPlayed = 0;
    private sure = 0;
    private tried = 0;
    private echoes: number[] = [];
    /** Measured during the attempt that runs. It may be the user, so it counts only when the attempt was none. */
    private doubted: number[] = [];
    private echoBlock = { count: 0, level: 0, played: 0 };
    /** How likely the samples are speech; undefined: nobody checks it, and loudness decides alone. */
    private speech: number | undefined;
    private careful = false;
    /** Speech in the attempt or the turn, how long ago it began, and how long there has been none. */
    private spoken = 0;
    private since = 0;
    private unspoken = 0;

    /**
     * Takes samples of any length. `answering`: the App is heard now. `played`: how loud it was in the last moment, also when
     * it has just ended. `speech`: what the speech check says of these samples, 0 to 1. `careful`: an answer is being made, so
     * only sure speech counts, as over one that is heard.
     */
    push(samples: Int16Array, answering: boolean, played = 0, speech?: number, careful = answering): Heard[] {
        this.speech = speech;
        this.careful = careful || answering;
        const all = new Int16Array(this.rest.length + samples.length), heard: Heard[] = [];
        all.set(this.rest);
        all.set(samples, this.rest.length);
        let at = 0;
        for (; at + FRAME <= all.length; at += FRAME) {
            const event = this.frame(all.slice(at, at + FRAME), answering, played);
            if (event) heard.push(event);
        }
        this.rest = all.slice(at);
        return heard;
    }

    /** Forgets the turn, not the room. */
    reset(): void {
        this.talking = this.maybe = false;
        this.voice = this.attempt = this.quiet = this.peak = this.peakPlayed = this.sure = this.tried = 0;
        this.spoken = this.since = this.unspoken = 0;
        this.forget();
        this.before = [];
        this.rest = new Int16Array(0);
    }

    private frame(samples: Int16Array, answering: boolean, played: number): Heard | null {
        const level = root(samples), room = this.room(level), echo = this.echo(level, played), checked = this.speech !== undefined;
        this.countSpeech();
        if (this.talking) {
            const over = checked && this.unspoken >= NO_SPEECH_MS;
            if (!over && level > Math.max(STILL_LEAST, room * STILL_OVER_ROOM, echo)) { this.voice += FRAME_MS; this.quiet = 0; return null; }
            this.quiet += FRAME_MS;
            if (!over && this.quiet < END_MS) return null;
            const voice = this.voice;
            this.reset();
            // What the check took for speech is no noise, however quiet the word was
            return checked || voice >= LEAST_VOICE_MS ? { type: 'end', voice } : { type: 'noise' };
        }
        this.before.push(samples);
        const loud = level > Math.max(Math.max(LEAST, room * OVER_ROOM) * (answering ? OVER_ANSWER : 1), echo);
        // Words have short gaps: a quiet frame takes back what a loud one gave
        this.voice = Math.max(0, this.voice + (loud ? FRAME_MS : -FRAME_MS));
        // A noise is not turned down and can go on; when it ends, the voice of it is soon forgotten
        if (checked) this.voice = Math.min(this.voice, INTERRUPT_MS);
        this.attempt = this.voice ? this.attempt + FRAME_MS : 0;
        const person = !answering || this.person(level, played, loud);
        const kept = checked ? Math.min(this.attempt, this.since + BEFORE_SPEECH_MS - BEFORE_MS) : this.attempt, keep = Math.ceil((kept + BEFORE_MS) / FRAME_MS);
        if (this.before.length > keep) this.before.splice(0, this.before.length - keep);
        if (person && this.voice >= (answering ? INTERRUPT_MS : BEGIN_MS) && this.speaks(answering ? OVER_SPEECH_MS : this.careful ? SURE_SPEECH_MS : SPEECH_MS)) {
            const whole = new Int16Array(this.before.length * FRAME);
            this.before.forEach((part, index) => whole.set(part, index * FRAME));
            this.before = [];
            this.talking = true;
            this.maybe = false;
            this.quiet = 0;
            this.forget();
            return { type: 'begin', samples: whole };
        }
        if (answering && !this.maybe && this.voice >= BEGIN_MS && this.speaks(SPEECH_MS)) { this.maybe = true; return { type: 'maybe' }; }
        if (this.maybe && this.tried >= ECHO_ONLY_MS && !person) {
            this.echoes = Array(ECHO_BLOCKS).fill(this.peak / this.peakPlayed);
            this.doubted = [];
            this.voice = 0;
        }
        if (!this.voice && this.doubted.length) this.echoes = [...this.echoes, ...this.doubted.splice(0)].slice(-ECHO_BLOCKS);
        // The speech is over, and only the noise around it goes on: that does not hold the voice down
        if (this.maybe && (!this.voice || !this.speaks(FRAME_MS))) { this.maybe = false; this.sure = this.tried = 0; return { type: 'nothing' }; }
        return null;
    }

    private countSpeech(): void {
        if (this.speech === undefined) return;
        const speaks = this.speech >= (this.careful && !this.talking ? SURE_SPEECH : SPEECH) - (this.talking || this.spoken ? SPEECH_DROP : 0);
        this.unspoken = speaks ? 0 : this.unspoken + FRAME_MS;
        // A tone or a cough is taken for speech for moments; words are speech most of the time
        this.spoken = Math.max(0, Math.min(this.spoken, MOST_SPEECH_MS) + (speaks ? FRAME_MS : -FRAME_MS));
        this.since = this.spoken ? this.since + FRAME_MS : 0;
    }

    private speaks(ms: number): boolean { return this.speech === undefined || this.spoken >= ms; }

    /** Whether the attempt is a person and cannot be the App's own voice. */
    private person(level: number, played: number, loud: boolean): boolean {
        if (!this.voice) { this.peak = this.peakPlayed = this.sure = this.tried = 0; return false; }
        // Until the quieter voice has arrived in the microphone, all that is heard may be echo
        if (!this.maybe || played > this.peakPlayed / 2) {
            this.peak = Math.max(this.peak, level);
            this.peakPlayed = Math.max(this.peakPlayed, played);
        }
        if (!this.peakPlayed || this.peak > this.peakPlayed * this.known() * FAR_OVER_ECHO) return true;
        if (this.maybe) this.tried += FRAME_MS;
        if (this.maybe && loud && level > played * this.peak / this.peakPlayed * OVER_ECHO) this.sure += FRAME_MS;
        return this.sure >= SURE_MS;
    }

    /** How loud the App's own sound can be in the microphone now. */
    private echo(level: number, played: number): number {
        if (!played) return 0;
        const block = this.echoBlock;
        if (played > PLAYED && !this.talking) {
            block.level = Math.max(block.level, level);
            block.played = Math.max(block.played, played);
            if (++block.count === ECHO_BLOCK) {
                this.doubted.push(block.level / block.played);
                this.echoBlock = { count: 0, level: 0, played: 0 };
            }
        }
        return played * this.known() * OVER_ECHO;
    }

    /** What was measured while the user talked says nothing about the echo. */
    private forget(): void {
        this.doubted = [];
        this.echoBlock = { count: 0, level: 0, played: 0 };
    }

    /** How much of its own sound the App finds again in the microphone. */
    private known(): number {
        const sorted = [...this.echoes].sort((a, b) => a - b);
        return sorted.length > 1 ? sorted[sorted.length >> 2] : ECHO;
    }

    private room(level: number): number {
        this.recent.push(level);
        if (this.recent.length > SMOOTH) this.recent.shift();
        if (this.recent.length === SMOOTH) this.low = Math.min(this.low, this.recent.reduce((sum, item) => sum + item, 0) / SMOOTH);
        if (++this.count % BLOCK === 0 && this.low !== Infinity) {
            this.blocks.push(this.low);
            if (this.blocks.length > BLOCKS) this.blocks.shift();
            this.low = Infinity;
        }
        return Math.min(LOUDEST_ROOM, this.blocks.length ? Math.min(...this.blocks) : 0);
    }
}
