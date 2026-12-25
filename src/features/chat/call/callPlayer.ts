import type { VoiceChunk } from '../../../api/engine/voice/voice.api';
import { SoundCurve } from '../../../components/ui/speechWords';
import { LOW, TAIL, appSound } from '../../../services/audio/appSound';
import { loudness } from './callMicrophone';

/** What is heard now: how much of a sentence's sound was played, and where that sound is silent. */
export interface SoundPosition { sentence: number; seconds: number; curve: SoundCurve }

/** A part on the clock of the sound output, and the seconds of its sentence before it. */
interface Part { sentence: number; at: number; duration: number; before: number; curve: SoundCurve }

/** Room before the first sound and after a pause, so that the next chunk is there in time (seconds). */
const LEAD = 0.06;

/** Plays the chunks of an answer back to back. A pause between two chunks is a pause, not the end. */
export class CallPlayer {
    private context: AudioContext | null = null;
    private meter: AnalyserNode | null = null;
    private volume: GainNode | null = null;
    private readonly wave = new Uint8Array(256);
    private next = 0;
    private sources = new Set<AudioBufferSourceNode>();
    private parts: Part[] = [];
    private silent = () => {};

    /** Called from the click that starts the call: a browser lets a page play sound only then. */
    open(): void {
        if (this.context) return;
        this.context = new AudioContext();
        this.meter = this.context.createAnalyser();
        this.meter.fftSize = 256;
        this.volume = this.context.createGain();
        this.meter.connect(this.volume);
        this.volume.connect(this.context.destination);
        void this.context.resume().catch(() => { /* the first chunk tries again */ });
    }

    /** `heard` is called when the chunk was played to its end, never for one that was stopped. */
    play({ pcm_b64, rate, sentence, last }: VoiceChunk, heard: (samples: number) => void): void {
        this.open();
        const context = this.context!, binary = atob(pcm_b64), count = binary.length >> 1;
        const buffer = context.createBuffer(1, Math.max(1, count), rate), channel = buffer.getChannelData(0);
        for (let at = 0; at < count; at++) channel[at] = (((binary.charCodeAt(at * 2) | (binary.charCodeAt(at * 2 + 1) << 8)) << 16) >> 16) / 0x8000;
        if (context.state === 'suspended') void context.resume().catch(() => { /* no sound output: the turn can be stopped */ });
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(this.meter!);
        source.onended = () => { if (!this.sources.delete(source)) return; if (!this.sources.size) this.silent(); heard(count); };
        const at = this.next > context.currentTime ? this.next : context.currentTime + LEAD;
        source.start(at);
        this.next = at + buffer.duration;
        if (!this.sources.size) this.silent = appSound.begin({ loudness: ago => this.loudness(ago), lower: low => this.lower(low) });
        this.sources.add(source);
        const before = this.parts.at(-1), same = before?.sentence === (sentence ?? 0);
        if (before && !same) before.curve.complete = true;
        const curve = (same ? before!.curve : new SoundCurve()).add(channel, rate);
        curve.complete = last;
        this.parts.push({ sentence: sentence ?? 0, at, duration: buffer.duration, before: same ? before!.before + before!.duration : 0, curve });
    }

    /** The place in the answer that comes out of the speaker now; null before its first sound. Between two parts it stays at the end of the first. */
    position(): SoundPosition | null {
        const now = this.now(), part = this.partAt(now);
        return part ? { sentence: part.sentence, seconds: part.before + Math.min(now - part.at, part.duration), curve: part.curve } : null;
    }

    /** Seconds on the clock of what comes out of the speaker. */
    private now(): number { return this.context ? this.context.currentTime - (this.context.outputLatency || this.context.baseLatency || 0) : 0; }

    /** The last part that has begun at a moment. Parts that are over are kept while the room may still have them. */
    private partAt(time: number): Part | undefined {
        while (this.parts.length > 1 && this.parts[1].at <= this.now() - TAIL) this.parts.shift();
        return [...this.parts].reverse().find(part => part.at <= time);
    }

    private loudness(ago: number): number {
        const time = this.now() - ago, part = this.partAt(time);
        return part && time < part.at + part.duration ? part.curve.loudness(part.before + time - part.at) : 0;
    }

    /** Drops everything that was not played. */
    stop(): void {
        const playing = [...this.sources];
        this.sources.clear();
        this.silent();
        this.parts = [];
        this.next = 0;
        this.lower(false);
        for (const source of playing) { try { source.stop(); } catch { /* not started or ended */ } }
    }

    /** An answer is heard now. */
    get playing(): boolean { return this.sources.size > 0; }

    /** Quieter while the user may be about to talk over the answer. */
    lower(low: boolean): void {
        if (this.volume && this.context) this.volume.gain.setTargetAtTime(low ? LOW : 1, this.context.currentTime, 0.04);
    }

    level(): number {
        if (!this.meter || !this.sources.size) return 0;
        this.meter.getByteTimeDomainData(this.wave);
        return loudness(this.wave);
    }

    close(): void {
        this.stop();
        void this.context?.close().catch(() => { /* closed already */ });
        this.context = this.meter = this.volume = null;
    }
}
