/**
 * An Engine that speaks the documented voice contract (docs/api/cep/ai-inference/voice) without models: what is said,
 * answered and spoken comes from `turns`. It keeps the chat's event log with the Engine's rules for `sessions.messages`
 * (agents/src/memory/app_messages.rs): once the App has written a message, only the App's records are shown.
 * It keeps the Engine's timing too: the question is logged only when the chat model has loaded (`loads`), one question of a
 * chat at a time; new sound is collected while the client has enough to play; an outage breaks the requests that wait.
 * Use `fetch` in place of the network, or `reply(body)` behind a server.
 */
export interface FakeTurn {
    /** What was recognised; empty: the speech was not clear. */
    said?: string;
    answer?: string;
    /** Sentences sent as answer.delta, each spoken by one part, before the whole answer (an Engine from before them sends none). */
    deltas?: string[];
    /** Text after the last spoken sentence, e.g. a table: a delta without sound. */
    rest?: string;
    /** Time between `transcript.final` and the logged question: the queue and the loading of the chat model (ms). */
    loads?: number;
    /** Lengths of the spoken parts in samples at 16 kHz. The last one is marked `last`. */
    parts?: number[];
    /** Wait before each part (ms). */
    gaps?: number[];
    /** Events before the speech, e.g. voice.shortened. */
    notes?: { type: string; data: Record<string, unknown> }[];
    /** Written only; the reason. */
    textOnly?: Record<string, unknown>;
    /** The turn fails in a model. */
    error?: Record<string, unknown>;
    /** Time each model takes (ms). */
    takes?: number;
}
interface Turn { number: number; generation: number; stopped: boolean }
interface Call {
    chat: string; call_id: string; lease_id: string; key: string; state: string; epoch: number; seq: number; previous: string; samples: number; finalized: boolean;
    turn: Turn | null; turns: number; generation: number; events: any[]; latest: number; audio: any[]; heard: number; sent: number;
    commands: { cmd: number; key: string; asked: string; answer: any }[]; expires: number; waiting: Set<() => void>;
}
const pause = (ms: number) => new Promise<void>(done => setTimeout(done, ms));
const refuse = (type: string, extra: object = {}, code = -32005) => { throw { code, message: type, data: { type, ...extra } }; };

export class FakeVoiceEngine {
    turns: FakeTurn[] = [];
    leaseMs = 120_000;
    maxCalls = 4;
    /** Time a request needs in each direction, and `sessions.put_messages` for its work (ms). */
    network = 2;
    saveMs = 0;
    /** Every request in order. */
    asked: { method: string; params: any }[] = [];
    /** The next replies of a method are lost after the Engine did the work. */
    lose: Record<string, number> = {};
    /** The Engine does not answer at all. Requests that wait for an answer break at once. */
    get down() { return this.off; }
    set down(off: boolean) { this.off = off; if (off) { for (const cut of this.open) cut(); this.open.clear(); } }
    private off = false;
    private open = new Set<() => void>();
    models = ['stt', 'chat', 'tts'];
    logs = new Map<string, any[]>();
    calls = new Map<string, Call>();
    received: number[] = [];
    private ids = 0;

    fetch = async (url: unknown, options?: { body?: unknown; signal?: AbortSignal | null }): Promise<Response> => {
        if (this.down) throw new TypeError('Failed to fetch');
        if (!String(url).endsWith('/v1/cep')) return new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
        const body = JSON.parse(String(options?.body ?? '{}'));
        let cut = () => {};
        const gone = new Promise<never>((_, reject) => {
            options?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
            this.open.add(cut = () => reject(new TypeError('Failed to fetch')));
        });
        const work = async () => { await pause(this.network); const value = await this.reply(body); await pause(this.network); return value; };
        const value = await Promise.race([work(), gone]).finally(() => this.open.delete(cut));
        if (this.lose[body.method] > 0) { this.lose[body.method]--; throw new TypeError('Failed to fetch'); }
        if (this.down) throw new TypeError('Failed to fetch');
        return new Response(JSON.stringify(value), { headers: { 'content-type': 'application/json' } });
    };

    async reply({ id, method, params }: { id: number; method: string; params: any }): Promise<object> {
        this.asked.push({ method, params });
        try { return { jsonrpc: '2.0', id, result: await this.run(method, params) }; }
        catch (error: any) {
            if (typeof error?.code !== 'number') throw error;
            return { jsonrpc: '2.0', id, error };
        }
    }

    count = (method: string) => this.asked.filter(item => item.method === method).length;
    last = (method: string) => this.asked.filter(item => item.method === method).at(-1)?.params;
    private uuid = () => `00000000-0000-4000-8000-${String(++this.ids).padStart(12, '0')}`;

    // ---- the chat's event log ----
    log(chat: string, kind: string, data: object) {
        const events = this.logs.get(chat) ?? this.logs.set(chat, []).get(chat)!;
        events.push({ v: 1, id: `e_${++this.ids}`, session: chat, seq: events.length + 1, ts: new Date().toISOString(), kind, ...data });
    }
    private blobs = new Map<string, string>();
    private spokenRow = (chat: string, role: string, text: string) => this.log(chat, 'message', { role, text: this.kept(text), pos: this.logs.get(chat)!.filter(e => e.kind === 'message').length, ...(role === 'assistant' ? { source: 'engine', author: { type: 'agent', name: 'main', model: 'chat-model' } } : {}) });
    /** A text over 8 KB is kept beside the log. */
    private kept(text: string) {
        if (Buffer.byteLength(text) <= 8192) return text;
        const blob = `sha256:${String(++this.ids).padStart(64, '0')}`;
        this.blobs.set(blob, text);
        return { blob, size: Buffer.byteLength(text) };
    }
    private asking = new Map<string, Promise<void>>();
    /** One question of a chat at a time; the next waits until the reply of a stopped one is in the log. */
    private async question(chat: string): Promise<() => void> {
        const before = this.asking.get(chat);
        let free = () => {};
        this.asking.set(chat, new Promise(done => { free = done; }));
        await before;
        return free;
    }
    view(chat: string): any[] {
        const events = this.logs.get(chat) ?? [];
        if (!events.some(e => e.kind.startsWith('app.message'))) return events.filter(e => e.kind === 'message' && e.text)
            .map(e => ({ id: `engine-message:${e.pos}`, sender: e.role, text: this.blobs.get(e.text.blob) ?? e.text, date: Date.parse(e.ts), time: '', ...(e.author ? { model: e.author.model } : {}) }));
        const rows = new Map<string, any>();
        for (const e of events) { if (e.kind === 'app.message') rows.set(e.msg_id, e.message); if (e.kind === 'app.message.deleted') rows.delete(e.msg_id); }
        return [...rows.values()];
    }

    private async run(method: string, p: any): Promise<any> {
        switch (method) {
            case 'rpc.discover': return { methods: ['start', 'input', 'events', 'played', 'interrupt', 'pause', 'resume', 'end'].map(name => ({ name: `voice.${name}` })) };
            case 'sessions.create': { const id = `chat-${++this.ids}`; this.logs.set(id, []); return { id, last_seq: 0, project_id: p.project_id }; }
            case 'sessions.header': case 'sessions.set_header': return { id: p.session_id, last_seq: this.logs.get(p.session_id)?.length ?? 0 };
            case 'sessions.list': return { sessions: [], total: 0 };
            case 'sessions.messages': { const rows = this.view(p.session_id), end = rows.length - (p.offset ?? 0); return { messages: rows.slice(p.limit === undefined ? 0 : Math.max(0, end - p.limit), Math.max(0, end)), total: rows.length }; }
            case 'sessions.events': {
                const all = this.logs.get(p.session_id) ?? [], events = all.filter(e => e.seq >= (p.from_seq ?? 1)).slice(0, p.limit ?? 500);
                return { session_id: p.session_id, total: all.length, skipped_lines: 0, next_from_seq: null, events };
            }
            case 'sessions.get_blob': {
                const text = this.blobs.get(p.ref);
                return text === undefined ? refuse('blob_not_found', {}, -32004) : { base64: Buffer.from(text).toString('base64'), size: Buffer.byteLength(text) };
            }
            case 'sessions.put_messages': {
                const now = this.view(p.session_id), owned = this.logs.get(p.session_id)?.some(e => e.kind.startsWith('app.message'));
                for (const message of owned ? p.messages : [...now, ...p.messages]) this.log(p.session_id, 'app.message', { msg_id: message.id, message });
                await pause(this.saveMs);
                return { written: p.messages.length, total: this.view(p.session_id).length };
            }
            case 'voice.start': return this.start(p);
        }
        if (!method.startsWith('voice.')) throw { code: -32601, message: 'no such method' };
        const call = this.calls.get(p.call_id);
        if (!call || call.lease_id !== p.lease_id || Date.now() > call.expires) {
            if (method === 'voice.end' && this.ended.has(p.call_id)) return { state: 'ended' };
            if (call) this.close(call);
            refuse('call_not_found', {}, -32004);
        }
        call!.expires = Date.now() + this.leaseMs;
        switch (method) {
            case 'voice.end': this.close(call!); return { state: 'ended' };
            case 'voice.input': return this.input(call!, p);
            case 'voice.events': return this.events(call!, p);
            case 'voice.played': return this.played(call!, p);
            default: return this.command(call!, method, p);
        }
    }

    // ---- calls ----
    private ended = new Set<string>();
    close(call: Call) { call.turn && (call.turn.stopped = true); this.calls.delete(call.call_id); this.ended.add(call.call_id); this.wake(call); }
    private start(p: any) {
        for (const role of ['stt', 'chat', 'tts']) if (!this.models.includes(role)) refuse('model_not_found', { role }, -32004);
        if (!this.logs.has(p.session_id)) refuse('session_not_found', {}, -32004);
        const open = [...this.calls.values()].find(call => call.chat === p.session_id && Date.now() <= call.expires);
        if (open && open.key !== p.request_id) { if (!p.take_over) refuse('chat_has_call', { own: true }); this.close(open); }
        else if (!open && this.calls.size >= this.maxCalls) refuse('voice_busy', { limit: this.maxCalls });
        const call: Call = open?.key === p.request_id ? open! : { chat: p.session_id, call_id: this.uuid(), lease_id: this.uuid(), key: p.request_id, state: 'listening', epoch: 1, seq: 0, previous: '', samples: 0, finalized: false,
            turn: null, turns: 0, generation: 0, events: [], latest: 0, audio: [], heard: 0, sent: 0, commands: [], expires: Date.now() + this.leaseMs, waiting: new Set() };
        this.calls.set(call.call_id, call);
        return { call_id: call.call_id, lease_id: call.lease_id, state: 'listening', epoch: 1, next_seq: 1, settings: p.settings, coverage: { recognition: 'Exact', synthesis: 'Exact' } };
    }
    private wake(call: Call) { for (const go of [...call.waiting]) go(); call.waiting.clear(); }
    private push(call: Call, type: string, data: object | null = null) {
        call.events.push({ id: ++call.latest, type, generation: call.turn?.generation ?? null, data });
        while (call.events.length > 512 && !(call.turn && call.events[0].generation === call.turn.generation && call.events.length <= 8192)) call.events.shift();
        this.wake(call);
    }
    private listen(call: Call) { if (call.turn) call.turn.stopped = true; call.turn = null; call.generation++; call.audio = []; call.sent = 0; call.heard = 0; call.state = 'listening'; this.wake(call); }

    private input(call: Call, p: any) {
        const packet = (type: string) => refuse(type, { expected_seq: call.seq + 1, epoch: call.epoch, state: call.state });
        const samples = Buffer.from(p.pcm_b64, 'base64').length / 2;
        if (p.epoch !== call.epoch) packet('stale_epoch');
        if (p.seq === call.seq) return p.pcm_b64 === call.previous && p.final === call.finalized ? { accepted_seq: p.seq, credit_frames: 8 } : packet('packet_conflict');
        if (call.state !== 'listening') packet('not_listening');
        if (p.seq !== call.seq + 1) packet('packet_gap');
        if (samples > 4096 || (!p.final && samples % 512) || (!samples && (!p.final || !call.samples))) packet('invalid_packet');
        if (call.samples + samples > 960_000) packet('too_long');
        Object.assign(call, { seq: p.seq, previous: p.pcm_b64, finalized: p.final, samples: call.samples + samples });
        if (p.final) {
            this.received.push(call.samples);
            call.samples = 0; call.heard = 0; call.state = 'processing'; call.generation++;
            call.turn = { number: ++call.turns, generation: call.generation, stopped: false };
            void this.work(call, call.turn, this.turns.shift() ?? { said: 'Hello', answer: 'Hi.', parts: [160] });
        }
        return { accepted_seq: p.seq, credit_frames: 8 };
    }
    private async work(call: Call, turn: Turn, plan: FakeTurn) {
        const takes = plan.takes ?? 40;
        await pause(takes); if (turn.stopped) return;
        if (!plan.said) { this.push(call, 'voice.repeat'); return this.listen(call); }
        this.push(call, 'transcript.final', { text: plan.said });
        const free = await this.question(call.chat);
        try {
            // Stopped before the chat model was asked: the words are in no log
            if (turn.stopped) return;
            await pause(plan.loads ?? 10);
            this.spokenRow(call.chat, 'user', plan.said);
            await pause(takes);
            const logged = (text: string) => this.spokenRow(call.chat, 'assistant', text);
            if (turn.stopped) return logged('');
            if (plan.error) { this.push(call, 'voice.error', plan.error); return this.listen(call); }
            if (!plan.answer?.trim()) { logged(''); this.push(call, 'voice.error', { role: 'chat', reason: 'empty_answer', retryable: true }); return this.listen(call); }
            const whole = () => { logged(plan.answer!); this.push(call, 'answer.final', { text: plan.answer }); free(); };
            if (!plan.deltas) whole();
            if (plan.textOnly) { this.push(call, 'voice.text_only', plan.textOnly); return this.listen(call); }
            const parts = plan.parts ?? [160], ends = parts.length - 1;
            for (const [at, samples] of parts.entries()) {
                await pause(plan.gaps?.[at] ?? takes);
                if (turn.stopped) { if (plan.deltas) logged(plan.deltas.slice(0, at).join('')); return; }
                if (plan.deltas?.[at]) this.push(call, 'answer.delta', { sentence: at + 1, text: plan.deltas[at] });
                if (at === ends) {
                    if (plan.rest) this.push(call, 'answer.delta', { sentence: parts.length + 1, text: plan.rest });
                    if (plan.deltas) whole();
                    for (const note of plan.notes ?? []) this.push(call, note.type, note.data);
                }
                // Two seconds ahead at most
                while (!turn.stopped && call.audio.reduce((sum, part) => sum + part.samples, 0) + samples > 32_000) await pause(5);
                if (turn.stopped) return;
                call.audio.push({ chunk: at + 1, rate: 16000, samples, pcm_b64: Buffer.alloc(samples * 2, 9).toString('base64'), last: at === ends, sentence: plan.deltas ? at + 1 : null });
                this.wake(call);
            }
        } finally { free(); }
    }
    private async events(call: Call, p: any) {
        const from = Date.now();
        let until = from + (p.wait_ms ?? 0), collecting = 0;
        for (;;) {
            if (!this.calls.has(call.call_id) || Date.now() > call.expires) refuse('call_not_found', {}, -32004);
            const oldest = call.latest - call.events.length, after = p.after ?? 0;
            if (after < oldest || after > call.latest) refuse('cursor_expired', { latest: call.latest, oldest });
            if ((p.after_chunk === undefined) !== (p.generation === undefined)) throw { code: -32602, message: 'invalid', data: { type: 'invalid_params' } };
            const events = call.events.filter(event => event.id > after).slice(0, p.limit ?? 32), next = after + events.length;
            const generation = call.turn?.generation ?? 0, have = p.generation === generation ? p.after_chunk : 0;
            // Sound comes with the last events only
            const queued = next === call.latest ? call.audio : [], known = p.after_chunk === undefined ? call.sent : have;
            const audio = queued.filter(part => part.chunk > have), sum = (parts: any[]) => parts.reduce((total, part) => total + part.samples, 0);
            const fresh = audio.filter(part => part.chunk > known), left = sum(queued.filter(part => part.chunk <= known));
            // A client without a cursor may have lost a reply: the same sound again after a second
            if (audio.length) until = Math.min(until, from + 1000);
            const little = sum(fresh) < 8000 && !fresh.some(part => part.last) && left >= 8000;
            if (!events.length && fresh.length && little) until = Math.min(until, (collecting ||= Date.now()) + 500);
            if (events.length || (fresh.length && !little) || Date.now() >= until) {
                call.sent = Math.max(call.sent, ...audio.map(part => part.chunk));
                return { events, audio: audio.map(({ samples: _, ...part }) => part), next, latest: call.latest, state: call.state, epoch: call.epoch, turn: call.turn?.number ?? 0, generation };
            }
            await Promise.race([new Promise<void>(go => call.waiting.add(go)), pause(Math.min(until - Date.now(), 50))]);
        }
    }
    private played(call: Call, p: any) {
        if (!call.turn || call.turn.generation !== p.generation) {
            if (call.heard === p.chunk) return { through_chunk: p.chunk, samples: p.samples };
            refuse('stale_turn', { turn: call.turn?.number, generation: call.turn?.generation });
        }
        if (call.heard === p.chunk) return { through_chunk: p.chunk, samples: p.samples };
        const head = call.audio[0];
        if (!head || head.chunk !== p.chunk || p.chunk > call.sent) refuse('chunk_out_of_order', { expected_chunk: head?.chunk ?? null });
        if (p.samples !== head.samples || !p.complete) refuse('invalid_samples', { expected_chunk: head.chunk });
        call.state = 'speaking'; call.audio.shift(); call.heard = p.chunk;
        if (head.last) { this.push(call, 'voice.listen'); this.listen(call); call.heard = p.chunk; }
        this.wake(call);
        return { through_chunk: p.chunk, samples: p.samples };
    }
    private command(call: Call, method: string, p: any) {
        const expected = (call.commands.at(-1)?.cmd ?? 0) + 1, asked = JSON.stringify([method, p]);
        const used = call.commands.find(item => item.cmd === p.cmd || item.key === p.request_id);
        if (used) { if (used.asked === asked) { if (used.answer.error) throw used.answer.error; return used.answer; } refuse('request_conflict', { expected_cmd: expected }); }
        if (p.cmd !== expected) refuse('cmd_out_of_order', { expected_cmd: expected });
        let answer: any;
        const wrong = (type: string, extra: object) => { answer = { error: { code: -32005, message: type, data: { type, ...extra } } }; };
        if (method === 'voice.interrupt') {
            if (!call.turn || call.turn.number !== p.turn || call.turn.generation !== p.generation) wrong('stale_turn', { turn: call.turn?.number ?? null, generation: call.turn?.generation ?? null });
            else { this.push(call, 'voice.stop', { reason: p.reason }); this.listen(call); answer = { state: 'listening', epoch: call.epoch, stopped_generation: p.generation }; }
        } else if (method === 'voice.pause') {
            if (call.state === 'paused') wrong('wrong_state', { state: call.state, epoch: call.epoch });
            else { this.push(call, 'voice.stop', { reason: p.reason }); this.listen(call); Object.assign(call, { state: 'paused', epoch: call.epoch + 1, seq: 0, samples: 0, finalized: false, previous: '' }); answer = { state: 'paused', epoch: call.epoch, stopped_generation: null }; }
        } else if (call.state !== 'paused') wrong('wrong_state', { state: call.state, epoch: call.epoch });
        else { call.state = 'listening'; this.push(call, 'voice.listen'); answer = { state: 'listening', epoch: call.epoch, stopped_generation: null }; }
        call.commands.push({ cmd: p.cmd, key: p.request_id, asked, answer });
        if (answer.error) throw answer.error;
        return answer;
    }
}
