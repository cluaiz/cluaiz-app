import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { useChatStore } from '../src/store/chat/useChatStore';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager';
import { chatRecordsApi } from '../src/api/engine/chat/chatHistory.api';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';

/** The answer that a test writes is the last message of its chat */
const lastId = (chat: string) => useChatStore.getState().sessions[chat].messages.at(-1)!.id;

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

// Review round 2: one test per item. Writes may be slowed or fail by text; the driver mocks follow a new driver
// after a connection change (the manager makes one per address).
function appends(t: TestContext, state: any, options: { delay?: number; fails?: (message: any) => boolean } = {}) {
    const driver = chatStorageManager.getDriver() as any;
    t.mock.method(driver, 'appendMessage', async (_id: string, message: any) => {
        if (options.delay) await tick(options.delay);
        if (state.failAppend || options.fails?.(message)) throw new Error(state.appendError ?? 'append failed');
        const at = state.saved.findIndex((item: any) => item.id === message.id);
        state.saved = at < 0 ? [...state.saved, message] : state.saved.map((item: any) => item.id === message.id ? message : item);
    });
}
function everyDriver(t: TestContext) {
    const driver = chatStorageManager.getDriver() as any;
    for (const name of ['loadSessionPage', 'loadSessionMessages', 'deleteMessages', 'appendMessage', 'saveAllMessages', 'deleteSession'])
        if (typeof driver[name]?.mock === 'object') t.mock.method(Object.getPrototypeOf(driver), name, driver[name]);
}
const port = () => useConnectionStore.getState().port;
const texts = (state: any) => state.saved.map((m: any) => m.text);
/** Saved messages: the starting ones by id, new ones by text */
const kept = (state: any) => state.saved.map((m: any) => /^d\d+$/.test(m.id) ? m.id : m.text);

test('M1: a retry during an answer saves the answer as it is when its write runs, never an older copy', async t => {
    const { state } = engine(t, 'M1');
    await store().loadMessages('M1');
    state.failAppend = true;
    store().addMessage('M1', NEW);
    store().addMessage('M1', { sender: 'assistant', text: 'par', time: '', date: 1000 });
    store().updateMessage('M1', 51, m => ({ ...m, thinkingDuration: '1' } as any));
    await tick();
    state.failAppend = false;
    appends(t, state, { delay: 20 });
    const retry = store().retrySaveMessages('M1');
    await tick(5);
    store().appendAnswerText('M1', lastId('M1'), 'tial and the full answer');
    await store().finalizeAssistantMessage('M1', lastId('M1'));
    assert.equal(await retry, true);
    await tick(80);
    assert.deepEqual(texts(state).slice(-2), ['NEW', 'partial and the full answer']);
    assert.equal(store().saveErrors.M1, undefined);
});

test('M2: unsaved messages are kept across a connection change; an Engine without the chat keeps the error', async t => {
    const { state } = engine(t, 'M2');
    await store().loadMessages('M2');
    appends(t, state);
    everyDriver(t);
    const before = port();
    t.after(() => useConnectionStore.setState({ port: before }));
    state.failAppend = true;
    store().addMessage('M2', NEW);
    await tick();
    state.failAppend = false;
    useConnectionStore.setState({ port: before + 1 });
    state.appendError = 'session_not_found';
    state.failAppend = true;
    assert.equal(await store().retrySaveMessages('M2'), false);
    assert.match(store().saveErrors.M2 ?? '', /session_not_found/);
    state.failAppend = false;
    assert.equal(await store().retrySaveMessages('M2'), true);
    assert.deepEqual(kept(state), [...ids(0, 120), 'NEW']);
    assert.equal(store().saveErrors.M2, undefined);
});

test('M2: a connection change during a retry stops it with an error and keeps the rest', async t => {
    const { state } = engine(t, 'M2b');
    await store().loadMessages('M2b');
    everyDriver(t);
    const before = port();
    t.after(() => useConnectionStore.setState({ port: before }));
    state.failAppend = true;
    store().addMessage('M2b', { sender: 'user', text: 'a1', time: '', date: 1 });
    store().addMessage('M2b', { sender: 'user', text: 'a2', time: '', date: 2 });
    await tick();
    state.failAppend = false;
    appends(t, state, { delay: 20 });
    everyDriver(t);
    const retry = store().retrySaveMessages('M2b');
    await tick(5);
    useConnectionStore.setState({ port: before + 1 });
    assert.equal(await retry, false);
    assert.match(store().saveErrors.M2b ?? '', /connection changed/);
    assert.deepEqual(texts(state).slice(-1), ['a1']);
    assert.equal(await store().retrySaveMessages('M2b'), true);
    assert.deepEqual(texts(state).slice(-2), ['a1', 'a2']);
});

test('M3: scrolling up past unsaved messages (1 and 3) skips no saved message', async t => {
    for (const unsaved of [1, 3]) {
        const id = `M3-${unsaved}`;
        const { state } = engine(t, id);
        await store().loadMessages(id);
        state.failAppend = true;
        if (unsaved === 1) store().addMessage(id, { sender: 'assistant', text: '', time: '', date: 1 });
        else for (const text of ['u1', 'u2', 'u3']) store().addMessage(id, { sender: 'user', text, time: '', date: 1 });
        await tick();
        await store().loadOlderMessages(id);
        await store().loadOlderMessages(id);
        const view = store().sessions[id].messages;
        assert.deepEqual(view.slice(0, 120).map(m => m.id), ids(0, 120), `${unsaved} unsaved`);
        assert.equal(view.length, 120 + unsaved);
        assert.equal(store().sessions[id].hasOlderMessages, false);
    }
});

test('L1: a message that keeps failing does not stop the other saves or the deletes', async t => {
    const { state } = engine(t, 'L1');
    await store().loadMessages('L1');
    state.failAppend = true;
    state.failDelete = true;
    store().addMessage('L1', { sender: 'user', text: 'BIG', time: '', date: 1 });
    store().addMessage('L1', { sender: 'user', text: 'ok', time: '', date: 2 });
    store().deleteMessages('L1', [0]);
    await tick();
    state.failAppend = false;
    state.failDelete = false;
    appends(t, state, { fails: message => message.text === 'BIG' });
    assert.equal(await store().retrySaveMessages('L1'), false);
    assert.match(store().saveErrors.L1 ?? '', /append failed/);
    assert.deepEqual(kept(state), [...ids(0, 70), ...ids(71, 120), 'ok']);
    assert.ok(!texts(state).includes('BIG'));
});

test('L2: a second Retry while one runs joins it', async t => {
    const { state } = engine(t, 'L2');
    await store().loadMessages('L2');
    state.failDelete = true;
    store().deleteMessages('L2', [0]);
    await tick();
    const driver = chatStorageManager.getDriver() as any;
    const calls = driver.deleteMessages.mock.callCount();
    const first = store().retrySaveMessages('L2'), second = store().retrySaveMessages('L2');
    assert.equal(await second, false);
    assert.equal(await first, false);
    assert.equal(driver.deleteMessages.mock.callCount() - calls, 1);
    assert.match(store().saveErrors.L2 ?? '', /Engine unreachable/);
});

test('L3: a Retry while a failing save is still running does not report success', async t => {
    const { state } = engine(t, 'L3');
    await store().loadMessages('L3');
    state.failAppend = true;
    store().addMessage('L3', NEW);
    assert.equal(await store().retrySaveMessages('L3'), false);
    assert.match(store().saveErrors.L3 ?? '', /append failed/);
});

test('L4: a send after every loaded message was deleted goes on when its prompt fails to save', async t => {
    const { state } = engine(t, 'L4');
    await store().loadMessages('L4');
    store().deleteMessages('L4', Array.from({ length: 50 }, (_, i) => i));
    await tick();
    state.failAppend = true;
    store().addMessage('L4', NEW);
    store().addMessage('L4', { sender: 'assistant', text: '', time: '', date: 1000 });
    const history = await store().historyMessages('L4');
    assert.deepEqual(shown(history).slice(0, 71), [...ids(0, 70), 'NEW']);
});

test('L6: deleting a chat leaves no save error behind', async t => {
    const { state } = engine(t, 'L6');
    t.mock.method(chatStorageManager.getDriver() as any, 'deleteSession', async () => {});
    await store().loadMessages('L6');
    state.failAppend = true;
    store().addMessage('L6', NEW);
    await tick();
    assert.match(store().saveErrors.L6 ?? '', /append failed/);
    assert.equal(await store().deleteSession('L6'), true);
    assert.equal(store().saveErrors.L6, undefined);
});

test('L6: a chat deleted while its retry runs leaves no save error behind', async t => {
    const { state } = engine(t, 'L6b');
    t.mock.method(chatStorageManager.getDriver() as any, 'deleteSession', async () => {});
    await store().loadMessages('L6b');
    state.failAppend = true;
    store().addMessage('L6b', { sender: 'user', text: 'a', time: '', date: 1 });
    store().addMessage('L6b', { sender: 'user', text: 'b', time: '', date: 2 });
    await tick();
    state.failAppend = false;
    appends(t, state, { delay: 20 });
    const retry = store().retrySaveMessages('L6b');
    await tick(3);
    assert.equal(await store().deleteSession('L6b'), true);
    await retry;
    assert.equal(store().saveErrors.L6b, undefined);
});

test('R2: a message sent during a retry of several unsaved messages is saved after all of them', async t => {
    const { state } = engine(t, 'R2');
    await store().loadMessages('R2');
    state.failAppend = true;
    for (const text of ['f0', 'f1', 'f2']) store().addMessage('R2', { sender: 'user', text, time: '', date: 1 });
    await tick();
    state.failAppend = false;
    appends(t, state, { delay: 15 });
    const retry = store().retrySaveMessages('R2');
    await tick(5);
    store().addMessage('R2', { sender: 'user', text: 'live', time: '', date: 2 });
    assert.equal(await retry, true);
    await tick(60);
    assert.deepEqual(texts(state).slice(-4), ['f0', 'f1', 'f2', 'live']);
});

test('R2: in one retry step a message that keeps failing does not stop the others', async t => {
    const { state } = engine(t, 'R2b');
    await store().loadMessages('R2b');
    state.failAppend = true;
    for (const text of ['f0', 'BIG', 'f2']) store().addMessage('R2b', { sender: 'user', text, time: '', date: 1 });
    await tick();
    state.failAppend = false;
    appends(t, state, { fails: message => message.text === 'BIG' });
    assert.equal(await store().retrySaveMessages('R2b'), false);
    assert.deepEqual(texts(state).slice(-2), ['f0', 'f2']);
    assert.match(store().saveErrors.R2b ?? '', /append failed/);
});

test('P3: older pages keep coming when the loaded saved messages are not counted', async t => {
    // The newest 50 saved messages are system cards (a compaction is one), which the offset does not count
    const { state } = engine(t, 'P3');
    state.saved = state.saved.map((m: any, i: number) => i >= 70 ? { ...m, sender: 'system' } : m);
    await store().loadMessages('P3');
    for (let i = 0; i < 4 && store().sessions.P3.hasOlderMessages; i++) await store().loadOlderMessages('P3');
    assert.deepEqual(store().sessions.P3.messages.map(m => m.id), ids(0, 120));
    assert.equal(store().sessions.P3.hasOlderMessages, false);
});

test('P3: older pages keep coming after about 50 deletes that failed', async t => {
    const { state } = engine(t, 'P3b');
    await store().loadMessages('P3b');
    state.failDelete = true;
    store().deleteMessages('P3b', Array.from({ length: 49 }, (_, i) => i));
    await tick();
    for (let i = 0; i < 4 && store().sessions.P3b.hasOlderMessages; i++) await store().loadOlderMessages('P3b');
    assert.deepEqual(store().sessions.P3b.messages.map(m => m.id), [...ids(0, 70), 'd119']);
    assert.equal(store().sessions.P3b.hasOlderMessages, false);
});
