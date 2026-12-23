import type { VoiceChunk } from '../../../api/engine/voice/voice.api';
import { loudness } from './callMicrophone';

/** Room before the first sound and after a pause, so that the next chunk is there in time (seconds). */
const LEAD = 0.06;

/** Plays the chunks of an answer back to back. A pause between two chunks is a pause, not the end. */
export class CallPlayer {
    private context: AudioContext | null = null;
    private meter: AnalyserNode | null = null;
    private readonly wave = new Uint8Array(256);
    private next = 0;
    private sources = new Set<AudioBufferSourceNode>();

    /** Called from the click that starts the call: a browser lets a page play sound only then. */
    open(): void {
        if (this.context) return;
        this.context = new AudioContext();
        this.meter = this.context.createAnalyser();
        this.meter.fftSize = 256;
        this.meter.connect(this.context.destination);
        void this.context.resume().catch(() => { /* the first chunk tries again */ });
    }

    /** `heard` is called when the chunk was played to its end, never for one that was stopped. */
    play({ pcm_b64, rate }: VoiceChunk, heard: (samples: number) => void): void {
        this.open();
        const context = this.context!, binary = atob(pcm_b64), count = binary.length >> 1;
        const buffer = context.createBuffer(1, Math.max(1, count), rate), channel = buffer.getChannelData(0);
        for (let at = 0; at < count; at++) channel[at] = (((binary.charCodeAt(at * 2) | (binary.charCodeAt(at * 2 + 1) << 8)) << 16) >> 16) / 0x8000;
        if (context.state === 'suspended') void context.resume().catch(() => { /* no sound output: the turn can be stopped */ });
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(this.meter!);
        source.onended = () => { if (this.sources.delete(source)) heard(count); };
        const at = this.next > context.currentTime ? this.next : context.currentTime + LEAD;
        source.start(at);
        this.next = at + buffer.duration;
        this.sources.add(source);
    }

    /** Drops everything that was not played. */
    stop(): void {
        const playing = [...this.sources];
        this.sources.clear();
        this.next = 0;
        for (const source of playing) { try { source.stop(); } catch { /* not started or ended */ } }
    }

    level(): number {
        if (!this.meter || !this.sources.size) return 0;
        this.meter.getByteTimeDomainData(this.wave);
        return loudness(this.wave);
    }

    close(): void {
        this.stop();
        void this.context?.close().catch(() => { /* closed already */ });
        this.context = this.meter = null;
    }
}
