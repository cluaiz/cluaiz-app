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
    /** Which delta each part says; without it one each. A number that is left out is a delta that is not read, e.g. a table. */
    sentences?: number[];
    /** What the voice reads of each delta, when it is not the text itself. */
    spoken?: string[];
    /** Each delta is first written word by word (answer.partial), with this pause (ms). */
    types?: number;
    /** The recording is dropped without a word (voice.ignored), for this reason. */
    ignored?: 'echo' | 'no_speech';
    /** What is understood after each packet while the user still talks (transcript.partial). */
    hears?: string[];
    /** Text after the last spoken sentence, e.g. a table: a delta without sound. */
    rest?: string;
    /** Time in the queue of the chat model, before `loads` (ms). A question that is stopped there is written nowhere. */
    queued?: number;
    /** Time between `transcript.final` and the logged question: the loading of the chat model (ms). */
    loads?: number;
    /** Lengths of the spoken parts in samples at 16 kHz. The last one is marked `last`. */
    parts?: number[];
    /** `answer.words` before each part: the number of a word in `spoken`, and its start and end in the sentence (ms). */
    times?: [word: number, start: number, end: number][][];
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
/** An agent that works beside a chat, as `work.list` gives it. */
export interface FakeJob { task_id: string; title: string; agent: string; agent_name: string; session_id: string; model: string; status: string; text: string; step: number; created_at: string; ended_at: string | null; reason: string | null; result: string | null; approval: any; asked: string }
interface Report { job: FakeJob; status: string; text: string; plan: FakeTurn }
interface Turn { number: number; generation: number; stopped: boolean; /** It tells the result of an agent. */ report?: Report; heard?: boolean; /** Log ids of the result and of what was said about it. */ rows?: string[]; /** The voice speaks by itself. */ says?: 'greeting' | 'update' }
interface Call {
    chat: string; call_id: string; lease_id: string; key: string; state: string; epoch: number; seq: number; previous: string; samples: number; finalized: boolean;
    turn: Turn | null; turns: number; generation: number; events: any[]; latest: number; dropped: number; reports: Report[]; telling: boolean; /** What the voice said by itself and is not in the log yet. */ said: { said: string; text: string }[]; audio: any[]; heard: number; sent: number;
    /** What the user said in turns that were stopped before the chat had it (voice/unsaid.rs): the next turn gets it. */
    unsaid: Unsaid;
    commands: { cmd: number; key: string; asked: string; answer: any }[]; expires: number; waiting: Set<() => void>;
}
interface Sound { samples: number; said: string[] }
/** `sound`: of the turn that is recognised now, and of stopped ones; `words`: the same for recognised words. */
interface Unsaid { sound: Sound | null; stopped: Sound | null; words: string | null; waiting: string[]; forgotten: number }
const nothing = (forgotten = 0): Unsaid => ({ sound: null, stopped: null, words: null, waiting: [], forgotten });
const pause = (ms: number) => new Promise<void>(done => setTimeout(done, ms));
const refuse = (type: string, extra: object = {}, code = -32005) => { throw { code, message: type, data: { type, ...extra } }; };

/** The first line of a result is for the model: the Engine shows the rest (`agents/src/memory/app_messages.rs`). */
const forUser = (text: string, job?: object): string => job ? text.slice(text.indexOf('\n\n') + 2) : text;

export class FakeVoiceEngine {
    turns: FakeTurn[] = [];
    leaseMs = 120_000;
    /** `no_jobs` of `voice.start`: only an Engine that tells why a call can give no work to agents has it. */
    noJobs: { reason: string; message: string } | null = null;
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
    /** `voice.input` takes what the App read aloud meanwhile. */
    takesHeard = false;
    logs = new Map<string, any[]>();
    calls = new Map<string, Call>();
    /** The samples of each recording as the App sent it, and as the speech model got it: behind those of stopped turns. */
    received: number[] = [];
    recognised: number[] = [];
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
    /** The messages of the transcript: without the ones that were taken back. */
    private messages(chat: string) { const all = this.logs.get(chat) ?? [], gone = new Set(all.filter(e => e.kind === 'message.retracted').map(e => e.retracts)); return all.filter(e => e.kind === 'message' && !gone.has(e.id)); }
    private spokenRow = (chat: string, role: string, text: string, job?: object) => { this.logSaid(chat); this.log(chat, 'message', { role, text: this.kept(text), pos: this.messages(chat).length, ...(job ? { job } : {}), ...(role === 'assistant' ? { source: 'engine', author: { type: 'agent', name: 'main', model: 'chat-model' } } : {}) }); };
    /** What the voice said by itself stands before the next row. */
    private logSaid(chat: string) { for (const { said, text } of this.callOf(chat)?.said.splice(0) ?? []) this.log(chat, 'message', { role: 'assistant', text, said, pos: this.messages(chat).length, source: 'engine', author: { type: 'agent', name: 'main', model: 'chat-model' } }); }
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
        const live = [...this.jobs.values()].find(job => job.session_id === chat && ['working', 'input_required'].includes(job.status));
        if (live) return [...this.messages(chat).map(e => ({ id: `engine-message:${e.pos}`, sender: e.role, text: e.text, date: Date.parse(e.ts), time: '' })),
            { id: `live:${live.task_id}`, sender: 'assistant', text: live.text, running: true, steps: [{ tool: 'fetch', text: live.text, status: 'running' }] }];
        const told = new Set(this.messages(chat).filter(e => e.job && e.job.status !== 'input_required').map(e => e.job.task_id));
        if (!events.some(e => e.kind.startsWith('app.message'))) return events.filter(e => (e.kind === 'job.started' && !told.has(e.task_id)) || (e.text && this.messages(chat).includes(e)))
            .map(e => e.kind === 'job.started' ? { id: `job-start:${e.task_id}`, sender: 'job', text: e.text, date: Date.parse(e.ts), time: '', job: { task_id: e.task_id, title: e.title, agent: e.agent, agent_name: e.agent_name, session_id: e.session_id, status: this.jobs.get(e.task_id)!.status } }
                : ({ id: `engine-message:${e.pos}`, sender: e.job ? 'job' : e.role, ...(e.job ? { job: e.job } : {}), text: forUser(this.blobs.get(e.text.blob) ?? e.text, e.job), date: Date.parse(e.ts), time: '', ...(e.author ? { model: e.author.model } : {}) }));
        const rows = new Map<string, any>();
        for (const e of events) { if (e.kind === 'app.message') rows.set(e.msg_id, e.message); if (e.kind === 'app.message.deleted') rows.delete(e.msg_id); }
        return [...rows.values()];
    }

    private async run(method: string, p: any): Promise<any> {
        switch (method) {
            case 'rpc.discover': if (p.group === 'work') return { methods: this.agents ? ['list', 'start', 'cancel'].map(name => ({ name: `work.${name}` })) : [] }; return { methods: ['start', 'input', 'events', 'played', 'interrupt', 'pause', 'resume', 'end'].map(name => ({ name: `voice.${name}`, params: ['call_id', 'lease_id', ...(name === 'input' && this.takesHeard ? ['heard'] : [])].map(name => ({ name })) })) };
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
                if (p.replace) for (const row of now) if (!p.messages.some((item: any) => item.id === row.id)) this.log(p.session_id, 'app.message.deleted', { msg_id: row.id });
                await pause(this.saveMs);
                return { written: p.messages.length, total: this.view(p.session_id).length };
            }
            case 'voice.start': return this.start(p);
        }
        if (this.agents && /^(work|approvals)\./.test(method)) return this.work_(method, p);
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
    close(call: Call) { this.stepBack(call); if (this.messages(call.chat).length) this.logSaid(call.chat); call.turn && (call.turn.stopped = true); this.calls.delete(call.call_id); this.ended.add(call.call_id); this.wake(call); }
    private start(p: any) {
        for (const role of ['stt', 'chat', 'tts']) if (!this.models.includes(role)) refuse('model_not_found', { role }, -32004);
        if (!this.logs.has(p.session_id)) refuse('session_not_found', {}, -32004);
        const open = [...this.calls.values()].find(call => call.chat === p.session_id && Date.now() <= call.expires);
        if (open && open.key !== p.request_id) { if (!p.take_over) refuse('chat_has_call', { own: true }); this.close(open); }
        else if (!open && this.calls.size >= this.maxCalls) refuse('voice_busy', { limit: this.maxCalls });
        const call: Call = open?.key === p.request_id ? open! : { chat: p.session_id, call_id: this.uuid(), lease_id: this.uuid(), key: p.request_id, state: 'listening', epoch: 1, seq: 0, previous: '', samples: 0, finalized: false,
            turn: null, turns: 0, generation: 0, events: [], latest: 0, audio: [], heard: 0, sent: 0, commands: [], expires: Date.now() + this.leaseMs, waiting: new Set(), dropped: 0, reports: [], telling: false, said: [], unsaid: nothing() };
        this.calls.set(call.call_id, call);
        return { call_id: call.call_id, lease_id: call.lease_id, state: 'listening', epoch: 1, next_seq: 1, settings: p.settings, coverage: { recognition: 'Exact', synthesis: 'Exact' }, ...(this.noJobs ? { no_jobs: this.noJobs } : {}) };
    }
    /** The voice speaks without a question: it greets, or tells how far the agents are. */
    say(chat: string, says: 'greeting' | 'update', plan: FakeTurn) {
        const call = this.callOf(chat)!;
        if (call.state !== 'listening' || call.samples) throw new Error(`cannot speak now: ${call.state}`);
        call.state = 'processing'; call.heard = 0; call.generation++;
        call.turn = { number: ++call.turns, generation: call.generation, stopped: false, says };
        this.push(call, 'voice.say', { kind: says, tasks: [] });
        void this.work(call, call.turn, plan);
    }
    // ---- agents beside the chat ----
    /** Off: an Engine from before them. */
    agents = false;
    /** `work.*` is refused with this, e.g. for a sign-in without the right. */
    refusesWork: { code: number; message: string; data?: object } | null = null;
    jobs = new Map<string, FakeJob>();
    /** Quiet that a report waits for (ms). */
    quiet = 30;
    private started = new Map<string, string>();
    private callOf = (chat: string) => [...this.calls.values()].find(call => call.chat === chat);
    private chatOf = (job: FakeJob) => job.session_id.split('/agents/')[0];
    private jobEvent(job: FakeJob, type: string, more: object = {}) {
        const call = this.callOf(this.chatOf(job));
        if (call) { call.events.push({ id: ++call.latest, type, generation: null, data: { task_id: job.task_id, title: job.title, agent: job.agent, agent_name: job.agent_name, session_id: job.session_id, text: job.text.slice(0, 200), ...more } }); this.wake(call); }
    }
    startJob(chat: string, title: string, agent_name = title, agent = agent_name.toLowerCase().replace(/ /g, '-')): FakeJob {
        const job: FakeJob = { task_id: `t_${++this.ids}`, title, agent, agent_name, session_id: `${chat}/agents/${agent}`, model: 'chat', status: 'working', text: title, step: 0, created_at: new Date().toISOString(), ended_at: null, reason: null, result: null, approval: null, asked: title };
        this.jobs.set(job.task_id, job);
        this.log(chat, 'job.started', { task_id: job.task_id, title, agent, agent_name, session_id: job.session_id, text: title });
        if (!this.logs.has(job.session_id)) this.logs.set(job.session_id, []);
        this.spokenRow(job.session_id, 'user', title);
        this.jobEvent(job, 'job.started');
        return job;
    }
    stepJob(job: FakeJob, text: string) { job.step++; job.text = text; this.jobEvent(job, 'job.step', { tool: 'fetch', step: job.step }); }
    askJob(job: FakeJob, tool: string, plan?: FakeTurn): string {
        const approval_id = `a_${++this.ids}`;
        Object.assign(job, { status: 'input_required', approval: { approval_id, tool, parameters: { path: 'x' }, timeout_seconds: 300 } });
        this.jobEvent(job, 'job.approval', job.approval);
        if (plan) this.tell({ job, status: 'input_required', text: `[Background job] ${job.agent_name} asks for ${tool}.\n\n`, plan });
        return approval_id;
    }
    /** The job ends. With a call it is told in `plan`; without one, or with `alone`, its result goes into the chat's log. */
    endJob(job: FakeJob, status: 'completed' | 'failed' | 'cancelled', result = '', plan: FakeTurn = { answer: `${job.agent_name} is done.`, parts: [320] }, alone = false) {
        if (!['working', 'input_required'].includes(job.status)) return;
        Object.assign(job, { status, ended_at: new Date().toISOString(), approval: null, ...(status === 'completed' ? { result, text: result.slice(0, 200) } : { reason: status === 'failed' ? result || 'worker_failed' : null }) });
        this.log(this.chatOf(job), 'job.ended', { task_id: job.task_id, status });
        this.spokenRow(job.session_id, 'assistant', result);
        this.jobEvent(job, { completed: 'job.done', failed: 'job.failed', cancelled: 'job.stopped' }[status], status === 'failed' ? { reason: job.reason } : {});
        if (status === 'cancelled') return;
        this.tell({ job, status, text: `[Background job] ${job.title}: ${status}\n\n${result}`, plan }, alone);
    }
    private tell(report: Report, alone = false) {
        const chat = this.chatOf(report.job), call = this.callOf(chat);
        if (!call || alone) { if (report.status !== 'input_required') { this.spokenRow(chat, 'user', report.text, this.about(report)); this.spokenRow(chat, 'assistant', ''); } return; }
        call.reports.push(report);
        void this.serve(call);
    }
    private about = ({ job, status }: Report) => ({ task_id: job.task_id, title: job.title, agent: job.agent, agent_name: job.agent_name, session_id: job.session_id, status });
    /** One report after the other, each when nobody has talked for a while. */
    private async serve(call: Call) {
        if (call.telling) return;
        call.telling = true;
        for (let calm = 0; this.calls.has(call.call_id) && (call.reports.length || call.turn?.report);) {
            await pause(5);
            calm = call.state === 'listening' && !call.samples ? calm + 5 : 0;
            const report = call.reports[0];
            if (calm < this.quiet || !report || !this.calls.has(call.call_id)) continue;
            call.reports.shift();
            calm = 0;
            call.state = 'processing'; call.heard = 0; call.generation++;
            call.turn = { number: ++call.turns, generation: call.generation, stopped: false, report, rows: [] };
            this.push(call, 'job.report', { ...this.about(report), text: report.text });
            void this.work(call, call.turn, report.plan);
        }
        call.telling = false;
        // The results of a call that has ended go into the chat alone
        if (!this.calls.has(call.call_id)) for (const report of call.reports.splice(0)) this.tell(report);
    }
    /** Nothing of the report was heard: it is taken out of the log and told again. */
    private stepBack(call: Call) {
        const turn = call.turn;
        if (!turn?.report || turn.heard) return;
        turn.heard = true;
        call.reports.unshift(turn.report);
        setTimeout(() => { for (const e of this.messages(call.chat).filter(e => turn.rows!.includes(e.id)).reverse()) this.log(call.chat, 'message.retracted', { pos: e.pos, retracts: e.id }); if (!this.calls.has(call.call_id)) for (const report of call.reports.splice(0)) this.tell(report); }, 5);
        void this.serve(call);
    }
    private work_(method: string, p: any): any {
        if (this.refusesWork) throw this.refusesWork;
        const job = this.jobs.get(p.task_id);
        switch (method) {
            case 'work.list': return { jobs: [...this.jobs.values()].filter(item => this.chatOf(item) === p.session_id).reverse().map(({ asked: _, ...item }) => ({ ...item })) };
            case 'work.start': {
                if (this.started.has(p.request_id)) return { task_id: this.started.get(p.request_id) };
                const agent = p.agent ?? 'worker';
                if ([...this.jobs.values()].some(item => item.session_id === `${p.session_id}/agents/${agent}` && ['working', 'input_required'].includes(item.status))) refuse('agent_busy');
                const name = [...this.jobs.values()].find(item => item.agent === agent)?.agent_name ?? p.title, fresh = this.startJob(p.session_id, p.title, name, agent);
                this.started.set(p.request_id, fresh.task_id);
                return { task_id: fresh.task_id };
            }
            case 'work.cancel':
                if (!job) return refuse('task_not_found', {}, -32004);
                if (!['working', 'input_required'].includes(job.status)) throw { code: -32602, message: 'The job had already ended', data: { type: 'invalid_params' } };
                this.endJob(job, 'cancelled');
                return {};
            case 'approvals.approve': case 'approvals.reject': {
                const asks = [...this.jobs.values()].find(item => item.approval?.approval_id === p.approval_id);
                if (!asks) return refuse('approval_not_found', {}, -32004);
                Object.assign(asks, { status: 'working', approval: null });
                this.jobEvent(asks, 'job.approval_done', { approval_id: p.approval_id, approved: method === 'approvals.approve' });
                const at = new Date().toISOString();
                return { approval: { id: p.approval_id, principal: 'me', method: 'tool', target: 'fetch', created_at: at, expires_at: at, status: method === 'approvals.approve' ? 'approved' : 'rejected' } };
            }
        }
        throw { code: -32601, message: 'no such method' };
    }
    private wake(call: Call) { for (const go of [...call.waiting]) go(); call.waiting.clear(); }
    private push(call: Call, type: string, data: object | null = null) {
        // Of a partial only the newest is kept
        if (type.endsWith('.partial')) call.events = call.events.filter(event => event.type !== type);
        call.events.push({ id: ++call.latest, type, generation: call.turn?.generation ?? null, data });
        while (call.events.length > 512 && !(call.turn && call.events[0].generation === call.turn.generation && call.events.length <= 8192)) call.dropped = call.events.shift().id;
        this.wake(call);
    }
    /** The user talks on: the next turn gets the sound, or the recognised words, of this one. */
    private goesOn({ unsaid }: Call) {
        if (unsaid.sound) unsaid.stopped = unsaid.sound;
        if (unsaid.words) unsaid.waiting.push(unsaid.words);
        unsaid.sound = unsaid.words = null;
    }
    private listen(call: Call) { if (call.turn) call.turn.stopped = true; call.turn = null; call.generation++; call.audio = []; call.sent = 0; call.heard = 0; call.state = 'listening'; this.wake(call); }

    private input(call: Call, p: any) {
        const packet = (type: string) => refuse(type, { expected_seq: call.seq + 1, epoch: call.epoch, state: call.state });
        const samples = Buffer.from(p.pcm_b64, 'base64').length / 2;
        if (p.epoch !== call.epoch) packet('stale_epoch');
        if (p.seq === call.seq) return p.pcm_b64 === call.previous && p.final === call.finalized ? { accepted_seq: p.seq, credit_frames: 8 } : packet('packet_conflict');
        // The user begins to talk before the first sound of a report
        if (call.state === 'processing' && (call.turn?.report || call.turn?.says) && p.seq === call.seq + 1 && !call.sent) { this.stepBack(call); this.push(call, 'voice.stop', { reason: 'speech' }); this.listen(call); }
        if (call.state !== 'listening') packet('not_listening');
        if (p.seq !== call.seq + 1) packet('packet_gap');
        if (samples > 4096 || (!p.final && samples % 512) || (!samples && (!p.final || !call.samples))) packet('invalid_packet');
        if (call.samples + samples > 960_000) packet('too_long');
        Object.assign(call, { seq: p.seq, previous: p.pcm_b64, finalized: p.final, samples: call.samples + samples });
        const hears = this.turns[0]?.hears;
        if (!p.final && hears?.length) this.push(call, 'transcript.partial', { epoch: p.epoch, seq: p.seq, text: hears.length > 1 ? hears.shift() : hears[0] });
        if (p.final) {
            this.received.push(call.samples);
            const plan = this.turns.shift() ?? { said: 'Hello', answer: 'Hi.', parts: [160] }, before = call.unsaid.stopped;
            call.unsaid.sound = { samples: call.samples + (before?.samples ?? 0), said: [...before?.said ?? [], ...(plan.said && !plan.ignored ? [plan.said] : [])] };
            call.unsaid.stopped = null;
            this.recognised.push(call.unsaid.sound.samples);
            call.samples = 0; call.heard = 0; call.state = 'processing'; call.generation++;
            call.turn = { number: ++call.turns, generation: call.generation, stopped: false };
            void this.work(call, call.turn, plan);
        }
        return { accepted_seq: p.seq, credit_frames: 8 };
    }
    private async work(call: Call, turn: Turn, plan: FakeTurn) {
        const takes = plan.takes ?? 40;
        await pause(takes); if (turn.stopped) return;
        const asks = !turn.report && !turn.says, unsaid = call.unsaid;
        if (asks) {
            const said = unsaid.sound!.said.join(' ');
            unsaid.sound = null;
            // A cough stopped the turn before: its question is answered, and nothing is told of the cough
            if (said) { this.push(call, 'transcript.final', { text: said }); unsaid.words = said; }
            else if (!unsaid.waiting.length) { this.push(call, ...(plan.ignored ? ['voice.ignored', { reason: plan.ignored }] as const : ['voice.repeat'] as const)); return this.listen(call); }
        }
        const free = await this.question(call.chat);
        try {
            // Stopped before the chat model was asked: the words wait for the next turn
            if (turn.stopped) return;
            const question = [...call.unsaid.waiting, ...(call.unsaid.words ? [call.unsaid.words] : [])].join(' '), { forgotten } = call.unsaid;
            if (asks) Object.assign(call.unsaid, { waiting: [], words: null });
            for (const end = Date.now() + (plan.queued ?? 0); Date.now() < end; await pause(2)) if (turn.stopped) { if (asks && forgotten === call.unsaid.forgotten) call.unsaid.waiting.unshift(question); return; }
            await pause(plan.loads ?? 10);
            const row = (role: string, text: string, job?: object) => { this.spokenRow(call.chat, role, text, job); turn.rows?.push(this.logs.get(call.chat)!.at(-1).id); };
            if (turn.report) row('user', turn.report.text, { ...this.about(turn.report), call_id: call.call_id, generation: turn.generation }); else if (asks) row('user', question);
            await pause(takes);
            const logged = (text: string) => { if (!turn.says) row('assistant', text); else if (text) call.said.push({ said: turn.says, text }); };
            if (turn.stopped) return logged('');
            if (plan.error) { this.push(call, 'voice.error', plan.error); return this.listen(call); }
            if (!plan.answer?.trim()) { logged(''); this.push(call, 'voice.error', { role: 'chat', reason: 'empty_answer', retryable: true }); return this.listen(call); }
            const whole = () => { logged(plan.answer!); this.push(call, 'answer.final', { text: plan.answer }); free(); };
            if (!plan.deltas) whole();
            if (plan.textOnly) { this.push(call, 'voice.text_only', plan.textOnly); return this.listen(call); }
            const parts = plan.parts ?? [160], ends = parts.length - 1;
            let given = 0;
            /** The deltas up to this number, each written word by word before it. */
            const write = async (upTo: number) => {
                while (plan.deltas && given < Math.min(upTo, plan.deltas.length)) {
                    const text = plan.deltas[given], spoken = plan.sentences && !plan.sentences.includes(given + 1) ? '' : plan.spoken?.[given] ?? (plan.times ? text.trim() : undefined);
                    if (plan.types !== undefined) for (const word of text.matchAll(/\s*\S+/g)) {
                        this.push(call, 'answer.partial', { after: given, text: text.slice(0, word.index! + word[0].length) });
                        await pause(plan.types);
                        if (turn.stopped) return;
                    }
                    this.push(call, 'answer.delta', { sentence: ++given, text, ...(spoken === undefined ? {} : { spoken }) });
                }
            };
            for (const [at, samples] of parts.entries()) {
                // A stop ends the model at once, also in the middle of a pause
                for (const end = Date.now() + (plan.gaps?.[at] ?? takes); !turn.stopped && Date.now() < end;) await pause(Math.min(10, end - Date.now()));
                const sentence = plan.sentences?.[at] ?? at + 1;
                if (!turn.stopped) await write(at === ends ? Infinity : sentence);
                if (turn.stopped) { if (plan.deltas) logged(plan.deltas.slice(0, given).join('')); return; }
                if (at === ends) {
                    if (plan.rest) this.push(call, 'answer.delta', { sentence: parts.length + 1, text: plan.rest });
                    if (plan.deltas) whole();
                    for (const note of plan.notes ?? []) this.push(call, note.type, note.data);
                }
                // Two seconds ahead at most
                while (!turn.stopped && call.audio.reduce((sum, part) => sum + part.samples, 0) + samples > 32_000) await pause(5);
                if (turn.stopped) return;
                if (plan.times?.[at]?.length) this.push(call, 'answer.words', { sentence, words: plan.times[at] });
                call.audio.push({ chunk: at + 1, rate: 16000, samples, pcm_b64: Buffer.alloc(samples * 2, 9).toString('base64'), last: at === ends, sentence: plan.deltas ? sentence : null });
                this.wake(call);
            }
        } finally { free(); }
    }
    private async events(call: Call, p: any) {
        const from = Date.now();
        let until = from + (p.wait_ms ?? 0), collecting = 0;
        for (;;) {
            if (!this.calls.has(call.call_id) || Date.now() > call.expires) refuse('call_not_found', {}, -32004);
            const oldest = call.events.length ? call.dropped : call.latest, after = p.after ?? 0;
            if (after < oldest || after > call.latest) refuse('cursor_expired', { latest: call.latest, oldest });
            if ((p.after_chunk === undefined) !== (p.generation === undefined)) throw { code: -32602, message: 'invalid', data: { type: 'invalid_params' } };
            const events = call.events.filter(event => event.id > after).slice(0, p.limit ?? 32), next = events.at(-1)?.id ?? after;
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
        call.state = 'speaking'; if (call.turn) call.turn.heard = true; call.audio.shift(); call.heard = p.chunk;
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
            else { if (p.reason === 'speech') this.goesOn(call); else call.unsaid = nothing(call.unsaid.forgotten + 1); this.stepBack(call); this.push(call, 'voice.stop', { reason: p.reason }); this.listen(call); answer = { state: 'listening', epoch: call.epoch, stopped_generation: p.generation }; }
        } else if (method === 'voice.pause') {
            if (call.state === 'paused') wrong('wrong_state', { state: call.state, epoch: call.epoch });
            else { call.unsaid = nothing(call.unsaid.forgotten + 1); this.stepBack(call); this.push(call, 'voice.stop', { reason: p.reason }); this.listen(call); Object.assign(call, { state: 'paused', epoch: call.epoch + 1, seq: 0, samples: 0, finalized: false, previous: '' }); answer = { state: 'paused', epoch: call.epoch, stopped_generation: null }; }
        } else if (call.state !== 'paused') wrong('wrong_state', { state: call.state, epoch: call.epoch });
        else { call.state = 'listening'; this.push(call, 'voice.listen'); answer = { state: 'listening', epoch: call.epoch, stopped_generation: null }; }
        call.commands.push({ cmd: p.cmd, key: p.request_id, asked, answer });
        if (answer.error) throw answer.error;
        return answer;
    }
}
