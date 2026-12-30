import type { ChatCallNote } from '@cluaiz/ui/chat';
import { CepError } from '../../../api/client/cep';
import { errorMessage } from '../../../api/client/errors';
import { voiceApi, type VoiceChunk, type VoiceCommand, type VoiceCommandReply, type VoiceLease, type VoiceOpened, type VoicePage, type VoiceState } from '../../../api/engine/voice/voice.api';
import type { CallEvent } from '../utils/callState';
import { isTransient, refusalOf } from './openCall';
import { NO_ANSWER, reportNote, turnNote, waitNote } from './callNotes';
import { CallPlayer } from './callPlayer';
import type { WordTime } from './spokenWord';
import { appSound } from '../../../services/audio/appSound';
import { Recording } from './recording';
import { SpeechCheck } from './speechCheck';
import { TurnDetector } from './turnDetector';

/** One `voice.events` request waits this long. Each one renews the call's lease, which is 40 s at least. */
const WAIT_MS = 15_000;
/** Pauses between tries while the Engine does not answer. The first one is silent; after it the strip says so. */
const RETRY_MS = [300, 1000, 2000, 5000];

/** Voice that is shorter was a sound of the room, and nobody waits for an answer to it. */
const SPOKE_MS = 600;
/**
 * Who talks again this soon after the last words goes on with them: the turn is stopped, and the Engine asks both as one
 * question. Later the user has been waiting, and a stop would only begin the wait again: the new words are kept instead.
 */
const GOES_ON_MS = 1500;
/** What needs no action is said for this long. */
const BRIEF_MS = 4000;

export const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export interface CallOwner {
    /** Hands-free: nobody is listened to now, e.g. while a typed message is answered. */
    deaf?(): boolean;
    /** What the strip shows. */
    emit(event: CallEvent): void;
    /** What was recognised, the whole answer, and the end of a turn. */
    said?(text: string): void;
    answered?(text: string): void;
    /** A sentence of the answer, while it is written, and in the words the voice reads; not every Engine sends them. */
    wrote?(sentence: number, text: string, spoken?: string): void;
    /** What is written behind that many sentences, word by word. Each text takes the place of the one before. */
    writing?(after: number, text: string): void;
    /** When each word of a sentence is heard. */
    timed?(sentence: number, words: WordTime[]): void;
    /** The words of the user while the user still talks. */
    hearing?(text: string): void;
    /** What was heard is not sent, and the user did not throw it away: the microphone or the call was closed in the middle. */
    unsent?(): void;
    over?(how: 'ended' | 'failed' | 'stopped'): void;
    /** The result of an agent is told now; and the user has heard the first part of it. */
    report?(task: string, status?: string): void;
    told?(): void;
    /** The voice speaks by itself: it greets, or tells how far an agent is. Its text comes as that of an answer. */
    says?(): void;
    /** Something happened to an agent that works for this chat. */
    job?(): void;
}

/** Events after which the call listens again. */
const LAST = ['voice.repeat', 'voice.ignored', 'voice.text_only', 'voice.error', 'voice.stop', 'voice.listen'];
const PHASES: Record<string, CallEvent> = { 'transcript.final': { type: 'transcript' }, 'answer.final': { type: 'answer' }, 'voice.stop': { type: 'stopped' } };

/**
 * One open call: keeps it alive, sends what is said, follows the Engine's events, plays the answer and ends it. It has
 * no React. Everything it reports happened in the Engine.
 */
export class CallClient {
    closed = false;
    readonly lease: VoiceLease;
    private readonly polling = new AbortController();
    /** `next` of the last reply. */
    private after = 0;
    private lost = false;
    private paused = false;
    /** The microphone is off. The Engine is not told: to it the user is silent, and answers and reports go on. */
    private muted = false;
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
    /** The turn that tells an agent's result; 0: the turn is the user's. */
    private report = 0;
    /** A report began while the user talked. It is not heard: the Engine ends it for the user's words and tells it later. */
    private hushed = false;
    /** The last report whose texts are not for the chat view: it is not told now, or nobody knows which agent's it is. */
    private silent = 0;
    private readonly turns: TurnDetector | null;
    /** Tells speech from noise before the detector gets the samples. */
    private readonly speech: SpeechCheck | null;
    /** Somebody surely spoke in the last recording: it was long enough, and the App was silent when it began. */
    private spoke = true;
    private overSound = false;
    /** The recording that runs stopped a turn. */
    private cut = false;
    /** The Engine is still forgetting a dropped recording: words that arrive now are of that one. */
    private forgetting = false;
    /** The Engine has understood words of the turn that runs, and written an answer to them. */
    private understood = false;
    private wrote = false;
    /** The user's turn runs and nothing of its answer was heard: when its recording ended (`performance.now()`). */
    private waits: number | null = null;
    /** What the user said meanwhile, or still says. It goes out as a turn of its own when the turn that runs is over. */
    private kept: Recording | null = null;
    /** Sound that came while the user said it: the voice waits until the user has finished. */
    private unheard: { generation: number; chunk: VoiceChunk }[] = [];

    /** `handsFree`: the call finds out itself when the user talks; without it, `talk` says so. */
    constructor(opened: VoiceOpened, private readonly owner: CallOwner, private readonly player = new CallPlayer(), handsFree = false) {
        this.turns = handsFree ? new TurnDetector() : null;
        this.speech = handsFree ? new SpeechCheck((samples, speech) => this.listen(samples, speech)) : null;
        this.lease = { call_id: opened.call_id, lease_id: opened.lease_id };
        this.epoch = opened.epoch;
        this.seq = opened.next_seq;
    }

    /** The microphone's samples; they count only while the user talks. */
    hear(samples: Int16Array): void { if (this.speech) this.speech.push(samples); else this.listen(samples); }

    private listen(samples: Int16Array, speech?: number): void {
        if (this.turns && (this.closed || this.paused || this.muted || this.lost || this.owner.deaf?.())) {
            // What was begun is not for the call either; left open, it would record the silence after it
            if (this.recording) this.talk('cancel');
            appSound.lower(false);
            return this.turns.reset();
        }
        this.record(samples);
        if (!this.turns) return;
        const played = appSound.now();
        for (const heard of this.turns.push(samples, appSound.on, played, speech, this.busy)) {
            if (heard.type === 'maybe' || heard.type === 'nothing') appSound.lower(heard.type === 'maybe');
            else if (heard.type === 'begin') { this.overSound = appSound.on; this.talk('start'); this.record(heard.samples); }
            else {
                if (heard.type === 'end') this.spoke = heard.voice >= SPOKE_MS && !this.overSound;
                // Dropped, a noise that stopped a turn would take the question of that turn with it. Sent, the Engine finds
                // no words in it and answers the question after all
                this.talk(heard.type === 'end' || this.cut ? 'send' : 'cancel');
            }
        }
    }

    private record(samples: Int16Array): void {
        if (!this.recording) return;
        if (this.recording.add(samples)) { this.talk('send'); this.turns?.reset(); }
    }

    /** The talk button. A recording is sent while it is made; `send` closes it and the Engine starts the turn. */
    talk(action: 'start' | 'send' | 'cancel'): void {
        const now = this.recording;
        if (this.closed || this.lost || this.paused || this.muted || (action === 'start') === Boolean(now)) return;
        if (action === 'start') {
            const before = this.kept;
            // A press of the talk button is meant as an interruption, however long the user has waited
            if (this.turns && this.busy && this.waits !== null && performance.now() - this.waits > GOES_ON_MS) {
                this.cut = false;
                appSound.stop();
                this.recording = this.kept = before?.goOn() ?? new Recording();
                this.owner.emit({ type: 'talk', at: Date.now() });
                return;
            }
            // Talking over the answer stops it. The recording runs meanwhile, so no word is lost. After a stop for
            // `speech` the Engine puts what the chat does not have yet before the next turn: it is not sent again
            this.cut = this.busy;
            if (this.busy) this.interrupt('speech');
            appSound.stop();
            this.fresh();
            // Words that waited for the end of that answer go out together with these
            const recording = this.recording = before?.goOn() ?? new Recording();
            this.owner.emit({ type: 'talk', at: Date.now() });
            this.sending = this.send(recording);
            return;
        }
        this.recording = null;
        if (now === this.kept) {
            if (action === 'send') now!.end(); else this.kept = now!.earlier();
            return this.waitOn();
        }
        this.owner.emit({ type: action });
        if (action === 'send') { this.begun(); now!.end(); return; }
        const earlier = now!.earlier();
        this.drop(now!);
        if (earlier) this.sendWhole(earlier);
    }

    /** Nothing is known of the turn that comes next. */
    private fresh(): void {
        this.understood = this.wrote = this.sent = this.hushed = false;
        this.kept = null;
    }

    /** A recording is complete, and its turn runs until the Engine says that it is over. */
    private begun(): void {
        this.busy = true;
        this.waits = performance.now();
    }

    private sendWhole(recording: Recording): void {
        this.owner.emit({ type: 'talk', at: Date.now() });
        this.owner.emit({ type: 'send' });
        this.begun();
        this.sending = this.send(recording);
    }

    /** The turn is over: what the user said while it was waited for is the next one. */
    private sendKept(): void {
        const kept = this.kept;
        if (!kept) return;
        this.fresh();
        // Still being said: from now on it is a recording like any other
        if (this.recording === kept) this.sending = this.send(kept); else this.sendWhole(kept);
    }

    /** The user has said something while the answer is waited for: the call waits on, or the voice that waited for the user begins. */
    private waitOn(): void {
        this.tellWait(this.understood ? 'thinking' : 'transcribing');
        this.playUnheard();
    }

    private playUnheard(): void { for (const { generation, chunk } of this.unheard.splice(0)) this.sound(generation, chunk); }

    /** Says that the model is waited for, once that has taken a moment. */
    private tellWait(to: 'thinking' | 'transcribing' = 'thinking'): void {
        const long = this.waits !== null && performance.now() - this.waits >= GOES_ON_MS;
        this.owner.emit({ type: 'waits', to, note: long && this.understood && !this.wrote ? waitNote(this.kept !== null) : undefined });
    }

    /** Stops what the Engine makes of the last recording: its text, the answer or the speech. */
    stopTurn(): void {
        if (this.closed || this.lost || !this.busy) return;
        this.interrupt('manual');
        // Nothing more is written for the user; what the Engine still logs of it is waited for
        this.owner.over?.('stopped');
        this.owner.emit({ type: 'stopped' });
        this.sendKept();
    }

    get isMuted(): boolean { return this.muted; }

    /** Loudness of the answer now, 0 to 1. */
    level(): number { return this.player.level(); }

    /** Takes no talk until `resume`. What is being said is not sent, and its words go to the user; what was sent is answered, and the answer goes on. */
    mute(): void {
        if (this.closed || this.paused || this.muted) return;
        if (!this.busy) this.owner.unsent?.();
        // Nothing of kept words was understood, so they could not go to the user: they are sent as far as they were said
        if (this.recording) this.talk(this.recording === this.kept ? 'send' : 'cancel');
        this.muted = true;
        // The microphone hears nothing more that could bring the voice back to its loudness
        if (this.turns) { appSound.lower(false); this.turns.reset(); }
        this.owner.emit({ type: 'mute' });
    }

    /** The microphone is gone: drops a recording, stops the turn, and takes no talk until `resume`. */
    pause(note?: ChatCallNote): void {
        if (this.closed || this.paused) return;
        this.paused = true;
        this.muted = false;
        this.pauseNote = note;
        this.owner.unsent?.();
        this.recording?.drop();
        this.recording = this.kept = null;
        this.quiet();
        this.owner.emit({ type: 'pause', note });
        this.clear = Promise.all([this.clear, this.sending]).then(() => this.command(c => voiceApi.pause(this.lease, c, 'device_lost'))).catch(error => this.fail(error));
    }

    /** The call listens again; after a pause once the Engine has said so. */
    async resume(): Promise<void> {
        if (this.closed) return;
        if (this.paused) {
            const listening = this.clear.then(() => this.command(c => voiceApi.resume(this.lease, c)));
            this.clear = listening.catch(error => this.fail(error));
            await this.clear;
        }
        if (this.closed) return;
        if (this.muted) { this.muted = false; this.owner.emit({ type: 'unmute' }); return; }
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
                    this.waits = null;
                    this.done = this.seen;
                    this.sendKept();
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

    /** Ends the call. The Engine frees it at once; without this request it would keep it for the lease. Resolves when the Engine has answered. */
    async end(): Promise<void> {
        if (this.closed) return;
        this.close({ type: 'end', at: Date.now() });
        await voiceApi.end(this.lease).catch(() => { /* the lease runs out in the Engine */ });
    }

    /**
     * The state after an outage is what the user last did here, not the Engine's state at that moment: a pause may still
     * be on its way to it, and a dropped recording pauses it for an instant.
     */
    private restored(state: VoiceState): void {
        const to = this.paused ? 'paused' : !this.busy ? 'ready' : state === 'processing' ? 'thinking' : state === 'speaking' ? 'speaking' : 'transcribing';
        this.owner.emit({ type: 'restored', to, note: this.paused ? this.pauseNote : undefined });
        if (to === 'thinking' && this.waits !== null) this.tellWait();
    }

    private take(page: VoicePage): void {
        this.seen = Math.max(this.seen, page.generation);
        // The Engine has not got the pause yet: what it still sends is not heard
        if (this.paused) this.done = this.seen;
        for (const { type, generation, data } of page.events) {
            this.seen = Math.max(this.seen, generation ?? 0);
            if (type.startsWith('job.')) this.owner.job?.();
            if (type === 'transcript.partial' && data?.epoch === this.epoch && !this.forgetting && (this.recording || this.busy)) this.owner.hearing?.(String(data.text ?? ''));
            const late = generation !== null && generation <= this.done;
            if (type === 'voice.say' && !late) { if (this.recording || this.busy) this.hush(generation!); else this.saying(generation!); }
            if (type === 'job.report' && !late) { if (this.recording || this.busy) this.hush(generation!); else this.reported(generation!, data); }
            if (generation !== null && generation === this.silent && type.startsWith('answer.')) continue;
            if (type === 'transcript.final') { this.understood = true; this.owner.said?.(String(data?.text ?? '')); }
            if (type.startsWith('answer.') && String(data?.text ?? '').trim() && !this.wrote) {
                this.wrote = true;
                if (!late && this.waits !== null && !this.recording) this.tellWait();
            }
            if (type === 'answer.final') this.owner.answered?.(String(data?.text ?? ''));
            // Also the stop of a pause, which names no turn
            if (LAST.includes(type)) this.owner.over?.(type === 'voice.error' ? 'failed' : type === 'voice.stop' ? 'stopped' : 'ended');
            // Without a turn it is the echo of a pause or a resume, which have their own replies
            if (generation === null || generation <= this.done || type === 'job.report' || type === 'voice.say') continue;
            // An event that is not known here changes nothing
            if (type === 'answer.delta') this.owner.wrote?.(Number(data?.sentence), String(data?.text ?? ''), typeof data?.spoken === 'string' ? data.spoken : undefined);
            else if (type === 'answer.partial') this.owner.writing?.(Number(data?.after), String(data?.text ?? ''));
            else if (type === 'answer.words') { if (Array.isArray(data?.words)) this.owner.timed?.(Number(data?.sentence), data.words as WordTime[]); }
            else if (type === 'voice.shortened') this.note = turnNote(type, data, generation === this.report);
            else if (PHASES[type]) this.owner.emit(PHASES[type]);
            else if (LAST.includes(type)) this.listens(this.lastNote(type, data, generation) ?? this.note);
            if (type === 'transcript.final') this.waitLong();
            if (LAST.includes(type)) { this.busy = false; this.waits = null; this.done = generation; this.note = undefined; this.unheard = []; this.sendKept(); }
        }
        // The event that announced a report was missed
        if (page.audio.length && page.generation > this.done) { if (this.recording && this.recording !== this.kept) this.hush(page.generation); else if (!this.busy) this.reported(page.generation, null); }
        if (page.generation <= this.done) {
            // Marked as received, else the Engine sends the sound of a stopped turn again at once until it has the stop
            const last = page.audio.at(-1);
            if (last) this.chunk = { generation: page.generation, after_chunk: last.chunk };
            return;
        }
        for (const chunk of page.audio) this.play(page.generation, chunk);
    }

    /** The model may need long: then the call says that it waits for it. A timer drops parts of a millisecond and can end too early, so the time is read again. */
    private waitLong(since = this.waits): void {
        if (since === null || this.waits !== since || this.closed) return;
        const left = since + GOES_ON_MS - performance.now();
        if (left > 0) setTimeout(() => this.waitLong(since), Math.ceil(left));
        else if (!this.lost && !this.recording && !this.wrote) this.tellWait();
    }

    /** What the strip says after a turn. Nothing after a noise or an echo: nobody asked anything. */
    private lastNote(type: string, data: Record<string, unknown> | null, generation: number): ChatCallNote | undefined {
        if (type === 'voice.repeat' && !this.spoke) return undefined;
        if (type === 'voice.listen' && this.understood && !this.wrote && generation !== this.report) return NO_ANSWER;
        return turnNote(type, data, generation === this.report);
    }

    /** The call listens again. A failure is shown until something else happens; anything else goes away by itself. */
    private listens(note?: ChatCallNote): void {
        this.owner.emit({ type: 'listen', note });
        if (note && !note.failed) setTimeout(() => { if (!this.closed) this.owner.emit({ type: 'noted', note }); }, BRIEF_MS);
    }

    /** The Engine tells an agent's result: a turn like the one after the user's words. */
    private reported(generation: number, data: Record<string, unknown> | null): void {
        this.report = generation;
        this.busy = this.sent = true;
        if (data?.task_id) this.owner.report?.(String(data.task_id), data.status ? String(data.status) : undefined); else this.silent = generation;
        this.owner.emit({ type: 'report', note: data ? reportNote(data) : undefined });
    }

    /** A turn that nobody asked for and that is no agent's result. */
    private saying(generation: number): void {
        this.report = generation;
        this.busy = this.sent = true;
        this.owner.says?.();
        this.owner.emit({ type: 'report' });
    }

    /** The user has the word already: nothing of this report is shown or heard. */
    private hush(generation: number): void {
        this.done = this.silent = generation;
        this.hushed = true;
    }

    private play(generation: number, chunk: VoiceChunk): void {
        if (this.chunk?.generation !== generation) this.player.stop();
        else if (chunk.chunk <= this.chunk.after_chunk) return;
        this.chunk = { generation, after_chunk: chunk.chunk };
        if (this.recording && this.recording === this.kept) this.unheard.push({ generation, chunk }); else this.sound(generation, chunk);
    }

    private sound(generation: number, chunk: VoiceChunk): void {
        this.waits = null;
        this.owner.emit({ type: 'audio' });
        this.player.play(chunk, samples => {
            this.heard = this.heard.then(() => this.keepAsking(() => voiceApi.played(this.lease, { generation, chunk: chunk.chunk, samples })))
                .then(() => { if (generation === this.report) this.owner.told?.(); })
                .catch(() => { /* the turn or the call is over, which the open events request tells */ });
        });
    }

    /** Nothing more of the turn that runs now is shown or heard. */
    private quiet(): void {
        this.busy = false;
        this.waits = null;
        this.unheard = [];
        this.done = this.seen;
        this.note = undefined;
        this.player.stop();
    }

    /** Stops the turn that runs now. The next recording waits for it. */
    private interrupt(reason: 'manual' | 'speech'): void {
        this.quiet();
        const before = Promise.all([this.clear, this.sending]);
        this.clear = before.then(() => this.stopNow(reason));
    }

    /** Stops the turn that runs in the Engine, also one that is not known here yet. */
    private async stopNow(reason: 'manual' | 'speech'): Promise<void> {
        try {
            const { turn, generation } = await this.keepAsking(() => voiceApi.events(this.lease, { after: this.after, wait_ms: 0 }));
            if (!turn) return;
            this.done = Math.max(this.done, generation);
            await this.command(c => voiceApi.interrupt(this.lease, c, { turn, generation, reason }));
        } catch (error) { if (!['stale_turn', 'cursor_expired'].includes(refusalOf(error).type ?? '')) this.fail(error); }
    }

    /** Sends a recording packet by packet, one at a time, so they arrive in order. */
    private async send(recording: Recording): Promise<void> {
        await this.clear;
        let at = 0, refusals = 0;
        while (!this.closed && !recording.dropped) {
            const packet = recording.packets[at] ?? await recording.next(this.epoch, this.seq, this.credit);
            // The turn it starts is newer than everything seen so far
            if (packet?.final) this.done = this.seen;
            if (packet?.final && voiceApi.takesHeard()) {
                const heard = appSound.textsSince(recording.from).slice(-8).map(text => text.slice(0, 4096));
                if (heard.length) packet.heard = heard;
            }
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
                } else if (data.type === 'too_long') { packet.pcm_b64 = ''; packet.final = true; this.recording = null; this.begun(); this.owner.emit({ type: 'send' }); }
                else if (data.type === 'stale_epoch') { this.inEpoch(data.epoch as number, expected); return this.lose(recording); }
                // A report began to sound just now. It is stopped, and the same packet goes out again
                else if (data.type === 'not_listening' && data.state !== 'paused') await this.stopNow('speech');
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
        this.waits = null;
        this.owner.emit({ type: 'cancel', note: { title, hint: 'Say it again' } });
    }

    /** Drops a recording. What the Engine has of it goes with its epoch: `voice.pause` and `voice.resume` begin a new one. */
    private drop(recording: Recording): void {
        const sent = recording.packets.length > 0;
        recording.drop();
        // The Engine knows nothing of these words and still tells the report that was not heard for them
        if (!sent && this.hushed) this.clear = this.clear.then(() => this.stopNow('speech'));
        if (!sent) return;
        this.forgetting = true;
        this.clear = this.command(c => voiceApi.pause(this.lease, c, 'mute')).then(() => this.command(c => voiceApi.resume(this.lease, c))).then(() => { this.forgetting = false; }, error => this.fail(error));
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
                    // A recording that is still made ends here; one that was sent goes on, and one that is kept is still to be sent
                    if (this.recording && this.recording === this.kept) { this.kept.end(); this.recording = null; this.playUnheard(); }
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
        if (this.turns) appSound.lower(false);
        this.speech?.close();
        this.player.close();
        this.recording?.drop();
        this.recording = this.kept = null;
        this.waits = null;
        this.owner.unsent?.();
        this.owner.emit(event);
    }
}
