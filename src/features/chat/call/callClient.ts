import type { ChatCallNote } from '@cluaiz/ui/chat';
import { CepError } from '../../../api/client/cep';
import { errorMessage } from '../../../api/client/errors';
import { voiceApi, type VoiceChunk, type VoiceCommand, type VoiceCommandReply, type VoiceLease, type VoiceOpened, type VoicePage, type VoiceState } from '../../../api/engine/voice/voice.api';
import type { CallEvent } from '../utils/callState';
import { isTransient, refusalOf } from './openCall';
import { turnNote } from './callNotes';
import { CallPlayer } from './callPlayer';
import { Recording } from './recording';

/** One `voice.events` request waits this long. Each one renews the call's lease, which is 40 s at least. */
const WAIT_MS = 15_000;
/** Pauses between tries while the Engine does not answer. The first one is silent; after it the strip says so. */
const RETRY_MS = [300, 1000, 2000, 5000];

export const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export interface CallOwner {
    /** What the strip shows. */
    emit(event: CallEvent): void;
    /** What was recognised, the whole answer, and the end of a turn. */
    said?(text: string): void;
    answered?(text: string): void;
    /** A sentence of the answer, while it is written; not every Engine sends them. */
    wrote?(sentence: number, text: string): void;
    over?(how: 'ended' | 'failed'): void;
}

/** Events after which the call listens again. */
const LAST = ['voice.repeat', 'voice.text_only', 'voice.error', 'voice.stop', 'voice.listen'];
const PHASES: Record<string, CallEvent> = { 'transcript.final': { type: 'transcript' }, 'answer.final': { type: 'answer' }, 'voice.stop': { type: 'stopped' } };

/**
 * One open call: keeps it alive, sends what is said, follows the Engine's events, plays the answer and ends it. It has
 * no React. Everything it reports happened in the Engine.
 */
export class CallClient {
    closed = false;
    private readonly lease: VoiceLease;
    private readonly polling = new AbortController();
    /** `next` of the last reply. */
    private after = 0;
    private lost = false;
    private paused = false;
    private pauseNote: ChatCallNote | undefined;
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
    private sending: Promise<unknown> = Promise.resolve();
    private heard: Promise<unknown> = Promise.resolve();
    /** From the end of a recording to the end of its turn. */
    private busy = false;
    /** The Engine has the whole recording of that turn. */
    private sent = false;
    /** The highest turn seen, and the one up to which everything is over. Events and sound of an older turn come too late. */
    private seen = 0;
    private done = 0;
    /** The last chunk that arrived. */
    private chunk: { generation: number; after_chunk: number } | null = null;
    private note: ChatCallNote | undefined;

    constructor(opened: VoiceOpened, private readonly owner: CallOwner, private readonly player = new CallPlayer()) {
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
        if (this.closed || this.lost || this.paused || (action === 'start') === Boolean(now)) return;
        if (action === 'start') {
            // Talking over the answer stops it. The recording runs meanwhile, so no word is lost
            if (this.busy) this.interrupt('speech');
            this.sent = false;
            const recording = this.recording = new Recording();
            this.owner.emit({ type: 'talk', at: Date.now() });
            this.sending = this.send(recording);
            return;
        }
        this.recording = null;
        this.owner.emit({ type: action });
        if (action === 'send') { this.busy = true; now!.end(); } else this.drop(now!);
    }

    /** Stops what the Engine makes of the last recording: its text, the answer or the speech. */
    stopTurn(): void {
        if (this.closed || this.lost || !this.busy) return;
        this.interrupt('manual');
        // Nothing more is written for the user; what the Engine still logs of it is waited for
        this.owner.over?.('ended');
        this.owner.emit({ type: 'stopped' });
    }

    /** Loudness of the answer now, 0 to 1. */
    level(): number { return this.player.level(); }

    /** Drops a recording, stops the turn, and takes no talk until `resume`. */
    pause(reason: 'mute' | 'device_lost', note?: ChatCallNote): void {
        if (this.closed || this.paused) return;
        this.paused = true;
        this.pauseNote = note;
        this.recording?.drop();
        this.recording = null;
        this.quiet();
        this.owner.emit({ type: 'pause', note });
        this.clear = Promise.all([this.clear, this.sending]).then(() => this.command(c => voiceApi.pause(this.lease, c, reason))).catch(error => this.fail(error));
    }

    /** The call listens again once the Engine has said so. */
    async resume(): Promise<void> {
        if (this.closed) return;
        if (this.paused) {
            const listening = this.clear.then(() => this.command(c => voiceApi.resume(this.lease, c)));
            this.clear = listening.catch(error => this.fail(error));
            await this.clear;
        }
        if (this.closed) return;
        this.paused = false;
        this.owner.emit({ type: 'resume' });
    }

    /** Follows the call until it is over. */
    async follow(): Promise<void> {
        /** Events of this turn were missed, its end perhaps among them. */
        let missed = false;
        while (!this.closed) {
            try {
                // Asked for an answer at once while the strip shows a state that may be over
                const page = await this.keepAsking(() => voiceApi.events(this.lease, { after: this.after, wait_ms: this.lost || missed ? 0 : WAIT_MS, ...this.chunk }, this.polling.signal), true);
                if (this.closed) return;
                this.after = page.next;
                if (this.lost) { this.lost = false; this.restored(page.state); }
                this.take(page);
                if (missed && this.busy && page.state === 'listening') {
                    this.owner.over?.('ended');
                    this.owner.emit({ type: 'listen' });
                    this.busy = false;
                    this.done = this.seen;
                }
                missed = false;
            } catch (error) {
                if (this.closed) return;
                const data = refusalOf(error);
                // The chat has the texts of the events that were missed
                if (data.type === 'cursor_expired' && Number.isSafeInteger(data.latest)) { this.after = data.latest as number; missed = this.busy && this.sent; continue; }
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

    /**
     * The state after an outage is what the user last did here, not the Engine's state at that moment: a pause may still
     * be on its way to it, and a dropped recording pauses it for an instant.
     */
    private restored(state: VoiceState): void {
        const to = this.paused ? 'paused' : !this.busy ? 'ready' : state === 'processing' ? 'thinking' : state === 'speaking' ? 'speaking' : 'transcribing';
        this.owner.emit({ type: 'restored', to, note: this.paused ? this.pauseNote : undefined });
    }

    private take(page: VoicePage): void {
        this.seen = Math.max(this.seen, page.generation);
        // The Engine has not got the pause yet: what it still sends is not heard
        if (this.paused) this.done = this.seen;
        for (const { type, generation, data } of page.events) {
            this.seen = Math.max(this.seen, generation ?? 0);
            // A stopped turn keeps its texts in the chat
            if (type === 'transcript.final') this.owner.said?.(String(data?.text ?? ''));
            if (type === 'answer.final') this.owner.answered?.(String(data?.text ?? ''));
            // Also the stop of a pause, which names no turn
            if (LAST.includes(type)) this.owner.over?.(type === 'voice.error' ? 'failed' : 'ended');
            // Without a turn it is the echo of a pause or a resume, which have their own replies
            if (generation === null || generation <= this.done) continue;
            // An event that is not known here changes nothing
            if (type === 'answer.delta') this.owner.wrote?.(Number(data?.sentence), String(data?.text ?? ''));
            else if (type === 'voice.shortened') this.note = turnNote(type, data);
            else if (PHASES[type]) this.owner.emit(PHASES[type]);
            else if (LAST.includes(type)) this.owner.emit({ type: 'listen', note: turnNote(type, data) ?? this.note });
            if (LAST.includes(type)) { this.busy = false; this.done = generation; this.note = undefined; }
        }
        if (page.generation <= this.done) {
            // Marked as received, else the Engine sends the sound of a stopped turn again at once until it has the stop
            const last = page.audio.at(-1);
            if (last) this.chunk = { generation: page.generation, after_chunk: last.chunk };
            return;
        }
        for (const chunk of page.audio) this.play(page.generation, chunk);
    }

    private play(generation: number, chunk: VoiceChunk): void {
        if (this.chunk?.generation !== generation) this.player.stop();
        else if (chunk.chunk <= this.chunk.after_chunk) return;
        this.chunk = { generation, after_chunk: chunk.chunk };
        this.owner.emit({ type: 'audio' });
        this.player.play(chunk, samples => {
            this.heard = this.heard.then(() => this.keepAsking(() => voiceApi.played(this.lease, { generation, chunk: chunk.chunk, samples })))
                .catch(() => { /* the turn or the call is over, which the open events request tells */ });
        });
    }

    /** Nothing more of the turn that runs now is shown or heard. */
    private quiet(): void {
        this.busy = false;
        this.done = this.seen;
        this.note = undefined;
        this.player.stop();
    }

    /** Stops the turn that runs now. The next recording waits for it. */
    private interrupt(reason: 'manual' | 'speech'): void {
        this.quiet();
        const before = Promise.all([this.clear, this.sending]);
        this.clear = before.then(async () => {
            // The number of a turn that has just begun is not known here yet
            const { turn, generation } = await this.keepAsking(() => voiceApi.events(this.lease, { after: this.after, wait_ms: 0 }));
            if (!turn) return;
            this.done = Math.max(this.done, generation);
            await this.command(c => voiceApi.interrupt(this.lease, c, { turn, generation, reason }));
        }).catch(error => { if (!['stale_turn', 'cursor_expired'].includes(refusalOf(error).type ?? '')) this.fail(error); });
    }

    /** Sends a recording packet by packet, one at a time, so they arrive in order. */
    private async send(recording: Recording): Promise<void> {
        await this.clear;
        let at = 0, refusals = 0;
        while (!this.closed && !recording.dropped) {
            const packet = recording.packets[at] ?? await recording.next(this.epoch, this.seq, this.credit);
            // The turn it starts is newer than everything seen so far
            if (packet?.final) this.done = this.seen;
            if (!packet) { if (!recording.dropped) this.lose(recording, 'Nothing was recorded'); return; }
            try {
                this.credit = (await this.keepAsking(() => voiceApi.input(this.lease, packet))).credit_frames;
                this.seq = packet.seq + 1;
                if (packet.final) { this.sent = true; return; }
                at++; refusals = 0;
            } catch (error) {
                if (this.closed || recording.dropped) return;
                const data = refusalOf(error), expected = data.expected_seq as number;
                if (++refusals > 3 || data.type === 'invalid_packet') { this.drop(recording); return this.lose(recording); }
                if (data.type === 'packet_gap' || data.type === 'packet_conflict') {
                    // The Engine names the packet it waits for: one it has not got yet, or this one with another number
                    const missing = recording.packets.findIndex(item => item.seq === expected);
                    if (missing >= 0 && missing !== at) at = missing; else packet.seq = expected;
                } else if (data.type === 'too_long') { packet.pcm_b64 = ''; packet.final = true; this.recording = null; this.busy = true; this.owner.emit({ type: 'send' }); }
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
        this.busy = false;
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
        this.player.close();
        this.recording?.drop();
        this.recording = null;
        this.owner.emit(event);
    }
}
