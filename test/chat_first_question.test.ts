// Bundle as chat_waiting_send.test.ts (see test/README.md)
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { useChatSend } from '../src/features/chat/hooks/useChatSend';
import { startApprovalExpiry } from '../src/features/chat/approvals';
import { cluaizEngine } from '../src/core/engine';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager';
import { useChatStore, type ChatMessage } from '../src/store/chat/useChatStore';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { useEngineStore } from '../src/store/engine/useEngineStore';

/**
 * The real send hook, store, storage and client against an Engine in memory that logs a question when its request
 * arrives, and shows and takes over its own log as `agents/src/memory/app_messages.rs` does.
 */
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
const page = new EventTarget();
Object.assign(globalThis, { window: globalThis, location: { pathname: '/', search: '', hash: '', href: 'http://app/', origin: 'http://app' }, history: { pushState() {}, replaceState() {}, state: null },
    addEventListener: page.addEventListener.bind(page), removeEventListener: page.removeEventListener.bind(page), dispatchEvent: page.dispatchEvent.bind(page) });
const word = (content: string) => ({ choices: [{ delta: { content } }] });
type Row = { id: string; sender: string; text: string };

let engines = 0;
class Engine {
    logs = new Map<string, any[]>();
    /** Every request in its order. */
    order: string[] = [];
    rejected: string[] = [];
    failing = new Set<string>();
    slow: Record<string, number> = {};
    /** The chats of the saved list. */
    listed: string[] = [];
    answers: ((say: (event: object) => void) => Promise<void>)[] = [];
    /** The newest message at each position, as `transcript.rs`: a request edits the ones that it sends otherwise and takes back the ones behind its end. */
    transcript(id: string): any[] {
        const slots = new Map<number, any>();
        for (const event of this.logs.get(id)!) if (event.kind === 'message') slots.set(event.pos, event); else if (event.kind === 'message.retracted') slots.delete(event.pos);
        return [...slots.values()].sort((a, b) => a.pos - b.pos);
    }
    private ingest(id: string, sent: { role: string; content: string }[]) {
        const log = this.logs.get(id)!, now = this.transcript(id);
        sent.forEach(({ role, content }, pos) => { if (now.find(event => event.pos === pos)?.text !== content) log.push({ kind: 'message', pos, role, text: content }); });
        for (const { pos } of now) if (pos >= sent.length) log.push({ kind: 'message.retracted', pos });
    }
    /** The beginning of the names of its chats, another one in each test: a save that fails is remembered by the name, also after its test. */
    prefix = `s${++engines}-`;
    get first() { return `${this.prefix}1`; }
    view(id: string): Row[] {
        const log = this.logs.get(id)!;
        if (!log.some(event => event.kind.startsWith('app.'))) return this.transcript(id).map(event => ({ id: `engine-message:${event.pos}`, sender: event.role, text: event.text }));
        const rows = new Map<string, Row>();
        for (const event of log) { if (event.kind === 'app.message') rows.set(event.message.id, event.message); if (event.kind === 'app.message.deleted') rows.delete(event.id); }
        return [...rows.values()];
    }
    private put(id: string, wanted: Row[], replace: boolean) {
        const log = this.logs.get(id)!, now = this.view(id);
        const write = (message: Row) => log.push({ kind: 'app.message', message });
        if (!log.some(event => event.kind.startsWith('app.'))) now.forEach(write);
        wanted.forEach(write);
        if (replace) for (const row of now) if (!wanted.some(item => item.id === row.id)) log.push({ kind: 'app.message.deleted', id: row.id });
        return { written: wanted.length, total: this.view(id).length };
    }
    fetch = async (url: unknown, options: any): Promise<Response> => {
        const body = JSON.parse(options?.body ?? '{}');
        if (String(url).endsWith('/chat/completions')) {
            if (!body.stream) return Response.json({ choices: [{ message: { content: 'Title' } }] });
            this.order.push('chat');
            const log = this.logs.get(body.session_id);
            const at = body.messages.length - 1;
            if (log) this.ingest(body.session_id, body.messages);
            const answer = this.answers.shift() ?? (async say => { say(word('Yes.')); });
            return new Response(new ReadableStream({ async start(controller) {
                let said = '';
                options.signal.addEventListener('abort', () => { try { controller.error(new DOMException('Aborted', 'AbortError')); } catch { /* over */ } });
                const send = (text: string) => { try { controller.enqueue(new TextEncoder().encode(`data: ${text}\n\n`)); } catch { /* stopped */ } };
                await answer(event => { said += (event as any).choices[0].delta.content ?? ''; send(JSON.stringify(event)); });
                log?.push({ kind: 'message', pos: at + 1, role: 'assistant', text: said });
                send('[DONE]');
                try { controller.close(); } catch { /* stopped */ }
            } }), { headers: { 'content-type': 'text/event-stream' } });
        }
        if (!String(url).endsWith('/v1/cep')) return Response.json({});
        const { id, method, params: p } = body;
        this.order.push(method);
        await wait(this.slow[method] ?? 0);
        if (this.failing.has(method)) throw new TypeError('Failed to fetch');
        const reply = (result: object) => Response.json({ jsonrpc: '2.0', id, result });
        switch (method) {
            case 'sessions.create': { const name = `${this.prefix}${this.logs.size + 1}`; this.logs.set(name, []); return reply({ id: name, last_seq: 0 }); }
            case 'sessions.list': return reply({ sessions: this.listed.map(id => ({ id, last_seq: 1 })), total: this.listed.length });
            case 'sessions.header': case 'sessions.set_header': return reply({ id: p.session_id, last_seq: 1 });
            // The offset counts from the newest message, as in the Engine
            case 'sessions.messages': { const all = this.view(p.session_id), end = Math.max(0, all.length - (p.offset ?? 0)); return reply({ messages: all.slice(p.limit ? Math.max(0, end - p.limit) : 0, end), total: all.length }); }
            case 'sessions.put_messages': return reply(this.put(p.session_id, p.messages, p.replace));
            case 'sessions.delete': return this.logs.delete(p.session_id) ? reply({ session_id: p.session_id, ledger: true, saved_kv: false, folder_removed: true, events: { files: 1, bytes: 10 } })
                : Response.json({ jsonrpc: '2.0', id, error: { code: -32004, message: `No session '${p.session_id}'`, data: { type: 'session_not_found' } } });
            case 'approvals.reject': this.rejected.push(p.approval_id); return reply({ approval: { id: p.approval_id, principal: 'agent', method: 'plugin:math', target: '{}', status: 'rejected', created_at: '2026-12-24T10:00:00Z', expires_at: '2026-12-24T10:05:00Z' } });
            default: return Response.json({ jsonrpc: '2.0', id, error: { code: -32601, message: 'no such method' } });
        }
    };
}

async function setup(t: TestContext, isIncognito = false) {
    const engine = new Engine();
    for (const name of ['log', 'warn', 'error'] as const) t.mock.method(console, name, () => {});
    t.mock.method(globalThis, 'fetch', engine.fetch);
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    useChatStore.setState({ sessions: {}, activeSessionId: null, streamingSessionId: null, streamingMessageId: null, saveErrors: {}, historyError: null } as any);
    useEngineStore.setState({ permissions: null, status: 'idle' } as any);
    await useChatStore.getState().hydrateFromStorage();
    const telemetry = { startStreaming() {}, endStreaming: () => null, recordToken() {}, recordToolExecution() {}, setBreakdown() {}, syncSessionTokens() {} } as any;
    const view = (runtime as any).mount(() => useChatSend({ inputValue: '', setInputValue() {}, replyingTo: null, setReplyingTo() {}, isIncognito, messages: [], telemetry }));
    const over = startApprovalExpiry();
    t.after(async () => { await cluaizEngine.stop(); over(); view.unmount(); });
    engine.order.length = 0;
    return { engine, send: (text = 'Question', options?: object): Promise<void> => view.out.handleSendMessage(text, options) };
}
const memory = (id: string) => useChatStore.getState().sessions[id].messages;
const texts = (rows: Pick<ChatMessage, 'sender' | 'text'>[]) => rows.map(row => `${row.sender}: ${row.text}`);
const ids = (rows: { id: string }[]) => rows.map(row => row.id);

test('the first question of a new chat is stored once, and its request does not wait for the save', async t => {
    const { engine, send } = await setup(t);
    engine.slow['sessions.set_header'] = 60;
    await send();
    await wait(400);
    assert.ok(engine.order.indexOf('chat') < engine.order.indexOf('sessions.put_messages'), String(engine.order));
    assert.deepEqual(texts(engine.view(engine.first)), ['user: Question', 'assistant: Yes.']);
    assert.deepEqual(ids(engine.view(engine.first)), ids(memory(engine.first)));
    await send('Second');
    await wait(400);
    assert.deepEqual(texts(engine.view(engine.first)), ['user: Question', 'assistant: Yes.', 'user: Second', 'assistant: Yes.']);
});

test('it is stored once when its first save fails, whatever is saved next', async t => {
    const { engine, send } = await setup(t);
    engine.failing.add('sessions.put_messages');
    engine.answers.push(async say => { say(word('Yes.')); await wait(150); engine.failing.clear(); });
    await send();
    await wait(200);
    assert.deepEqual(ids(engine.view(engine.first)), ids(memory(engine.first)));
    assert.deepEqual(texts(engine.view(engine.first)), ['user: Question', 'assistant: Yes.']);
    assert.equal(await useChatStore.getState().retrySaveMessages(engine.first), true);
    assert.deepEqual(ids(engine.view(engine.first)), ids(memory(engine.first)));
});

test('it is stored once when every save fails until Retry save', async t => {
    const { engine, send } = await setup(t);
    engine.failing.add('sessions.put_messages');
    await send();
    await wait(100);
    assert.deepEqual(ids(engine.view(engine.first)), ['engine-message:0', 'engine-message:1']);
    engine.failing.clear();
    assert.equal(await useChatStore.getState().retrySaveMessages(engine.first), true);
    assert.deepEqual(ids(engine.view(engine.first)), ids(memory(engine.first)));
});

test('a message that another window has saved in the chat stays', async t => {
    const { engine, send } = await setup(t);
    engine.answers.push(async say => { engine.logs.get(engine.first)!.push({ kind: 'app.message', message: { id: 'other', sender: 'user', text: 'Other window' } }); say(word('Yes.')); });
    engine.slow['sessions.set_header'] = 60;
    await send();
    await wait(300);
    assert.deepEqual(ids(engine.view(engine.first)), ['other', ...ids(memory(engine.first))]);
});

test('a page that closes before the first save stores the question once', async t => {
    const { engine, send } = await setup(t);
    engine.slow['sessions.set_header'] = 2000;
    engine.answers.push(async say => { say(word('Half')); await wait(500); });
    void send();
    await wait(250);
    window.dispatchEvent(new Event('pagehide'));
    await wait(50);
    assert.deepEqual(texts(engine.view(engine.first)), ['user: Question', 'assistant: Half']);
});

test('the first typed question of a chat that only the Engine wrote in is stored once, behind the words of the call', async t => {
    const { engine, send } = await setup(t);
    const id = await useChatStore.getState().createNewSession();
    engine.logs.get(id)!.push({ kind: 'message', pos: 0, role: 'user', text: 'Spoken' }, { kind: 'message', pos: 1, role: 'assistant', text: 'Heard' });
    await wait(50);
    useChatStore.setState(state => ({ sessions: { ...state.sessions, [id]: { ...state.sessions[id], messages: engine.view(id) as any } } }));
    engine.slow['sessions.put_messages'] = 150;
    await send();
    await wait(400);
    assert.deepEqual(texts(engine.view(id)), ['user: Spoken', 'assistant: Heard', 'user: Question', 'assistant: Yes.']);
    assert.deepEqual(ids(engine.view(id)).slice(0, 2), ['engine-message:0', 'engine-message:1']);
});

test('a save that does not come back does not hold such a question', async t => {
    const { engine, send } = await setup(t);
    const id = await useChatStore.getState().createNewSession();
    engine.logs.get(id)!.push({ kind: 'message', pos: 0, role: 'user', text: 'Spoken' }, { kind: 'message', pos: 1, role: 'assistant', text: 'Heard' });
    await wait(50);
    useChatStore.setState(state => ({ sessions: { ...state.sessions, [id]: { ...state.sessions[id], messages: engine.view(id) as any } } }));
    engine.slow['sessions.put_messages'] = 3000;
    const began = performance.now();
    void send();
    while (!engine.order.includes('chat') && performance.now() - began < 2500) await wait(20);
    assert.ok(performance.now() - began < 1500, `${performance.now() - began} ms`);
});

/** The answer is over and every save has gone through. */
const saved = async () => { do { await wait(300); await chatStorageManager.settled(); } while (useChatStore.getState().streamingSessionId); await chatStorageManager.settled(); };

/** A chat that only the Engine wrote in: `rows` of its log, shown and complete. `opened`: read again after a reload, so this window did not make it. */
async function callChat(engine: Engine, opened = false, rows = ['Spoken', 'Heard']) {
    const id = await useChatStore.getState().createNewSession();
    engine.logs.get(id)!.push(...rows.map((text, pos) => ({ kind: 'message', pos, role: pos % 2 ? 'assistant' : 'user', text })));
    await wait(50);
    if (opened) await chatStorageManager.saveMessages('none', []).catch(() => {});
    if (opened) (chatStorageManager as any).first.clear();
    useChatStore.setState(state => ({ sessions: { ...state.sessions, [id]: { ...state.sessions[id], messages: engine.view(id) as any, hasOlderMessages: false } } }));
    return id;
}

for (const opened of [false, true]) for (const slow of [0, 300, 1600]) test(`the first typed question after a call is stored once, its save takes ${slow} ms${opened ? ', in a chat that was opened again' : ''}`, async t => {
    const { engine, send } = await setup(t);
    const id = await callChat(engine, opened);
    engine.order.length = 0;
    engine.slow['sessions.put_messages'] = slow;
    const began = performance.now();
    void send();
    while (!engine.order.includes('chat') && performance.now() - began < 2500) await wait(5);
    assert.ok(performance.now() - began < 250, `the request waited ${performance.now() - began} ms`);
    await saved();
    assert.deepEqual(texts(engine.view(id)), ['user: Spoken', 'assistant: Heard', 'user: Question', 'assistant: Yes.']);
    assert.deepEqual(ids(engine.view(id)), ids(memory(id)));
    await send('Second');
    await saved();
    assert.deepEqual(texts(engine.view(id)).slice(4), ['user: Second', 'assistant: Yes.']);
});

test('after a call it is stored once when its first saves fail, and when the page closes before the save', async t => {
    const { engine, send } = await setup(t);
    engine.prefix = 'failing';
    const id = await callChat(engine);
    engine.failing.add('sessions.put_messages');
    await send();
    await wait(100);
    engine.failing.clear();
    assert.equal(await useChatStore.getState().retrySaveMessages(id), true);
    assert.deepEqual(ids(engine.view(id)), ids(memory(id)));
    const next = await callChat(engine);
    engine.slow['sessions.messages'] = 2000;
    engine.answers.push(async say => { say(word('Half')); await wait(500); });
    void send();
    await wait(250);
    window.dispatchEvent(new Event('pagehide'));
    await wait(50);
    assert.deepEqual(texts(engine.view(next)), ['user: Spoken', 'assistant: Heard', 'user: Question', 'assistant: Half']);
});

test('after a call, a request that moves or replaces rows of the log changes nothing in the chat', async t => {
    const { engine, send } = await setup(t);
    engine.slow['sessions.put_messages'] = 200;
    // The instructions of the user are the first message of the request: each logged row moves by one
    const moved = await callChat(engine);
    await send('Question', { system_prompt: 'Be short.' });
    await saved();
    assert.deepEqual(texts(engine.view(moved)), ['user: Spoken', 'assistant: Heard', 'user: Question', 'assistant: Yes.']);
    // Spoken words without an answer are not sent, so the question takes their place in the log
    const unanswered = await callChat(engine, false, ['Spoken', 'Heard', 'Nobody answered']);
    await send();
    await saved();
    assert.deepEqual(texts(engine.view(unanswered)), ['user: Spoken', 'assistant: Heard', 'user: Nobody answered', 'user: Question', 'assistant: Yes.']);
});

test('the same words were said before in the call: both stay', async t => {
    const { engine, send } = await setup(t);
    engine.slow['sessions.put_messages'] = 200;
    const id = await callChat(engine, false, ['Question', 'Heard']);
    await send();
    await saved();
    assert.deepEqual(texts(engine.view(id)), ['user: Question', 'assistant: Heard', 'user: Question', 'assistant: Yes.']);
});

test('words of a call on another device stay in the chat when the first save has read them before the request goes out', async t => {
    const { engine, send } = await setup(t);
    const id = await callChat(engine);
    engine.logs.get(id)!.push({ kind: 'message', pos: 2, role: 'user', text: 'Elsewhere' }, { kind: 'message', pos: 3, role: 'assistant', text: 'Also heard' });
    // The first save is there before the request: the sound of the chat is still looked up
    const history = useChatStore.getState().historyMessages;
    useChatStore.setState({ historyMessages: async chat => { await wait(150); return history(chat); } });
    t.after(() => useChatStore.setState({ historyMessages: history }));
    await send();
    await saved();
    const said = texts(engine.view(id));
    for (const text of ['user: Elsewhere', 'assistant: Also heard', 'user: Question', 'assistant: Yes.']) assert.equal(said.filter(row => row === text).length, 1, text);
});

const many = (count: number) => Array.from({ length: count }, (_, at) => `Row ${at}`);
/** What this window holds of a chat: its newest rows, or no page at all. */
const holds = (id: string, rows: Row[], hasOlderMessages: boolean | undefined, messageCount: number) =>
    useChatStore.setState(state => ({ sessions: { ...state.sessions, [id]: { ...state.sessions[id], messages: rows as any, messageCount, hasOlderMessages } } }));
/** Every word of the call is in the chat once, in its order, and then what was typed. */
const whole = (engine: Engine, id: string, said: string[], typed = ['user: Question', 'assistant: Yes.']) =>
    assert.deepEqual(texts(engine.view(id)), [...said.map((text, at) => `${at % 2 ? 'assistant' : 'user'}: ${text}`), ...typed]);

for (const opened of [false, true]) for (const fails of [false, true]) for (const [part, count, loaded] of [['no page', 4, 0], ['the newest 50 of 60 rows', 60, 50]] as const)
    test(`a typed question after a call of which the window holds ${part} deletes no row${opened ? ', opened again' : ''}${fails ? ', its first save fails until Retry' : ''}`, async t => {
        const { engine, send } = await setup(t);
        engine.prefix = `part-${opened}-${fails}-${count}-`;
        const id = await callChat(engine, opened, many(count));
        holds(id, loaded ? engine.view(id).slice(-loaded) : [], loaded ? true : undefined, count);
        if (fails) engine.failing.add('sessions.put_messages');
        await send();
        await wait(200);
        if (fails) {
            engine.failing.clear();
            assert.equal(await useChatStore.getState().retrySaveMessages(id), true);
        }
        await saved();
        whole(engine, id, many(count));
        await send('Second');
        await saved();
        whole(engine, id, many(count), ['user: Question', 'assistant: Yes.', 'user: Second', 'assistant: Yes.']);
    });

test('of a long call chat nothing is lost or doubled when the request moves its rows, and a second question comes before Retry', async t => {
    const { engine, send } = await setup(t);
    engine.prefix = 'long';
    const id = await callChat(engine, false, many(60));
    holds(id, engine.view(id).slice(-50), true, 60);
    engine.failing.add('sessions.put_messages');
    await send('Question', { system_prompt: 'Be short.' });
    await wait(100);
    await send('Second', { system_prompt: 'Be short.' });
    await wait(100);
    engine.failing.clear();
    assert.equal(await useChatStore.getState().retrySaveMessages(id), true);
    await saved();
    whole(engine, id, many(60), ['user: Question', 'assistant: Yes.', 'user: Second', 'assistant: Yes.']);
});

test('the chat list is read again after the first save failed: the question that comes next deletes no row', async t => {
    const { engine, send } = await setup(t);
    engine.prefix = 'again';
    const id = await callChat(engine, false, many(4));
    engine.failing.add('sessions.put_messages');
    await send();
    await wait(100);
    holds(id, [], undefined, 4);
    await useChatStore.getState().loadMessages(id);
    assert.deepEqual(texts(memory(id)), [...texts(engine.view(id).slice(0, 4)), 'user: Question', 'assistant: Yes.']);
    engine.failing.clear();
    await send('Second');
    await saved();
    whole(engine, id, many(4), ['user: Question', 'assistant: Yes.', 'user: Second', 'assistant: Yes.']);
});

for (const next of ['Retry', 'a second question']) test(`a new chat is read again with the list and opened after its first save failed, then ${next}: each message is stored once`, async t => {
    const { engine, send } = await setup(t);
    engine.prefix = `listed-${next}-`;
    engine.failing.add('sessions.put_messages');
    await send();
    await wait(100);
    const id = useChatStore.getState().activeSessionId!, shown = ids(memory(id));
    engine.listed = [id];
    await useChatStore.getState().hydrateFromStorage();
    await useChatStore.getState().switchSession(id);
    assert.deepEqual(ids(memory(id)), shown, 'the messages of this window, not the copies in the log');
    engine.failing.clear();
    if (next === 'Retry') assert.equal(await useChatStore.getState().retrySaveMessages(id), true);
    else await send('Second');
    await saved();
    whole(engine, id, [], ['user: Question', 'assistant: Yes.', ...next === 'Retry' ? [] : ['user: Second', 'assistant: Yes.']]);
    assert.deepEqual(ids(engine.view(id)), ids(memory(id)));
});

test('older messages are loaded after the first save failed: Retry stores each message once', async t => {
    const { engine, send } = await setup(t);
    engine.prefix = 'older';
    const id = await callChat(engine, false, many(60));
    holds(id, engine.view(id).slice(-50), true, 60);
    engine.failing.add('sessions.put_messages');
    await send('Question', { system_prompt: 'Be short.' });
    await wait(100);
    await useChatStore.getState().loadOlderMessages(id);
    const shown = [...many(60).map((text, at) => `${at % 2 ? 'assistant' : 'user'}: ${text}`), 'user: Question', 'assistant: Yes.'];
    assert.deepEqual(texts(memory(id)), shown);
    engine.failing.clear();
    assert.equal(await useChatStore.getState().retrySaveMessages(id), true);
    await saved();
    assert.deepEqual(texts(engine.view(id)), shown);
});

for (const fails of [false, true]) test(`the words of a call without an answer are typed again: question and answer are stored once${fails ? ', also when the first save fails until Retry' : ''}`, async t => {
    const { engine, send } = await setup(t);
    engine.prefix = `again-typed-${fails}-`;
    const id = await callChat(engine, false, ['Hello']);
    if (fails) engine.failing.add('sessions.put_messages'); else engine.slow['sessions.messages'] = 200;
    await send('Hello');
    await wait(150);
    engine.failing.clear();
    if (fails) assert.equal(await useChatStore.getState().retrySaveMessages(id), true);
    await saved();
    assert.deepEqual(texts(engine.view(id)), ['user: Hello', 'user: Hello', 'assistant: Yes.']);
    assert.deepEqual(ids(engine.view(id)), ids(memory(id)));
});

test('a chat without messages is opened after a reload: its first question is stored once, also when its first save fails', async t => {
    const { engine, send } = await setup(t);
    engine.prefix = 'empty';
    const id = await callChat(engine, true, []);
    holds(id, [], undefined, 0);
    await useChatStore.getState().loadMessages(id);
    engine.failing.add('sessions.put_messages');
    await send();
    await wait(150);
    engine.failing.clear();
    assert.equal(await useChatStore.getState().retrySaveMessages(id), true);
    await saved();
    whole(engine, id, []);
});

test('the saved chat cannot be read: a message is saved all the same, at once or with Retry', async t => {
    const { engine, send } = await setup(t);
    engine.prefix = 'unread';
    const id = await callChat(engine, true, []);
    for (const [at, text] of many(4).entries()) engine.logs.get(id)!.push({ kind: 'app.message', message: { id: `old-${at}`, sender: at % 2 ? 'assistant' : 'user', text } });
    holds(id, [], undefined, 4);
    engine.failing.add('sessions.messages');
    await send();
    await wait(200);
    assert.ok(!engine.order.includes('chat'), 'without its history the question does not go out');
    assert.equal(await useChatStore.getState().retrySaveMessages(id), true);
    assert.deepEqual(ids(engine.view(id)), [...many(4).map((_, at) => `old-${at}`), ...ids(memory(id))]);
    assert.equal(useChatStore.getState().saveErrors[id], undefined);
});

test('the request goes out while a message is saved whose chat could not be read: the question is stored once', async t => {
    const { engine, send } = await setup(t);
    engine.prefix = 'unread-asked';
    const id = await callChat(engine);
    engine.failing.add('sessions.messages');
    engine.slow['sessions.put_messages'] = 200;
    const history = useChatStore.getState().historyMessages;
    useChatStore.setState({ historyMessages: async chat => { await wait(60); engine.failing.clear(); return history(chat); } });
    t.after(() => useChatStore.setState({ historyMessages: history }));
    await send();
    await saved();
    whole(engine, id, ['Spoken', 'Heard']);
});

test('a page that closes before the first save of a call chat that is loaded in part deletes no row', async t => {
    const { engine, send } = await setup(t);
    engine.prefix = 'closing';
    const id = await callChat(engine, false, many(60));
    holds(id, engine.view(id).slice(-50), true, 60);
    engine.failing.add('sessions.put_messages');
    engine.answers.push(async say => { say(word('Half')); await wait(500); });
    void send();
    await wait(250);
    engine.failing.clear();
    window.dispatchEvent(new Event('pagehide'));
    await wait(50);
    whole(engine, id, many(60), ['user: Question', 'assistant: Half']);
    // The same when the page closes before the request went out
    const next = await callChat(engine, false, many(60));
    holds(next, engine.view(next).slice(-50), true, 60);
    await chatStorageManager.appendLeaving(next, { id: 'typed', sender: 'user', text: 'Question', time: '' } as ChatMessage);
    whole(engine, next, many(60), ['user: Question']);
});

test('words of another device that were read before the request stay, also when the first save fails', async t => {
    const { engine, send } = await setup(t);
    engine.prefix = 'device';
    const id = await callChat(engine);
    engine.logs.get(id)!.push({ kind: 'message', pos: 2, role: 'user', text: 'Elsewhere' }, { kind: 'message', pos: 3, role: 'assistant', text: 'Also heard' });
    const history = useChatStore.getState().historyMessages;
    useChatStore.setState({ historyMessages: async chat => { await wait(150); return history(chat); } });
    t.after(() => useChatStore.setState({ historyMessages: history }));
    engine.failing.add('sessions.put_messages');
    await send();
    await wait(100);
    engine.failing.clear();
    assert.equal(await useChatStore.getState().retrySaveMessages(id), true);
    whole(engine, id, ['Spoken', 'Heard', 'Elsewhere', 'Also heard']);
});

test('a row that is deleted before the first save has gone through is the one that goes, and it does not come back', async t => {
    const { engine, send } = await setup(t);
    engine.prefix = 'deleted';
    const id = await callChat(engine, false, many(4));
    engine.failing.add('sessions.put_messages');
    await send('Question', { system_prompt: 'Be short.' });
    await wait(100);
    engine.failing.clear();
    useChatStore.getState().deleteMessages(id, [1]);
    await saved();
    assert.equal(await useChatStore.getState().retrySaveMessages(id), true);
    assert.deepEqual(texts(engine.view(id)), ['user: Row 0', 'user: Row 2', 'assistant: Row 3', 'user: Question', 'assistant: Yes.']);
    const fresh = await useChatStore.getState().createNewSession();
    engine.failing.add('sessions.put_messages');
    await send();
    await wait(100);
    engine.failing.clear();
    assert.equal(memory(fresh).length, 2);
    useChatStore.getState().deleteMessages(fresh, [0, 1]);
    await saved();
    assert.deepEqual(engine.view(fresh), []);
});

test('a private chat is deleted without the Engine, also when the Engine is away', async t => {
    const { engine, send } = await setup(t, true);
    await send();
    const id = useChatStore.getState().activeSessionId!;
    assert.equal(memory(id).length, 2);
    engine.failing.add('sessions.delete');
    assert.equal(await useChatStore.getState().deleteSession(id), true);
    assert.equal(useChatStore.getState().sessions[id], undefined);
    assert.ok(!engine.order.some(name => name.startsWith('sessions.')), String(engine.order));
});

test('a saved chat whose deletion fails stays, also when it was made private later', async t => {
    const { engine, send } = await setup(t);
    await send();
    await wait(100);
    engine.failing.add('sessions.delete');
    assert.equal(await useChatStore.getState().deleteSession(engine.first), false);
    useChatStore.getState().updateSession(engine.first, chat => ({ ...chat, isIncognito: true }));
    assert.equal(await useChatStore.getState().deleteSession(engine.first), false);
    engine.failing.clear();
    assert.equal(await useChatStore.getState().deleteSession(engine.first), true);
    assert.equal(engine.logs.has(engine.first), false);
});

/** Reads of this chat take 12 s of a clock that runs 20 times as fast: its waits of 5 s and more are shorter, so the limits of 10 and 30 s are 0.5 and 1.5 s. */
const slowReads = (t: TestContext, engine: Engine, id: string) => {
    const timer = globalThis.setTimeout, real = engine.fetch, seen = { over: 0 };
    t.mock.method(globalThis, 'setTimeout', ((run: () => void, ms = 0, ...more: []) => timer(run, ms >= 5000 ? ms / 20 : ms, ...more)) as typeof setTimeout);
    (globalThis as any).fetch = async (url: unknown, options: any) => {
        const { method, params } = JSON.parse(options?.body ?? '{}'), slow = method === 'sessions.messages' && params.session_id === id;
        if (slow) await new Promise(done => timer(done, 600));
        const answer = await real(url, options);
        if (slow) seen.over++;
        return answer;
    };
    return seen;
};
/** The chat as the sidebar has it: its page is not loaded. */
const closed = (id: string) => useChatStore.setState(state => ({ sessions: { ...state.sessions, [id]: { ...state.sessions[id], messages: [], messageCount: 2, hasOlderMessages: undefined } } }));

test('the chat takes 12 s to read: its question is saved and answered', async t => {
    const { engine, send } = await setup(t);
    engine.prefix = 'slow';
    const id = await callChat(engine);
    closed(id);
    slowReads(t, engine, id);
    await send();
    await saved();
    assert.equal(memory(id).at(-1)!.text, 'Yes.');
    whole(engine, id, ['Spoken', 'Heard']);
});

test('the older messages of a chat take 12 s to read: its next question is answered', async t => {
    const { engine, send } = await setup(t);
    engine.prefix = 'older-slow';
    const id = await callChat(engine, false, many(60));
    holds(id, engine.view(id).slice(-50), true, 60);
    slowReads(t, engine, id);
    await send();
    await saved();
    assert.equal(memory(id).at(-1)!.text, 'Yes.');
    whole(engine, id, many(60));
});

test('another chat opens while the first save of a chat reads for 12 s; a chat still waits for its own save', async t => {
    const { engine, send } = await setup(t);
    engine.prefix = 'both';
    const other = await callChat(engine), id = await callChat(engine, false, ['a', 'b']);
    await saved();
    closed(id);
    closed(other);
    const reads = slowReads(t, engine, id), going = send();
    await wait(50);
    await useChatStore.getState().switchSession(other);
    assert.deepEqual([reads.over, texts(memory(other))], [0, ['user: Spoken', 'assistant: Heard']]);
    // Behind the slow one in the queue, and still before the read of its own chat
    void chatStorageManager.saveMessages(other, [{ id: 'mine', sender: 'user', text: 'Mine', time: '' } as ChatMessage]);
    assert.equal((await chatStorageManager.loadSessionPage(other, 50)).messages.at(-1)!.text, 'Mine');
    assert.ok(reads.over > 0);
    await going;
    await saved();
    whole(engine, id, ['a', 'b']);
});

const call = { choices: [{ delta: { tool_calls: [{ id: 'a', type: 'function', function: { name: 'math', arguments: '{}' } }] } }] };
const asks = { choices: [{ delta: { permission_request: { request_id: 'ap_1', tool_name: 'math', category: 'plugin', parameters: {}, timeout_seconds: 300 } } }] };

test('stopped at an open question for a yes: the tool is over, and the Engine is told that nobody waits', async t => {
    const { engine, send } = await setup(t);
    engine.answers.push(async say => { say(call); say(asks); await wait(5000); });
    const done = send();
    await wait(200);
    await cluaizEngine.stop();
    await done;
    await wait(200);
    const answer = memory(engine.first)[1];
    assert.deepEqual([answer.toolCalls![0].status, answer.permissionRequest!.status, engine.rejected], ['failed', 'timeout', ['ap_1']]);
    assert.equal((engine.view(engine.first)[1] as any).toolCalls[0].status, 'failed', 'also in the saved chat');
});

test('an answer that is deleted at its open question withdraws it too; one that ends by itself rejects nothing', async t => {
    const { engine, send } = await setup(t);
    engine.answers.push(async say => { say(call); say(asks); await wait(5000); }, async say => { say(call); say(asks); await wait(50); });
    const done = send();
    await wait(200);
    useChatStore.getState().deleteMessages(engine.first, [0, 1]);
    await cluaizEngine.stop();
    await done;
    await wait(50);
    assert.deepEqual(engine.rejected, ['ap_1']);
    await send();
    await wait(100);
    assert.deepEqual([engine.rejected, memory(engine.first).at(-1)!.toolCalls![0].status], [['ap_1'], 'failed']);
});
