import { WINDOW } from './silero';

/**
 * Samples wait so long for the model to be there, and then for an answer. A window takes about 1 ms, and loading half a
 * second, but on a computer that is short of memory 5 s were seen.
 */
const PATIENCE = { load: 8000, answer: 3000 };

/** How likely the samples are speech, 0 to 1; undefined when nobody can say it now. */
type Checked = (samples: Int16Array, speech: number | undefined) => void;

/**
 * Hands the samples of a call on in order, each window of 32 ms with the answer whether it is speech. The model runs in a
 * worker and is loaded for this call only. Until it is there the samples wait, so nothing said meanwhile is lost. While it
 * is late they go on without an answer and the call listens by loudness alone, and for good when it cannot be loaded.
 */
export class SpeechCheck {
    private worker: Worker | null = null;
    private ready = false;
    /** Sent to the worker, or waiting for it. */
    private readonly waiting: Int16Array[] = [];
    /** The worker is late: nothing is sent to it until it has answered what went on without it, so many windows. */
    private late = false;
    private missed = 0;
    private window = new Int16Array(WINDOW);
    private filled = 0;
    private timer: ReturnType<typeof setTimeout> | undefined;
    private told = false;

    constructor(private readonly checked: Checked, private readonly patience = PATIENCE) {
        try {
            const worker = this.worker = new Worker(new URL('./speechWorker.ts', import.meta.url), { type: 'module' });
            worker.onmessage = ({ data }: MessageEvent<number | null>) => this.answer(data);
            worker.onerror = event => { event.preventDefault?.(); this.fail(event.message || 'the worker did not start'); };
            this.wait();
            void this.load(worker).catch(error => { if (this.worker === worker) this.fail(error); });
        } catch (error) { this.fail(error); }
    }

    push(samples: Int16Array): void {
        if (!this.worker) return this.checked(samples, undefined);
        for (let at = 0; at < samples.length;) {
            const part = samples.subarray(at, at + WINDOW - this.filled);
            this.window.set(part, this.filled);
            this.filled += part.length;
            at += part.length;
            if (this.filled < WINDOW) return;
            const window = this.window;
            this.window = new Int16Array(WINDOW);
            this.filled = 0;
            if (this.late) { this.checked(window, undefined); continue; }
            this.waiting.push(window);
            if (this.ready) { this.wait(); this.worker?.postMessage(window); }
        }
    }

    close(): void {
        clearTimeout(this.timer);
        this.worker?.terminate();
        this.worker = null;
        this.waiting.length = this.filled = 0;
    }

    private async load(worker: Worker): Promise<void> {
        const reply = await fetch(new URL('./silero_vad_16k.safetensors', import.meta.url));
        if (!reply.ok) throw new Error(`the model was not found (${reply.status})`);
        const file = await reply.arrayBuffer();
        if (this.worker === worker) worker.postMessage(file, [file]);
    }

    private answer(speech: number | null): void {
        if (!this.worker) return;
        if (speech === null) {
            this.ready = true;
            this.late = false;
            for (const window of this.waiting) this.worker.postMessage(window);
        } else if (this.missed) { if (!--this.missed) this.late = false; return; }
        clearTimeout(this.timer);
        this.timer = undefined;
        if (speech !== null) this.checked(this.waiting.shift()!, speech);
        // `checked` may have ended the call
        if (this.worker && this.waiting.length) this.wait();
    }

    /** In two parts: after a computer slept, the first one is over before the answer that has come was read. */
    private wait(): void {
        const half = (this.ready ? this.patience.answer : this.patience.load) / 2;
        this.timer ??= setTimeout(() => { this.timer = setTimeout(() => this.skip(), half); }, half);
    }

    /** The call goes on by loudness, first with what waits, until the worker has caught up. */
    private skip(): void {
        this.tell('it is late');
        this.timer = undefined;
        this.late = true;
        this.missed = this.ready ? this.waiting.length : 0;
        for (const samples of this.waiting.splice(0)) this.checked(samples, undefined);
    }

    /** The call goes on by loudness to its end. */
    private fail(reason: unknown): void {
        this.tell(reason);
        const left = [...this.waiting, this.window.slice(0, this.filled)];
        this.close();
        for (const samples of left) if (samples.length) this.checked(samples, undefined);
    }

    private tell(reason: unknown): void {
        if (!this.told) console.warn('The speech check of the call does not run, so the call listens by loudness alone:', reason);
        this.told = true;
    }
}
