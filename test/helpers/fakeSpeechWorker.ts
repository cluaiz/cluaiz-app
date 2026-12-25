import fs from 'node:fs';
import { SpeechNet } from '../../src/features/chat/call/silero';

const FOLDER = 'src/features/chat/call/';
export const weights = (): ArrayBuffer => { const file = fs.readFileSync(`${FOLDER}silero_vad_16k.safetensors`); return file.buffer.slice(file.byteOffset, file.byteOffset + file.length) as ArrayBuffer; };

/** How the worker of the speech check behaves, and how many are open. */
export const speechWorker = { fails: null as null | 'no worker' | 'no file' | 'silent', open: 0, windows: 0, /** What the worker would answer now is kept until this is false again. */ busy: false, kept: [] as (() => void)[] };

/**
 * The worker of the speech check in Node: the App's real network and weights, answering later as a worker does. Off until
 * `useSpeechWorker`: without a `Worker` a call listens by loudness alone, and that is what the other tests of a call run.
 */
class FakeSpeechWorker {
    onmessage: ((event: { data: number | null }) => void) | null = null;
    onerror: ((event: { message: string }) => void) | null = null;
    private net: SpeechNet | null = null;
    private live = true;
    constructor() { if (speechWorker.fails === 'no worker') throw new Error('No worker'); speechWorker.open++; }
    postMessage(data: ArrayBuffer | Int16Array) {
        if (speechWorker.fails === 'silent') return;
        const answer = data instanceof Int16Array ? this.net!.check(data) : (this.net = new SpeechNet(data), null);
        if (answer !== null) speechWorker.windows++;
        const tell = () => queueMicrotask(() => { if (this.live) this.onmessage?.({ data: answer }); });
        if (speechWorker.busy) speechWorker.kept.push(tell); else tell();
    }
    terminate() { if (this.live) speechWorker.open--; this.live = false; }
}

export function useSpeechWorker(): void {
    Object.assign(speechWorker, { fails: null, open: 0, windows: 0, busy: false, kept: [] });
    Object.assign(globalThis, { Worker: FakeSpeechWorker });
    // A call sets its own `fetch` to the Engine; the file of the App is not the Engine's
    const file = Promise.resolve().then(weights);
    let network = globalThis.fetch;
    Object.defineProperty(globalThis, 'fetch', { configurable: true, get: () => (input: string | URL, init?: RequestInit) =>
        !String(input).endsWith('.safetensors') ? network(input, init) : file.then(bytes => new Response(speechWorker.fails === 'no file' ? null : bytes.slice(0), { status: speechWorker.fails === 'no file' ? 404 : 200 })),
        set: value => { network = value; } });
}
