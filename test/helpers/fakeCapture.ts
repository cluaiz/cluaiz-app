import type { CaptureChoice } from '../../src/features/chat/capture/nativeCapture.ts';

/**
 * Stands in for the native capture commands (app/src-tauri/src/features/capture/README.md) at the Tauri boundary: the
 * page's own code, packets included, runs as it is. One clip is held at a time, as in the native part.
 */
export interface FakeCapture {
    calls: { command: string; mode?: string; options?: any; id?: string; cancel?: boolean }[];
    /** Clips the native side still holds. */
    held: Set<string>;
    support: object;
    /** What the user chooses on the bar; without a microphone state it is the one the bar opened with. */
    choice: (Omit<CaptureChoice, 'microphone'> & { microphone?: boolean }) | null;
    /** The user switches the microphone, in the bar or while recording. */
    switchMicrophone(on: boolean): void;
    /** Runs while the bar is open. */
    whileOpen?: () => void | Promise<void>;
    screenshot: 'cancel' | { error: string } | Uint8Array;
    record: 'cancel' | { error: string } | { seconds: number; mp4: Uint8Array; mime?: string; pictures: { time: number; jpeg: Uint8Array }[];
        /** What was heard, and why sound is missing. */
        sound?: { wav: Uint8Array; spoken: { start: number; end: number }[] }; notice?: string };
    /** `capture_take` fails with this sentence. */
    takeError?: string;
    /** Runs while the user "chooses the area", for example to open another chat. */
    during?: () => void | Promise<void>;
}

export function packet(header: object, bytes = new Uint8Array()): ArrayBuffer {
    const head = new TextEncoder().encode(JSON.stringify(header));
    const out = new Uint8Array(4 + head.length + bytes.length);
    new DataView(out.buffer).setUint32(0, head.length, true);
    out.set(head, 4);
    out.set(bytes, 4 + head.length);
    return out.buffer;
}

/** The page listens for the switch once per start, so every stand-in reaches the same listeners. */
const callbacks: ((event: any) => void)[] = [];
const heard: ((event: any) => void)[] = [];

/** A WAV as the native part makes it: 16 kHz, one channel, 16 bits, each sample `value`. */
export function wav(seconds: number, value = 1000): Uint8Array {
    const data = Math.round(seconds * 16_000) * 2, out = new Uint8Array(44 + data), view = new DataView(out.buffer);
    const text = (at: number, letters: string) => [...letters].forEach((letter, i) => { out[at + i] = letter.charCodeAt(0); });
    text(0, 'RIFF'); view.setUint32(4, 36 + data, true); text(8, 'WAVEfmt '); view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, 16_000, true); view.setUint32(28, 32_000, true);
    view.setUint16(32, 2, true); view.setUint16(34, 16, true); text(36, 'data'); view.setUint32(40, data, true);
    for (let at = 44; at < out.length; at += 2) view.setInt16(at, value, true);
    return out;
}

export function fakeCapture(): FakeCapture {
    const fake: FakeCapture = {
        switchMicrophone: on => heard.forEach(tell => tell({ event: 'capture-microphone', id: 1, payload: { on } })),
        calls: [], held: new Set(),
        support: { screenshot: true, record: true, formats: ['mp4', 'gif', 'frames', 'sound'], reason: null },
        choice: { take: 'screenshot', mode: 'area' },
        screenshot: new Uint8Array([1, 2, 3]),
        record: { seconds: 12, mp4: new Uint8Array([9, 9]), pictures: Array.from({ length: 12 }, (_, i) => ({ time: i, jpeg: new Uint8Array([i]) })) },
    };
    const run = async (command: string, args: any = {}) => {
        if (command === 'plugin:event|listen') { if (args.event === 'capture-microphone') heard.push(callbacks[args.handler]); return args.handler; }
        fake.calls.push({ command, ...args });
        const result = command === 'capture_screenshot' ? fake.screenshot : fake.record;
        if (command === 'capture_support') return fake.support;
        if (command === 'capture_choose') { await fake.whileOpen?.(); return fake.choice && { microphone: args.options.microphone, ...fake.choice }; }
        if (command === 'capture_drop') { fake.held.delete(args.id); return; }
        if (command === 'capture_stop') return;
        if (command === 'capture_screenshot' || command === 'capture_record') {
            // As the native part: a missing or unknown mode is an error, and a video is no free form
            if (!['area', 'window', 'screen', 'free'].includes(args.mode)) throw `invalid args \`mode\` for command \`${command}\``;
            if (command === 'capture_record' && args.mode === 'free') throw 'A video is always a rectangle. Choose an area, a window or the full screen.';
            await fake.during?.();
            if (typeof result === 'object' && 'error' in result) throw result.error;
        }
        if (command === 'capture_screenshot') {
            return result === 'cancel' ? packet({ cancelled: true }) : packet({ cancelled: false, mime: 'image/png', width: 1, height: 1 }, result as Uint8Array);
        }
        if (result === 'cancel') return { cancelled: true };
        const clip = result as Exclude<FakeCapture['record'], 'cancel' | { error: string }>;
        if (command === 'capture_record') {
            fake.held.add('clip');
            return { cancelled: false, id: 'clip', seconds: clip.seconds, width: 1, height: 1, ended: 'stop', sound: Boolean(clip.sound), notice: clip.notice ?? null, sizes: { mp4: clip.mp4.length } };
        }
        if (command !== 'capture_take') throw new Error(`Unknown command ${command}`);
        if (fake.takeError) throw fake.takeError;
        if (!fake.held.has(args.options.id)) throw 'This recording is no longer there. Record it again.';
        if (args.options.as === 'mp4') return packet({ mime: clip.mime ?? 'video/mp4', width: 1, height: 1, seconds: clip.seconds }, clip.mp4);
        if (args.options.as === 'sound') {
            if (!clip.sound) throw 'This recording has no sound.';
            return packet({ mime: 'audio/wav', seconds: clip.seconds, spoken: clip.sound.spoken }, clip.sound.wav);
        }
        let offset = 0;
        const frames = clip.pictures.slice(0, args.options.count).map(p => { const frame = { time: p.time, offset, length: p.jpeg.length }; offset += p.jpeg.length; return frame; });
        const bytes = new Uint8Array(offset);
        frames.forEach((frame, i) => bytes.set(clip.pictures[i].jpeg, frame.offset));
        return packet({ mime: 'image/jpeg', width: 1, height: 1, frames }, bytes);
    };
    const holder: any = globalThis;
    holder.window ??= holder;
    holder.window.__TAURI_INTERNALS__ = { invoke: run, transformCallback: (callback: (event: any) => void) => callbacks.push(callback) - 1 };
    return fake;
}
