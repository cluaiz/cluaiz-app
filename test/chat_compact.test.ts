import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { useChatStore } from '../src/store/chat/useChatStore';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager';
import { chatApi } from '../src/api/engine/chat';
import { compactSession } from '../src/features/chat/utils/compactChat';
import { wholeChatFor } from '../src/features/chat/hooks/useChatPanels';

// A reopened 120-message chat: only the newest page of 50 is loaded. Only the Engine driver and the model call are replaced.
const tick = (ms = 25) => new Promise(resolve => setTimeout(resolve, ms));
function reopened(t: TestContext, id: string, failRead = false) {
    const saved = Array.from({ length: 120 }, (_, i) => ({ id: `d${i}`, sender: i % 2 ? 'assistant' : 'user', text: `m${i}`, time: '', date: i })) as any[];
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata'] as const) t.mock.method(chatStorageManager, name, async () => {});
    const driver = chatStorageManager.getDriver() as any;
    const page = async (_id: string, limit?: number, offset = 0) => {
        if (failRead && limit === undefined) throw new Error('read failed');
        const end = saved.length - offset;
        return { messages: saved.slice(limit === undefined ? 0 : Math.max(0, end - limit), end), total: saved.length };
    };
    t.mock.method(driver, 'loadSessionPage', page);
    t.mock.method(driver, 'loadSessionMessages', async (s: string, limit?: number, offset?: number) => (await page(s, limit, offset)).messages);
    t.mock.method(driver, 'appendMessage', async () => {});
    useChatStore.setState({ activeSessionId: id, saveErrors: {}, sessions: { [id]: {
        id, title: 'Chat', createdAt: 1, updatedAt: 1, unread: 0, pinned: false, archived: false,
        muted: false, tags: [], messages: [], messageCount: 120,
    } } } as any);
}

test('compacting a reopened long chat summarizes the whole chat, not only the loaded page', async t => {
    reopened(t, 'c1');
    await useChatStore.getState().loadMessages('c1');
    assert.equal(useChatStore.getState().sessions.c1.messages.length, 50);
    const sent: any[] = [];
    t.mock.method(chatApi, 'createCompletion', async (request: any) => { sent.push(request); return { choices: [{ message: { content: 'summary' } }] } as any; });
    await compactSession('c1', false);
    assert.equal(sent.length, 1);
    const contents = sent[0].messages.map((m: any) => typeof m.content === 'string' ? m.content : m.content?.[0]?.text);
    assert.equal(contents[0], 'm0');
    assert.equal(contents[119], 'm119');
    assert.equal(sent[0].messages.length, 121);
    const card = useChatStore.getState().sessions.c1.messages.at(-1)!;
    assert.equal(card.compaction?.replacedMessages, 120);
    assert.equal(card.compaction?.status, 'done');
});

test('a compaction whose saved chat cannot be read adds no card and sends nothing', async t => {
    reopened(t, 'c2', true);
    await useChatStore.getState().loadMessages('c2');
    let calls = 0;
    t.mock.method(chatApi, 'createCompletion', async () => { calls++; return { choices: [{ message: { content: 'x' } }] } as any; });
    await compactSession('c2', false);
    await tick();
    assert.equal(calls, 0);
    assert.equal(useChatStore.getState().sessions.c2.messages.length, 50);
});

test('Context Diagnostics counts and previews the whole chat of a reopened long chat', async t => {
    reopened(t, 'c3');
    await useChatStore.getState().loadMessages('c3');
    const loaded = useChatStore.getState().sessions.c3.messages;
    const whole = await wholeChatFor('c3', loaded);
    assert.deepEqual(whole.map(m => m.id), Array.from({ length: 120 }, (_, i) => `d${i}`));
    assert.equal((await wholeChatFor(null, loaded)).length, 50);
});
