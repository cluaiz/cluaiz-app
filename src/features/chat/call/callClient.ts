import type { ChatCallNote } from '@cluaiz/ui/chat';
import { CepError } from '../../../api/client/cep';
import { errorMessage } from '../../../api/client/errors';
import { voiceApi, type VoiceLease, type VoiceOpened, type VoicePage, type VoiceState } from '../../../api/engine/voice/voice.api';
import type { CallEvent } from '../utils/callState';
import { isTransient, refusalOf } from './openCall';

/** One `voice.events` request waits this long. Each one renews the call's lease, which is 40 s at least. */
const WAIT_MS = 15_000;
/** Pauses between tries while the Engine does not answer. The first one is silent; after it the strip says so. */
const RETRY_MS = [300, 1000, 2000, 5000];

export const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

const PHASE_OF: Record<VoiceState, 'ready' | 'thinking' | 'speaking' | 'paused'> = { listening: 'ready', processing: 'thinking', speaking: 'speaking', paused: 'paused' };

export interface CallOwner {
    /** What the strip shows. */
    emit(event: CallEvent): void;
}

/**
 * One open call: keeps it alive, follows the Engine's events and ends it. It has no React and no sound of its own.
 * Everything it reports happened in the Engine.
 */
export class CallClient {
    closed = false;
    private readonly lease: VoiceLease;
    private readonly polling = new AbortController();
    /** `next` of the last reply. */
    private after = 0;
    private lost = false;

    constructor(opened: VoiceOpened, private readonly owner: CallOwner) {
        this.lease = { call_id: opened.call_id, lease_id: opened.lease_id };
    }

    /** Follows the call until it is over. */
    async follow(): Promise<void> {
        while (!this.closed) {
            try {
                const page = await this.keepAsking(() => voiceApi.events(this.lease, { after: this.after, wait_ms: WAIT_MS }, this.polling.signal), true);
                if (this.closed) return;
                this.after = page.next;
                if (this.lost) { this.lost = false; this.owner.emit({ type: 'restored', to: PHASE_OF[page.state] ?? 'ready' }); }
                this.take(page);
            } catch (error) {
                if (this.closed) return;
                const data = refusalOf(error);
                // The chat has the texts of the events that were missed
                if (data.type === 'cursor_expired' && Number.isSafeInteger(data.latest)) { this.after = data.latest as number; continue; }
                this.fail(error);
            }
        }
    }

    /** Ends the call. The Engine frees it at once; without this request it would keep it for the lease. */
    end(): void {
        if (this.closed) return;
        this.close({ type: 'end', at: Date.now() });
        void voiceApi.end(this.lease).catch(() => { /* the lease runs out in the Engine */ });
    }

    private take(_page: VoicePage): void {}

    /**
     * Sends the same request until the Engine answers it. Every request of a call may be repeated: the Engine
     * recognises it and gives its first answer.
     */
    private async keepAsking<T>(ask: () => Promise<T>, tellLost = false): Promise<T> {
        for (let tries = 0; ; tries++) {
            try { return await ask(); }
            catch (error) {
                if (this.closed || !isTransient(error)) throw error;
                if (tellLost && tries > 0 && !this.lost) { this.lost = true; this.owner.emit({ type: 'lost' }); }
                await wait(RETRY_MS[Math.min(tries, RETRY_MS.length - 1)]);
                if (this.closed) throw error;
            }
        }
    }

    /** The call cannot go on. */
    private fail(error: unknown): void {
        const gone = refusalOf(error).type === 'call_not_found';
        const note: ChatCallNote = gone
            ? { title: 'The Engine closed the call', hint: 'It was opened in another window, or was silent for too long.' }
            : { title: 'The call was cut off', hint: errorMessage(error), failed: true };
        this.close({ type: 'end', at: Date.now(), note });
        if (!gone && error instanceof CepError) void voiceApi.end(this.lease).catch(() => { /* as in end() */ });
    }

    private close(event: CallEvent): void {
        if (this.closed) return;
        this.closed = true;
        this.polling.abort();
        this.owner.emit(event);
    }
}
