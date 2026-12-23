import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { useChatStore } from '../src/store/chat/useChatStore';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager';

// Older pages of a long chat while the saved chat changes between two reads. Only the Engine driver is replaced;
// it keeps what is saved and answers pages by position from the newest message, as the Engine does.
const tick = (ms = 25) => new Promise(resolve => setTimeout(resolve, ms));
function savedChat(t: TestContext, id: string, count: number) {
    const engine = {
        saved: Array.from({ length: count }, (_, i) => ({ id: `d${i}`, sender: i % 2 ? 'assistant' : 'user', text: `m${i}`, time: '', date: i })) as any[],
        failDelete: false,
        afterRead: null as null | (() => Promise<void>),
    };
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata'] as const) t.mock.method(chatStorageManager, name, async () => {});
    t.mock.method(chatStorageManager, 'loadSessionMetadata', async () => null);
    const driver = chatStorageManager.getDriver() as any;
    const page = async (_id: string, limit?: number, offset = 0) => {
        const list = engine.saved, end = Math.max(0, list.length - offset);
        const result = { messages: list.slice(limit === undefined ? 0 : Math.max(0, end - limit), end), total: list.length };
        const after = engine.afterRead;
        if (after) await after();
        return result;
    };
    t.mock.method(driver, 'loadSessionPage', page);
    t.mock.method(driver, 'loadSessionMessages', async (s: string, limit?: number, offset?: number) => (await page(s, limit, offset)).messages);
    t.mock.method(driver, 'appendMessage', async (_s: string, message: any) => {
        const at = engine.saved.findIndex(m => m.id === message.id);
        engine.saved = at < 0 ? [...engine.saved, message] : engine.saved.map(m => m.id === message.id ? message : m);
    });
    t.mock.method(driver, 'deleteMessages', async (_s: string, ids: string[]) => {
        if (engine.failDelete) throw new Error('delete failed');
        engine.saved = engine.saved.filter(m => !ids.includes(m.id));
    });
    useChatStore.setState({ activeSessionId: id, saveErrors: {}, sessions: { [id]: {
        id, title: 'Chat', createdAt: 1, updatedAt: 1, unread: 0, pinned: false, archived: false,
        muted: false, tags: [], messages: [], messageCount: count,
    } } } as any);
    return engine;
}
const twice = (list: { id: string }[]) => list.map(m => m.id).filter((id, i, all) => all.indexOf(id) !== i);

test('messages saved by another window between two page reads are shown once, and sent once', async t => {
    const engine = savedChat(t, 'm1', 200);
    // A system card the page count does not count, so the scroll reads a second page
    engine.saved[199] = { ...engine.saved[199], sender: 'system' };
    await useChatStore.getState().loadMessages('m1');
    let reads = 0;
    engine.afterRead = async () => {
        if (reads++ === 0) engine.saved = [...engine.saved, { id: 'w1', sender: 'user', text: 'other window' }, { id: 'w2', sender: 'assistant', text: 'other answer' }];
    };
    await useChatStore.getState().loadOlderMessages('m1');
    engine.afterRead = null;
    assert.deepEqual(twice(useChatStore.getState().sessions.m1.messages), []);
    while (useChatStore.getState().sessions.m1.hasOlderMessages) await useChatStore.getState().loadOlderMessages('m1');
    const shown = useChatStore.getState().sessions.m1.messages;
    assert.deepEqual(twice(shown), []);
    assert.equal(shown.filter(m => m.id.startsWith('d')).length, 200);
    const history = await useChatStore.getState().historyMessages('m1');
    assert.deepEqual(twice(history), []);
});

test('a retry that finishes failed deletes during a page read brings no deleted message back and skips no saved one', async t => {
    const engine = savedChat(t, 'o3', 200);
    await useChatStore.getState().loadMessages('o3');
    engine.failDelete = true;
    useChatStore.getState().deleteMessages('o3', Array.from({ length: 20 }, (_, i) => i));
    await tick();
    engine.failDelete = false;
    const deleted = new Set(Array.from({ length: 20 }, (_, i) => `d${150 + i}`));
    let reads = 0, retry: Promise<unknown> | undefined;
    engine.afterRead = async () => { if (reads++ === 0) { retry = useChatStore.getState().retrySaveMessages('o3'); await tick(10); } };
    await useChatStore.getState().loadOlderMessages('o3');
    engine.afterRead = null;
    await retry;
    for (let i = 0; i < 10 && useChatStore.getState().sessions.o3.hasOlderMessages; i++) await useChatStore.getState().loadOlderMessages('o3');
    const shown = useChatStore.getState().sessions.o3.messages;
    assert.deepEqual(shown.filter(m => deleted.has(m.id)).map(m => m.id), []);
    const have = new Set(shown.map(m => m.id));
    assert.deepEqual(engine.saved.filter(m => !have.has(m.id)).map(m => m.id), []);
    assert.deepEqual(twice(shown), []);
});

test('messages another window deleted among the loaded ones do not make later scrolls skip saved messages', async t => {
    const engine = savedChat(t, 'm4', 200);
    await useChatStore.getState().loadMessages('m4');
    // Another window deletes 10 of the loaded messages; this window still shows them
    engine.saved = engine.saved.filter(m => !Array.from({ length: 10 }, (_, i) => `d${160 + i}`).includes(m.id));
    for (let i = 0; i < 10 && useChatStore.getState().sessions.m4.hasOlderMessages; i++) await useChatStore.getState().loadOlderMessages('m4');
    const shown = new Set(useChatStore.getState().sessions.m4.messages.map(m => m.id));
    assert.deepEqual(engine.saved.filter(m => !shown.has(m.id)).map(m => m.id), []);
    const sent = new Set((await useChatStore.getState().historyMessages('m4')).map(m => m.id));
    assert.deepEqual(engine.saved.filter(m => !sent.has(m.id)).map(m => m.id), []);
});

test('a message another window saved is not put above older messages when few loaded messages are left', async t => {
    const engine = savedChat(t, 'l7', 200);
    await useChatStore.getState().loadMessages('l7');
    useChatStore.getState().deleteMessages('l7', Array.from({ length: 49 }, (_, i) => i));
    await tick();
    engine.saved = [...engine.saved, { id: 'w1', sender: 'user', text: 'from another window', time: '', date: 1 }];
    await useChatStore.getState().loadOlderMessages('l7');
    const shown = useChatStore.getState().sessions.l7.messages.map(m => m.id);
    const at = shown.indexOf('w1');
    assert.ok(at < 0 || at > shown.indexOf('d199'), `w1 is at ${at}, above d199 at ${shown.indexOf('d199')}`);
});
