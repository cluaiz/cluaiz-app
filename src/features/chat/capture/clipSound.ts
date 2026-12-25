import { audioApi } from '../../../api/engine/audio/audio.api';
import { getSpeakerLanguages } from '../../../services/audio/speakerLanguages';
import { fileToDataUri } from '../utils/attachmentSerializer';

/** What was heard in a recording, and where in it something stands out from the noise of the room. */
export interface ClipSound {
    /** 16-bit PCM, one channel. */
    wav: Blob;
    spoken: { start: number; end: number }[];
}

/** Words and the second at which they begin. */
export interface SaidWords { at: number; text: string }

/** One WAV to text. `signal` ends the wait. */
export type SpeechToText = (wav: string, signal: AbortSignal) => Promise<string>;

/** All the words of a recording: a message must not wait longer for them. */
const WORDS_MS = 90_000;
const HEADER = 44;

/** The speech-to-text of calls and dictation: the model chosen in Settings, on this computer or where the user put it. */
export const speechToText: SpeechToText = async (file, signal) => {
    const languages = getSpeakerLanguages();
    return (await audioApi.transcriptions({ file, stream: false, ...(languages.length ? { languages } : {}) }, signal))?.text ?? '';
};

/** A part of a WAV as a WAV of its own. */
export async function cutWav(wav: Blob, start: number, end: number): Promise<Blob> {
    const head = await wav.slice(0, HEADER).arrayBuffer();
    const view = new DataView(head);
    const perSecond = view.getUint32(28, true), block = view.getUint16(32, true);
    const place = (seconds: number) => HEADER + Math.min(wav.size - HEADER, Math.max(0, Math.floor(seconds * perSecond / block) * block));
    const data = wav.slice(place(start), place(end));
    view.setUint32(4, HEADER - 8 + data.size, true);
    view.setUint32(40, data.size, true);
    return new Blob([head, data], { type: wav.type });
}

/** Words already heard, for a message that is sent a second time. */
const known = new WeakMap<ClipSound, SaidWords[]>();

/**
 * The words of a recording with their times. The Engine gives a text without times, so each spoken part goes to it alone
 * and its beginning is the time. Never throws: `complete` is false when a part failed or the time was up, and the words
 * until then are still there.
 */
export async function wordsOf(sound: ClipSound, listen: SpeechToText, limit = WORDS_MS): Promise<{ words: SaidWords[]; complete: boolean }> {
    const before = known.get(sound);
    if (before) return { words: before, complete: true };
    const words: SaidWords[] = [];
    const stop = new AbortController();
    let late: ReturnType<typeof setTimeout> | undefined;
    const over = new Promise<never>((_, refuse) => { late = setTimeout(() => { stop.abort(); refuse(new Error('Speech recognition took too long')); }, limit); });
    try {
        for (const { start, end } of sound.spoken) {
            const text = await Promise.race([over, cutWav(sound.wav, start, end).then(fileToDataUri).then(file => listen(file, stop.signal))]);
            if (text.trim()) words.push({ at: start, text: text.trim() });
        }
        known.set(sound, words);
        return { words, complete: true };
    } catch (error) {
        console.warn('[Capture] The sound of a recording was not turned into text:', error);
        return { words, complete: false };
    } finally {
        clearTimeout(late);
    }
}
