import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { client } from '../src/api/client/client';
import { chatApi } from '../src/api/engine/chat/chat.api';
import { useChatStore } from '../src/store/chat/useChatStore';
import { keepAnswers } from '../src/store/chat/answerEnd';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager';
import { createExtensionSession } from '../src/extensions/sdk';
import { extensionServices } from '../src/extensions/services';
import { EXTENSION_CAPABILITIES } from '../src/extensions/manifest';
import type { ChatMessage } from '../src/store/chat/types';
import { cluaizEngine } from '../src/core/engine';

const request = { model: 'selected-model', input: 'Hello', maxTokens: 32 };
const tick = () => new Promise<void>(resolve => setImmediate(resolve));
function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(yes => { resolve = yes; });
    return { promise, resolve };
}
function session(id = 'test.assistant', granted: readonly typeof EXTENSION_CAPABILITIES[number][] = EXTENSION_CAPABILITIES) {
    const values = new Map<string, string>();
    return createExtensionSession({ hub_type: 'extension', id, name: 'Test assistant', version: '1.0.0', host_api: 1,
        capabilities: EXTENSION_CAPABILITIES, contributes: { views: [{ id: 'main', title: 'Main', slot: 'workspace' }] } },
    granted, extensionServices, { getItem: key => values.get(key) ?? null,
        setItem: (key, value) => { values.set(key, value); }, removeItem: key => { values.delete(key); } });
}

/** Only CEP transport is replaced; the store and session storage driver are real. */
async function setup(t: TestContext) {
    const warn = console.warn.bind(console);
    t.mock.method(console, 'warn', (message: unknown, ...args: unknown[]) => {
        // Node intentionally exercises the driver's memory fallback, not a browser DB.
        if (typeof message === 'string' && message.startsWith('[IDB]')
            && args[0] instanceof Error && args[0].message === 'IndexedDB is not supported in this environment') return;
        warn(message, ...args);
    });
    const previous = useChatStore.getState();
    const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
    const headers = new Map<string, { id: string; title?: string; app?: Record<string, unknown> }>();
    const messages = new Map<string, ChatMessage[]>();
    const urls: string[] = [];
    const location = new URL('http://app.test/?c=main-chat');
    const history = { pushState: (_state: unknown, _unused: string, url: string) => { urls.push(url); },
        replaceState: (_state: unknown, _unused: string, url: string) => { urls.push(url); } };
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { location, history } });
    t.mock.method(client, 'post', async (endpoint: string, body: unknown) => {
        const call = body as { id: number; method: string; params: {
            session_id: string; messages?: ChatMessage[]; replace?: boolean; title?: string; app?: Record<string, unknown>;
        } };
        assert.equal(endpoint, '/v1/cep');
        const input = call.params;
        const id = input.session_id;
        const result = (value: unknown) => ({ jsonrpc: '2.0', id: call.id, result: value }) as never;
        if (call.method === 'sessions.create') {
            const header = { id: crypto.randomUUID(), title: input.title, last_seq: 0 };
            headers.set(header.id, header);
            return result(header);
        }
        if (call.method === 'sessions.list') return result({ sessions: [...headers.values()], total: headers.size });
        if (call.method === 'sessions.header') {
            const value = headers.get(id);
            return value ? result(value) : { jsonrpc: '2.0', id: call.id,
                error: { code: -32004, message: 'Not found', data: { type: 'session_not_found' } } } as never;
        }
        if (call.method === 'sessions.set_header') {
            const value = { ...headers.get(id), id };
            if (input.title !== undefined) value.title = input.title;
            if (input.app !== undefined) value.app = input.app;
            headers.set(id, value);
            return result(value);
        }
        if (call.method === 'sessions.messages') {
            // As the Engine pages: `offset` counts from the newest message, `limit` from that end
            const rows = messages.get(id) ?? [];
            const { limit, offset } = input as { limit?: number; offset?: number };
            const end = Math.max(0, rows.length - (offset ?? 0));
            return result({ messages: rows.slice(limit === undefined ? 0 : Math.max(0, end - limit), end), total: rows.length });
        }
        if (call.method === 'sessions.put_messages') {
            const next = new Map((input.replace ? [] : messages.get(id) ?? []).map(row => [row.id, row]));
            for (const row of input.messages ?? []) next.set(row.id, row);
            messages.set(id, [...next.values()]);
            return result({ written: input.messages?.length, total: next.size });
        }
        if (call.method === 'sessions.delete') {
            headers.delete(id);
            messages.delete(id);
            return result({ session_id: id, events: { files: 1, bytes: 100 }, ledger: true, saved_kv: false, folder_removed: true });
        }
        assert.fail(`Unexpected network operation: ${endpoint}`);
    });
    useChatStore.setState({ sessions: {}, activeSessionId: null, streamingSessionId: null, isHydrated: true });
    await chatStorageManager.loadSessionsIndex();
    const main = await useChatStore.getState().createNewSession('Main chat');
    urls.length = 0;
    t.after(async () => {
        await tick(); await tick();
        useChatStore.setState(previous);
        if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
        else Reflect.deleteProperty(globalThis, 'window');
    });
    return { headers, urls, main, messages: (id: string) => messages.get(id) ?? [],
        seed: (id: string, rows: ChatMessage[]) => { messages.set(id, rows); } };
}

test('extension creates a normal saved chat without changing main selection or URL', async t => {
    const storage = await setup(t);
    const current = session();
    try {
        const handle = await current.sdk.chat.create({ title: 'Assistant chat' }).result;
        await tick();
        const store = useChatStore.getState();
        assert.equal(store.activeSessionId, storage.main);
        assert.deepEqual(storage.urls, []);
        assert.equal(store.sessions[handle.id].extensionId, current.sdk.identity.id);
        assert.equal(Object.isFrozen(handle), true);
        const meta = storage.headers.get(handle.id)?.app;
        assert.equal(meta?.extensionId, current.sdk.identity.id);
        assert.equal(storage.headers.size, 2, 'ordinary and extension chats use one catalog');
    } finally { current.dispose(); }
});

test('ordinary new-chat defaults still select the new chat and update its route', async t => {
    const storage = await setup(t);
    const id = await useChatStore.getState().createNewSession('Another chat');
    await tick();
    assert.equal(useChatStore.getState().activeSessionId, id);
    assert.equal(storage.urls.length, 1);
    assert.equal(useChatStore.getState().sessions[id].extensionId, undefined);
});

test('owned send reuses chat adapter and persists both messages through the Engine session API', async t => {
    const storage = await setup(t);
    const adapter = t.mock.method(chatApi, 'streamCompletion', async (_payload, options) => {
        await tick();
        options?.onReasoning?.('Consider'); options?.onToken?.('Answer');
    });
    const current = session();
    try {
        const handle = await current.sdk.chat.create().result;
        const events: unknown[] = [];
        await current.sdk.chat.send(handle, request, event => events.push(event)).result;
        await tick();
        const payload = adapter.mock.calls[0].arguments[0];
        assert.equal(payload.session_id, handle.id);
        assert.deepEqual(payload.messages, [{ role: 'user', content: 'Hello' }]);
        assert.equal(payload.tool_choice, 'none');
        assert.equal(payload.temporary_chat, 'strict');
        assert.deepEqual(events, [{ type: 'reasoning', text: 'Consider' }, { type: 'text', text: 'Answer' }]);
        assert.deepEqual(storage.messages(handle.id).map(message => [message.sender, message.text]), [['user', 'Hello'], ['assistant', 'Answer']]);
        assert.equal(storage.messages(handle.id)[1].thinking, 'Consider');
        assert.equal(useChatStore.getState().activeSessionId, storage.main);
        assert.equal(useChatStore.getState().sessions[storage.main].messages.length, 0);
        assert.equal(useChatStore.getState().streamingSessionId, null);
    } finally { current.dispose(); }
});

test('history rehydrates with its owner and the same package can reopen it without selecting it', async t => {
    const storage = await setup(t);
    t.mock.method(chatApi, 'streamCompletion', async (_payload, options) => { await tick(); options?.onToken?.('Saved answer'); });
    const first = session();
    const second = session();
    try {
        const old = await first.sdk.chat.create().result;
        await first.sdk.chat.send(old, request, () => {}).result;
        await tick();
        useChatStore.setState({ sessions: {}, activeSessionId: null, isHydrated: false });
        await useChatStore.getState().hydrateFromStorage();
        assert.equal(useChatStore.getState().sessions[old.id].extensionId, first.sdk.identity.id);
        assert.equal(useChatStore.getState().sessions[old.id].messages.length, 0, 'history remains lazy');
        await assert.rejects(second.sdk.chat.read(old).result, /handle/);
        const reopened = await second.sdk.chat.open(old.id).result;
        const snapshot = await second.sdk.chat.read(reopened).result;
        assert.equal(snapshot.messages[1].text, 'Saved answer');
        assert.equal(useChatStore.getState().activeSessionId, null);
        assert.equal(storage.headers.get(old.id)?.app?.extensionId, first.sdk.identity.id);
        snapshot.messages[1].text = 'Caller mutation';
        assert.equal(useChatStore.getState().sessions[old.id].messages[1].text, 'Saved answer');
    } finally { first.dispose(); second.dispose(); }
});

test('a reopened extension chat with more than one page sends its whole history', async t => {
    const storage = await setup(t);
    const payloads: { messages: { content: unknown }[] }[] = [];
    t.mock.method(chatApi, 'streamCompletion', async (payload: never, options?: { onToken?: (text: string) => void }) => {
        payloads.push(payload); await tick(); options?.onToken?.('Answer');
    });
    const owner = session();
    try {
        const chat = await owner.sdk.chat.create().result;
        storage.seed(chat.id, Array.from({ length: 60 }, (_, i) => ({ id: `x${i}`, sender: i % 2 ? 'assistant' : 'user',
            text: `message ${i}`, time: '', date: i })) as ChatMessage[]);
        useChatStore.setState({ sessions: {}, activeSessionId: null, isHydrated: false });
        await useChatStore.getState().hydrateFromStorage();
        const reopened = await owner.sdk.chat.open(chat.id).result;
        await owner.sdk.chat.send(reopened, { ...request, input: 'message 60' }, () => {}).result;
        await tick();
        assert.equal(useChatStore.getState().sessions[chat.id].messages[0].id, 'x10', 'the chat keeps its page of 50');
        // The Engine logged positions 0..59: the request starts at message 0
        assert.deepEqual(payloads[0].messages.map(message => message.content),
            [...Array.from({ length: 60 }, (_, i) => `message ${i}`), 'message 60']);
    } finally { owner.dispose(); }
});

test('another package, a copied handle and an ordinary chat cannot be claimed', async t => {
    const storage = await setup(t);
    const first = session(), second = session('other.assistant');
    const adapter = t.mock.method(chatApi, 'streamCompletion', async () => assert.fail('no unauthorized inference'));
    try {
        const handle = await first.sdk.chat.create().result;
        await assert.rejects(second.sdk.chat.open(handle.id).result, /unavailable/);
        await assert.rejects(second.sdk.chat.read(handle).result, /handle/);
        await assert.rejects(first.sdk.chat.read({ id: handle.id }).result, /handle/);
        await assert.rejects(first.sdk.chat.send({ id: handle.id }, request, () => {}).result, /handle/);
        await assert.rejects(first.sdk.chat.open(storage.main).result, /unavailable/);
        assert.equal(adapter.mock.callCount(), 0);
    } finally { first.dispose(); second.dispose(); }
});

test('session and send grants are independent and denial creates no session or network request', async t => {
    await setup(t);
    const denied = session('test.denied', []);
    const readOnly = session('test.readonly', ['chat.sessions']);
    try {
        const before = Object.keys(useChatStore.getState().sessions).length;
        assert.throws(() => denied.sdk.chat.create(), /not granted/);
        assert.throws(() => denied.sdk.chat.open('anything'), /not granted/);
        assert.throws(() => denied.sdk.chat.send({ id: 'anything' }, request, () => {}), /not granted/);
        assert.equal(Object.keys(useChatStore.getState().sessions).length, before);
        const handle = await readOnly.sdk.chat.create().result;
        assert.throws(() => readOnly.sdk.chat.send(handle, request, () => {}), /not granted/);
    } finally { denied.dispose(); readOnly.dispose(); }
});

test('private extension chat uses existing incognito behavior and is never written to index, metadata or JSONL', async t => {
    const storage = await setup(t);
    t.mock.method(chatApi, 'streamCompletion', async (_payload, options) => { options?.onToken?.('Private'); });
    const current = session();
    try {
        const handle = await current.sdk.chat.create({ incognito: true }).result;
        await current.sdk.chat.send(handle, request, () => {}).result;
        await tick();
        assert.equal(storage.headers.has(handle.id), false);
        assert.equal((await current.sdk.chat.read(handle).result).messages[1].text, 'Private');
    } finally { current.dispose(); }
});

test('busy main chat refuses extension sending before adding a turn', async t => {
    const storage = await setup(t);
    const current = session();
    try {
        const handle = await current.sdk.chat.create().result;
        useChatStore.getState().setStreamingSession(storage.main);
        await assert.rejects(current.sdk.chat.send(handle, request, () => {}).result, /Another chat/);
        assert.equal(useChatStore.getState().sessions[handle.id].messages.length, 0);
        assert.equal(useChatStore.getState().streamingSessionId, storage.main);
    } finally { current.dispose(); }
});

test('a turn deleted while its answer is written stays deleted, and the answer before it stays as it was', { timeout: 3000 }, async t => {
    await setup(t);
    const started = deferred<void>(), go = deferred<void>();
    let calls = 0;
    t.mock.method(chatApi, 'streamCompletion', async (_payload, options) => {
        options?.onToken?.(calls++ ? 'New ' : 'Old answer');
        if (calls < 2) return;
        started.resolve(); await go.promise; options?.onToken?.('late');
    });
    const current = session();
    try {
        const handle = await current.sdk.chat.create().result;
        await current.sdk.chat.send(handle, request, () => {}).result;
        const rows = () => useChatStore.getState().sessions[handle.id].messages;
        const before = structuredClone(rows());
        const job = current.sdk.chat.send(handle, request, () => {});
        await started.promise;
        assert.equal(rows().at(-1)?.text, 'New ');
        useChatStore.getState().deleteMessages(handle.id, [2, 3]);
        go.resolve();
        await assert.rejects(job.result);
        await chatStorageManager.settled();
        assert.deepEqual(rows(), before);
        assert.deepEqual((await chatStorageManager.loadSessionPage(handle.id, 50)).messages, JSON.parse(JSON.stringify(before)));
        assert.equal(useChatStore.getState().streamingSessionId, null);
    } finally { go.resolve(); current.dispose(); }
});

test('switching main chats does not send global stop for a private extension running in the background', { timeout: 3000 }, async t => {
    await setup(t);
    const started = deferred<void>(), finish = deferred<void>();
    const stop = t.mock.method(cluaizEngine, 'stop', async () => {});
    t.mock.method(chatApi, 'streamCompletion', async (_payload, options) => {
        started.resolve(); await finish.promise; options?.onToken?.('Private answer');
    });
    const current = session();
    try {
        const handle = await current.sdk.chat.create({ incognito: true }).result;
        const job = current.sdk.chat.send(handle, request, () => {});
        await started.promise;
        const other = await useChatStore.getState().createNewSession('Other main chat', { activate: false });
        await useChatStore.getState().switchSession(other, false);
        assert.equal(stop.mock.callCount(), 0);
        assert.equal(useChatStore.getState().streamingSessionId, handle.id);
        finish.resolve();
        await job.result;
        assert.equal(useChatStore.getState().activeSessionId, other);
    } finally { finish.resolve(); current.dispose(); }
});

test('the answer lease remains owned until existing assistant persistence finishes', { timeout: 3000 }, async t => {
    await setup(t);
    const persisted = deferred<void>(), release = deferred<void>();
    const original = chatStorageManager.appendMessage.bind(chatStorageManager);
    t.mock.method(chatStorageManager, 'appendMessage', async (id, message) => {
        await original(id, message);
        if (message.sender === 'assistant') { persisted.resolve(); await release.promise; }
    });
    t.mock.method(chatApi, 'streamCompletion', async (_payload, options) => { await tick(); options?.onToken?.('Answer'); });
    const current = session();
    try {
        const handle = await current.sdk.chat.create().result;
        const job = current.sdk.chat.send(handle, request, () => {});
        await persisted.promise;
        assert.equal(useChatStore.getState().streamingSessionId, handle.id);
        const other = await current.sdk.chat.create().result;
        await assert.rejects(current.sdk.chat.send(other, request, () => {}).result, /Another chat/);
        release.resolve();
        await job.result;
        assert.equal(useChatStore.getState().streamingSessionId, null);
    } finally { release.resolve(); current.dispose(); }
});

test('leaving the active ordinary private chat retains its existing stop behavior', async t => {
    await setup(t);
    const stop = t.mock.method(cluaizEngine, 'stop', async () => {});
    const store = useChatStore.getState();
    const privateId = await store.createNewSession('Private', { incognito: true });
    const other = await store.createNewSession('Other', { activate: false });
    store.setStreamingSession(privateId);
    await store.switchSession(other, false);
    assert.equal(stop.mock.callCount(), 1);
    assert.equal(useChatStore.getState().activeSessionId, other);
});

test('failed partial answer stays saved while the next request excludes that failed turn', async t => {
    const storage = await setup(t);
    let count = 0;
    const adapter = t.mock.method(chatApi, 'streamCompletion', async (_payload, options) => {
        await tick();
        options?.onToken?.(++count === 1 ? 'Partial' : 'Recovered');
        if (count === 1) throw new Error('Model failed');
    });
    const current = session();
    try {
        const handle = await current.sdk.chat.create().result;
        await assert.rejects(current.sdk.chat.send(handle, request, () => {}).result, /Model failed/);
        assert.ok(storage.messages(handle.id).every(message => message.finishReason === 'error'));
        await current.sdk.chat.send(handle, { ...request, input: 'Retry' }, () => {}).result;
        assert.deepEqual(adapter.mock.calls[1].arguments[0].messages, [{ role: 'user', content: 'Retry' }]);
        await new Promise(resolve => setTimeout(resolve, 180));
        assert.equal(storage.messages(handle.id).length, 4, 'no stale debounce overwrites the next turn');
        assert.equal(storage.messages(handle.id)[3].text, 'Recovered');
    } finally { current.dispose(); }
});

for (const action of ['cancel', 'dispose'] as const) {
    test(`${action} aborts only its owned request, suppresses late events and saves partial history`, { timeout: 3000 }, async t => {
        const storage = await setup(t);
        const started = deferred<void>(), stopped = deferred<void>();
        let late!: () => void;
        t.mock.method(chatApi, 'streamCompletion', async (_payload, options) => {
            await tick();
            options?.onToken?.('Partial');
            late = () => options?.onToken?.('Late');
            options?.signal?.addEventListener('abort', () => { late(); stopped.resolve(); }, { once: true });
            started.resolve();
            await stopped.promise;
        });
        const current = session();
        const events: unknown[] = [];
        try {
            const handle = await current.sdk.chat.create().result;
            const job = current.sdk.chat.send(handle, request, event => events.push(event));
            await started.promise;
            if (action === 'cancel') job.cancel(); else current.dispose();
            await assert.rejects(job.result, { name: 'AbortError' });
            await tick(); await tick();
            late();
            assert.equal(events.length, 1);
            assert.equal(useChatStore.getState().streamingSessionId, null);
            assert.equal(useChatStore.getState().activeSessionId, storage.main);
            assert.equal(storage.messages(handle.id)[1].text, 'Partial');
            assert.equal(storage.messages(handle.id)[1].finishReason, 'error');
        } finally { stopped.resolve(); current.dispose(); }
    });
}

test('history loading cannot resurrect a deleted session or overwrite newer in-memory messages', async t => {
    await setup(t);
    const pending = deferred<ChatMessage[]>();
    t.mock.method(chatStorageManager, 'loadSessionMessages', () => pending.promise);
    const store = useChatStore.getState();
    const first = await store.createNewSession('First', { activate: false });
    const second = await store.createNewSession('Second', { activate: false });
    const a = store.loadMessages(first), b = store.loadMessages(second);
    useChatStore.setState(state => {
        const { [first]: _deleted, ...sessions } = state.sessions;
        return { sessions: { ...sessions, [second]: { ...sessions[second], messages: [
            { id: 'newer', sender: 'user', text: 'New message', date: 1, time: '' },
        ] } } };
    });
    pending.resolve([{ id: 'older', sender: 'user', text: 'Disk message', date: 0, time: '' }]);
    await Promise.all([a, b]);
    assert.equal(useChatStore.getState().sessions[first], undefined);
    assert.equal(useChatStore.getState().sessions[second].messages[0].id, 'newer');
});

test('not-yet-loaded history and invalid session options fail without creating a chat', async t => {
    await setup(t);
    const current = session();
    try {
        useChatStore.setState({ isHydrated: false });
        await assert.rejects(current.sdk.chat.create().result, /still loading/);
        useChatStore.setState({ isHydrated: true });
        const before = Object.keys(useChatStore.getState().sessions).length;
        await assert.rejects(current.sdk.chat.create({ title: ' ' }).result, /Invalid/);
        await assert.rejects(current.sdk.chat.create({ incognito: 'yes' as never }).result, /Invalid/);
        assert.equal(Object.keys(useChatStore.getState().sessions).length, before);
    } finally { current.dispose(); }
});

test('a saved chat with unavailable history refuses sending instead of replacing it with an empty conversation', async t => {
    await setup(t);
    const current = session();
    const adapter = t.mock.method(chatApi, 'streamCompletion', async () => assert.fail('missing history must not reach inference'));
    try {
        const handle = await current.sdk.chat.create().result;
        useChatStore.setState(state => ({ sessions: { ...state.sessions,
            [handle.id]: { ...state.sessions[handle.id], messageCount: 2, messages: [] } } }));
        await assert.rejects(current.sdk.chat.send(handle, request, () => {}).result, /could not be loaded/);
        assert.equal(adapter.mock.callCount(), 0);
        assert.equal(useChatStore.getState().sessions[handle.id].messageCount, 2);
        assert.equal(useChatStore.getState().streamingSessionId, null);
    } finally { current.dispose(); }
});

test('an answer of an extension chat is told once to who saves what it holds, a failed one too; a saver that fails does not touch it', async t => {
    await setup(t);
    let fails = false;
    t.mock.method(chatApi, 'streamCompletion', async (_payload, options) => { await tick(); options?.onToken?.('Answer'); if (fails) throw new Error('broken'); });
    const told: unknown[][] = [], end = keepAnswers({ asked: () => null, ended: async (chat, id) => {
        const message = useChatStore.getState().sessions[chat].messages.find(row => row.id === id);
        told.push([chat, message?.sender, message?.finishReason]);
        throw new Error('not saved');
    } });
    const current = session();
    try {
        const handle = await current.sdk.chat.create().result;
        await current.sdk.chat.send(handle, request, () => {}).result;
        fails = true;
        await assert.rejects(current.sdk.chat.send(handle, request, () => {}).result, /broken/);
        await tick();
        assert.deepEqual(told, [[handle.id, 'assistant', 'stop'], [handle.id, 'assistant', 'error']]);
        assert.equal(useChatStore.getState().streamingSessionId, null);
    } finally { current.dispose(); end(); }
});
