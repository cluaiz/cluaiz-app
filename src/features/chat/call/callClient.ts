import type { ChatCallNote } from '@cluaiz/ui/chat';
import { CepError } from '../../../api/client/cep';
import { errorMessage } from '../../../api/client/errors';
import { voiceApi, type VoiceCommand, type VoiceCommandReply, type VoiceLease, type VoiceOpened, type VoicePage, type VoiceState } from '../../../api/engine/voice/voice.api';
import type { CallEvent } from '../utils/callState';
import { isTransient, refusalOf } from './openCall';
import { Recording } from './recording';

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
    private epoch: number;
    /** Number of the next microphone packet in this epoch. */
    private seq: number;
    private credit = 8;
    private recording: Recording | null = null;
    /** Number of the next command. */
    private cmd = 1;
    private commands: Promise<unknown> = Promise.resolve();
    /** What must be over before the next recording is sent. */
    private clear: Promise<unknown> = Promise.resolve();

    constructor(opened: VoiceOpened, private readonly owner: CallOwner) {
        this.lease = { call_id: opened.call_id, lease_id: opened.lease_id };
        this.epoch = opened.epoch;
        this.seq = opened.next_seq;
    }

    /** The microphone's samples; they count only while the user talks. */
    hear(samples: Int16Array): void {
        if (this.recording?.add(samples)) this.talk('send');
    }

    /** The talk button. A recording is sent while it is made; `send` closes it and the Engine starts the turn. */
    talk(action: 'start' | 'send' | 'cancel'): void {
        const now = this.recording;
        if (this.closed || this.lost || (action === 'start') === Boolean(now)) return;
        if (action === 'start') {
            const recording = this.recording = new Recording();
            this.owner.emit({ type: 'talk', at: Date.now() });
            void this.send(recording);
            return;
        }
        this.recording = null;
        this.owner.emit({ type: action });
        if (action === 'send') now!.end(); else this.drop(now!);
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

    /** Sends a recording packet by packet, one at a time, so they arrive in order. */
    private async send(recording: Recording): Promise<void> {
        await this.clear;
        let at = 0, refusals = 0;
        while (!this.closed && !recording.dropped) {
            const packet = recording.packets[at] ?? await recording.next(this.epoch, this.seq, this.credit);
            if (!packet) { if (!recording.dropped) this.lose(recording, 'Nothing was recorded'); return; }
            try {
                this.credit = (await this.keepAsking(() => voiceApi.input(this.lease, packet))).credit_frames;
                this.seq = packet.seq + 1;
                if (packet.final) return;
                at++; refusals = 0;
            } catch (error) {
                if (this.closed || recording.dropped) return;
                const data = refusalOf(error), expected = data.expected_seq as number;
                if (++refusals > 3 || data.type === 'invalid_packet') { this.drop(recording); return this.lose(recording); }
                if (data.type === 'packet_gap' || data.type === 'packet_conflict') {
                    // The Engine names the packet it waits for: one it has not got yet, or this one with another number
                    const missing = recording.packets.findIndex(item => item.seq === expected);
                    if (missing >= 0 && missing !== at) at = missing; else packet.seq = expected;
                } else if (data.type === 'too_long') { packet.pcm_b64 = ''; packet.final = true; this.recording = null; this.owner.emit({ type: 'send' }); }
                else if (data.type === 'stale_epoch') { this.inEpoch(data.epoch as number, expected); return this.lose(recording); }
                else if (data.type === 'not_listening') return this.lose(recording);
                else return this.fail(error);
            }
        }
    }

    /** A recording that cannot be answered: the user is told and can talk again. */
    private lose(recording: Recording, title = 'The recording was lost'): void {
        if (this.recording === recording) this.recording = null;
        recording.drop();
        this.owner.emit({ type: 'cancel', note: { title, hint: 'Hold the button and say it again' } });
    }

    /** Drops a recording. What the Engine has of it goes with its epoch: `voice.pause` and `voice.resume` begin a new one. */
    private drop(recording: Recording): void {
        const sent = recording.packets.length > 0;
        recording.drop();
        if (sent) this.clear = this.command(c => voiceApi.pause(this.lease, c, 'mute')).then(() => this.command(c => voiceApi.resume(this.lease, c))).catch(error => this.fail(error));
    }

    private inEpoch(epoch: number, seq = 1): void {
        if (epoch === this.epoch) return;
        this.epoch = epoch;
        this.seq = seq;
    }

    /**
     * Pause, resume and interrupt share one count. They go out one after another; a refused one has used its number,
     * and when the count is wrong the Engine names the right one.
     */
    private command(ask: (command: VoiceCommand) => Promise<VoiceCommandReply>): Promise<VoiceCommandReply> {
        const run = async () => {
            for (let tries = 0; ; tries++) {
                const command = { cmd: this.cmd, request_id: crypto.randomUUID() };
                try {
                    const reply = await this.keepAsking(() => ask(command));
                    this.cmd++;
                    this.inEpoch(reply.epoch);
                    return reply;
                } catch (error) {
                    const data = refusalOf(error);
                    if (Number.isSafeInteger(data.expected_cmd) && tries < 2) { this.cmd = data.expected_cmd as number; continue; }
                    this.cmd++;
                    // The call is in the wanted state already
                    if (data.type === 'wrong_state') { this.inEpoch(data.epoch as number); return { state: data.state as VoiceState, epoch: this.epoch, stopped_generation: null }; }
                    throw error;
                }
            }
        };
        const done = this.commands.then(run);
        this.commands = done.catch(() => { /* the caller has the error */ });
        return done;
    }

    /**
     * Sends the same request until the Engine answers it. Every request of a call may be repeated: the Engine
     * recognises it and gives its first answer.
     */
    private async keepAsking<T>(ask: () => Promise<T>, tellLost = false): Promise<T> {
        for (let tries = 0; ; tries++) {
            try { return await ask(); }
            catch (error) {
                if (this.closed || !isTransient(error)) throw error;
                if (tellLost && tries > 0 && !this.lost) {
                    this.lost = true;
                    this.owner.emit({ type: 'lost' });
                    // A recording that is still made ends here; one that was sent goes on
                    if (this.recording) { this.drop(this.recording); this.recording = null; }
                }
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
        this.recording?.drop();
        this.recording = null;
        this.owner.emit(event);
    }
}
