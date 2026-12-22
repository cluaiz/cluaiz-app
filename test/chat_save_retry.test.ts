import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { useChatStore } from '../src/store/chat/useChatStore';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager';
import { chatRecordsApi } from '../src/api/engine/chat/chatHistory.api';

// Only the Engine driver is replaced; the store, the storage manager and its write queue are real.
const tick = (ms = 25) => new Promise(resolve => setTimeout(resolve, ms));
const ids = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => `d${from + i}`);
const store = () => useChatStore.getState();

function engine(t: TestContext, id: string, count = 120) {
    const state = {
        saved: Array.from({ length: count }, (_, i) => ({ id: `d${i}`, sender: i % 2 ? 'assistant' : 'user', text: `m${i}`, time: '', date: i })) as any[],
        failDelete: false, failAppend: false, failRead: false, readGate: null as Promise<void> | null,
    };
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata'] as const) t.mock.method(chatStorageManager, name, async () => {});
    const driver = chatStorageManager.getDriver() as any;
    // A read answers with the chat as it was when the read started (a slow read races later writes)
    const page = async (_id: string, limit?: number, offset = 0) => {
        const snapshot = state.saved;
        if (state.readGate) await state.readGate;
        if (state.failRead) throw new Error('read failed');
        const end = snapshot.length - offset;
        return { messages: snapshot.slice(limit === undefined ? 0 : Math.max(0, end - limit), end), total: snapshot.length };
    };
    t.mock.method(driver, 'loadSessionPage', page);
    t.mock.method(driver, 'loadSessionMessages', async (s: string, limit?: number, offset?: number) => (await page(s, limit, offset)).messages);
    t.mock.method(driver, 'deleteMessages', async (_id: string, gone: string[]) => {
        if (state.failDelete) throw new Error('Engine unreachable');
        state.saved = state.saved.filter(item => !gone.includes(item.id));
    });
    t.mock.method(driver, 'appendMessage', async (_id: string, message: any) => {
        if (state.failAppend) throw new Error('append failed');
        const at = state.saved.findIndex(item => item.id === message.id);
        state.saved = at < 0 ? [...state.saved, message] : state.saved.map(item => item.id === message.id ? message : item);
    });
    // A replacing write from memory; the retry must not need it
    t.mock.method(driver, 'saveAllMessages', async (_id: string, list: any[]) => { state.saved = [...list]; });
    useChatStore.setState({ activeSessionId: id, saveErrors: {}, sessions: { [id]: {
        id, title: 'Chat', createdAt: 1, updatedAt: 1, unread: 0, pinned: false, archived: false,
        muted: false, tags: [], messages: [], messageCount: count,
    } } } as any);
    return { state, saved: () => state.saved.map(item => item.text === 'NEW' ? 'NEW' : item.id) };
}
const NEW = { sender: 'user', text: 'NEW', time: '', date: 999 } as const;

test('A: a failed delete stays out of older pages and a retry deletes it', async t => {
    const { state, saved } = engine(t, 'A');
    await store().loadMessages('A');
    state.failDelete = true;
    store().deleteMessages('A', [0]);
    await tick();
    await store().loadOlderMessages('A');
    assert.ok(!store().sessions.A.messages.some(m => m.id === 'd70'), 'the deleted message does not come back on scroll');
    assert.equal(await store().retrySaveMessages('A'), false);
    assert.deepEqual(saved(), ids(0, 120));
    state.failDelete = false;
    assert.equal(await store().retrySaveMessages('A'), true);
    assert.deepEqual(saved(), [...ids(0, 70), ...ids(71, 120)]);
    assert.equal(store().saveErrors.A, undefined);
});

test('B: a retry clicked while a delete is still running waits for it and never saves the message back', async t => {
    const { state, saved } = engine(t, 'B');
    await store().loadMessages('B');
    state.failDelete = true;
    store().deleteMessages('B', [0]);
    assert.equal(await store().retrySaveMessages('B'), false);
    assert.deepEqual(saved(), ids(0, 120));
    assert.match(store().saveErrors.B ?? '', /Engine unreachable/);
    state.failDelete = false;
    assert.equal(await store().retrySaveMessages('B'), true);
    assert.deepEqual(saved(), [...ids(0, 70), ...ids(71, 120)]);
});

test('B2: while a delete fails, the request history leaves the deleted messages out', async t => {
    const { state } = engine(t, 'B2');
    await store().loadMessages('B2');
    state.failDelete = true;
    store().deleteMessages('B2', Array.from({ length: 50 }, (_, i) => i));
    store().addMessage('B2', NEW);
    const history = await store().historyMessages('B2');
    assert.deepEqual(history.map(m => m.text === 'NEW' ? 'NEW' : m.id), [...ids(0, 70), 'NEW']);
});

test('C: a message saved while a retry runs is kept', async t => {
    const { state, saved } = engine(t, 'C');
    await store().loadMessages('C');
    store().deleteMessages('C', Array.from({ length: 50 }, (_, i) => i));
    await tick();
    let open!: () => void;
    state.readGate = new Promise(resolve => { open = resolve; });
    const retry = store().retrySaveMessages('C');
    await tick(5);
    store().addMessage('C', NEW);
    await tick(5);
    open();
    assert.equal(await retry, true);
    await tick();
    assert.deepEqual(saved(), [...ids(0, 70), 'NEW']);
});

test('D: a chat whose page never loaded keeps its saved messages when a failed save is retried', async t => {
    const { state, saved } = engine(t, 'D');
    state.failRead = true;
    await store().loadMessages('D').catch(() => {});
    state.failRead = false;
    state.failAppend = true;
    store().addMessage('D', NEW);
    await tick();
    state.failAppend = false;
    assert.equal(await store().retrySaveMessages('D'), true);
    assert.deepEqual(saved(), [...ids(0, 120), 'NEW']);
});

test('E: after every loaded message was deleted, a failed save of a new message is retried once and saved', async t => {
    const { state, saved } = engine(t, 'E');
    await store().loadMessages('E');
    store().deleteMessages('E', Array.from({ length: 50 }, (_, i) => i));
    await tick();
    state.failAppend = true;
    store().addMessage('E', NEW);
    await tick();
    state.failAppend = false;
    assert.equal(await store().retrySaveMessages('E'), true);
    assert.equal(await store().retrySaveMessages('E'), true);
    assert.deepEqual(saved(), [...ids(0, 70), 'NEW']);
    assert.equal(store().saveErrors.E, undefined);
});

test('F: a retry with no messages in memory after the chat was reloaded keeps the saved chat', async t => {
    const { state, saved } = engine(t, 'F');
    await store().loadMessages('F');
    state.failAppend = true;
    store().addMessage('F', NEW);
    await tick();
    state.failAppend = false;
    // The sidebar hydrates again: the chat is back with no loaded messages
    useChatStore.setState(current => ({ sessions: { ...current.sessions, F: { ...current.sessions.F, messages: [], hasOlderMessages: undefined } } }));
    assert.equal(await store().retrySaveMessages('F'), true);
    assert.deepEqual(saved(), [...ids(0, 120), 'NEW']);
});

test('G: a failed delete keeps the save banner after an unrelated save succeeds', async t => {
    const { state, saved } = engine(t, 'G');
    await store().loadMessages('G');
    state.failDelete = true;
    store().deleteMessages('G', [49]);
    await tick();
    assert.match(store().saveErrors.G ?? '', /Engine unreachable/);
    store().addMessage('G', NEW);
    await tick();
    assert.match(store().saveErrors.G ?? '', /Engine unreachable/, 'the banner and its Retry stay');
    assert.deepEqual(saved(), [...ids(0, 120), 'NEW']);
    state.failDelete = false;
    assert.equal(await store().retrySaveMessages('G'), true);
    assert.deepEqual(saved(), [...ids(0, 119), 'NEW']);
    assert.equal(store().saveErrors.G, undefined);
});

const shown = (list: { id: string; text?: string }[]) => list.map(m => m.text === 'NEW' ? 'NEW' : m.id);

test('H: the request history of a chat whose page never loaded reads the saved chat', async t => {
    const { state } = engine(t, 'H');
    state.failRead = true;
    await store().loadMessages('H').catch(() => {});
    state.failRead = false;
    store().addMessage('H', NEW);
    assert.deepEqual(shown(await store().historyMessages('H')), [...ids(0, 120), 'NEW']);
});

test('H2: the request history of a never-loaded chat fails when the saved chat cannot be read', async t => {
    const { state } = engine(t, 'H2');
    state.failRead = true;
    await store().loadMessages('H2').catch(() => {});
    store().addMessage('H2', NEW);
    await assert.rejects(store().historyMessages('H2'), /read failed/);
});

test('I: a new chat sends from memory without reading the Engine', async t => {
    const { state } = engine(t, 'I0', 0);
    t.mock.method(chatRecordsApi, 'create', async () => ({ id: 'I', title: '', created: '', updated: '' }) as any);
    const id = await store().createNewSession(undefined, { activate: false });
    state.failRead = true;
    store().addMessage(id, NEW);
    assert.deepEqual(shown(await store().historyMessages(id)), ['NEW']);
});

test('J: after every loaded message was deleted and a new message failed to save, the history still has the saved chat', async t => {
    const { state } = engine(t, 'J');
    await store().loadMessages('J');
    store().deleteMessages('J', Array.from({ length: 50 }, (_, i) => i));
    await tick();
    state.failAppend = true;
    store().addMessage('J', NEW);
    await tick();
    assert.deepEqual(shown(await store().historyMessages('J')), [...ids(0, 70), 'NEW']);
});
