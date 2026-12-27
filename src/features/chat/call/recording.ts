import type { VoicePacket } from '../../../api/engine/voice/voice.api';
import { CALL_RATE } from './callMicrophone';

const FRAME = 512, MOST_FRAMES = 8;
/** Fewer frames than this wait for more while the user talks (64 ms). */
const LEAST_FRAMES = 2;
/** The Engine takes 60 s for one utterance. */
const MOST_SAMPLES = 60 * CALL_RATE;

export function base64Of(samples: Int16Array): string {
    const bytes = new Uint8Array(samples.length * 2), view = new DataView(bytes.buffer);
    samples.forEach((sample, at) => view.setInt16(at * 2, sample, true));
    let binary = '';
    for (let at = 0; at < bytes.length; at += 8192) binary += String.fromCharCode(...bytes.subarray(at, at + 8192));
    return btoa(binary);
}

/** One press of the talk button: samples in, packets out in the sizes the Engine takes. */
export class Recording {
    /** Every packet of this recording, in order; a refused one can be found again by its number. */
    readonly packets: VoicePacket[] = [];
    ended = false;
    /** When its first sample was heard (`performance.now()`). */
    from = performance.now();
    dropped = false;
    private waiting: Int16Array[] = [];
    private held = 0;
    private total = 0;
    private wake: (() => void) | null = null;

    /** `before`: what the user said earlier and nobody was sent yet; this recording goes on behind it. */
    constructor(private readonly before?: Int16Array) { if (before) this.add(before); }

    /** Goes on behind this one, of which nothing was sent. */
    goOn(): Recording { return new Recording(this.take(this.held)); }
    /** Only what was said earlier, as a finished recording; null when there is nothing. */
    earlier(): Recording | null {
        if (!this.before) return null;
        const recording = new Recording(this.before);
        recording.end();
        return recording;
    }

    /** Takes samples; true when the 60 s are full. */
    add(samples: Int16Array): boolean {
        if (this.ended || this.dropped) return false;
        // What was kept from before the voice was noticed comes at once
        if (!this.total) this.from -= samples.length / CALL_RATE * 1000;
        const taken = samples.subarray(0, MOST_SAMPLES - this.total);
        this.waiting.push(taken);
        this.held += taken.length;
        this.total += taken.length;
        this.stir();
        return this.total >= MOST_SAMPLES;
    }
    end(): void { this.ended = true; this.stir(); }
    drop(): void { this.dropped = true; this.waiting = []; this.stir(); }

    /** The next packet; null when the recording is over or nothing was recorded. Waits while there is too little. */
    async next(epoch: number, seq: number, credit: number): Promise<VoicePacket | null> {
        for (;;) {
            if (this.dropped || this.packets.at(-1)?.final || (this.ended && !this.total)) return null;
            const most = Math.max(1, Math.min(MOST_FRAMES, credit)) * FRAME, frames = Math.floor(this.held / FRAME);
            const final = this.ended && this.held <= most;
            if (final || this.ended || frames >= LEAST_FRAMES) {
                const packet = { epoch, seq, pcm_b64: base64Of(this.take(final ? this.held : Math.min(most, frames * FRAME))), final };
                this.packets.push(packet);
                return packet;
            }
            await new Promise<void>(resolve => { this.wake = resolve; });
        }
    }

    private take(size: number): Int16Array {
        const out = new Int16Array(size);
        for (let at = 0; at < size;) {
            const first = this.waiting[0], part = first.subarray(0, size - at);
            out.set(part, at);
            at += part.length;
            if (part.length === first.length) this.waiting.shift(); else this.waiting[0] = first.subarray(part.length);
        }
        this.held -= size;
        return out;
    }
    private stir(): void { this.wake?.(); this.wake = null; }
}
