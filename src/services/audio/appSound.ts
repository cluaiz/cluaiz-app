/**
 * Every sound the App makes itself, so that an open microphone can tell it from the user: the voice of a call, Read
 * aloud, and the short signals. The echo canceller of the browser takes some of it away, how much depends on the
 * device, so nothing here counts on it.
 */
export interface AppSound {
    /** The words it speaks. */
    readonly text?: string;
    /** How loud it was so many seconds ago, as the root mean square of its samples (0 to 1), without `lower`. */
    loudness(ago: number): number;
    /** Quieter for a moment, at `LOW` of its volume: the user may be about to talk over it. */
    lower?(low: boolean): void;
    /** The user talks over it. Not set: it ends by itself. */
    stop?(): void;
}

/** A sound is still in the room, and on its way through the sound card, for this long (seconds). */
export const TAIL = 0.4;
/** The part of its volume that is left while the App listens whether the user talks over it. Measured, see the README of the call. */
export const LOW = 0.12;
/** Until a lowered sound is that quiet (seconds). */
const FADE = 0.1;
/** For a sound whose samples are not known: that of a normal voice. */
export const USUAL = 0.12;

const playing = new Set<AppSound>();
/** Sounds that have just ended: how loud they were, and until when they count (ms). */
let ended: { loud: number; until: number }[] = [];
/** Words that were spoken and are over now, of the last minute, which is as long as one recording can be. */
let spoken: { text: string; until: number }[] = [];
/** The last time the sounds were lowered, from when until when (ms). */
let low = { on: false, from: 0, until: 0 };
const part = (sound: AppSound, ago: number): number => {
    const time = performance.now() - ago * 1000;
    return sound.lower && time >= low.from + FADE * 1000 && (low.on || time < low.until) ? LOW : 1;
};
const loudest = (sound: AppSound): number => {
    let most = 0;
    for (let ago = 0; ago <= TAIL; ago += 0.02) most = Math.max(most, sound.loudness(ago) * part(sound, ago));
    return most;
};

export const appSound = {
    /** It is heard from now on, until the function that comes back is called. */
    begin(sound: AppSound): () => void {
        playing.add(sound);
        if (low.on) sound.lower?.(true);
        return () => {
            if (!playing.delete(sound)) return;
            const time = performance.now();
            ended.push({ loud: loudest(sound), until: time + TAIL * 1000 });
            if (sound.text) spoken = [...spoken.filter(({ until }) => until > time - 60_000), { text: sound.text, until: time }];
        };
    },

    /** A short signal of this length. */
    signal(seconds: number, loud = USUAL): void {
        setTimeout(this.begin({ loudness: () => loud }), seconds * 1000);
    },

    /** It is heard at this moment. */
    get on(): boolean { return playing.size > 0; },

    /** How loud the App was in the last moment: 0 in a pause of its voice, and when it is not heard. Also what is only left in the room counts. */
    now(): number {
        const time = performance.now();
        ended = ended.filter(({ until }) => until > time);
        return Math.max(0, ...[...playing].map(loudest), ...ended.map(({ loud }) => loud));
    },

    /** The words that sounded at any time since then (`performance.now()`). */
    textsSince(time: number): string[] {
        return [...spoken.filter(({ until }) => until + TAIL * 1000 > time), ...playing].flatMap(({ text }) => text ? [text] : []);
    },

    /** Makes the sounds quieter, also one that begins now, until it is taken back. */
    lower(on: boolean): void {
        if (on === low.on) return;
        low = on ? { on, from: performance.now(), until: 0 } : { ...low, on, until: performance.now() };
        for (const sound of playing) sound.lower?.(on);
    },

    stop(): void { this.lower(false); for (const sound of [...playing]) sound.stop?.(); },
};
