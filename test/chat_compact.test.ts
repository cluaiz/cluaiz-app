import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { useChatStore } from '../src/store/chat/useChatStore';
import { temporaryRowId } from '../src/store/chat/temporaryRow';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager';
import { chatApi } from '../src/api/engine/chat';
import { compactSession, messagesSinceCompaction } from '../src/features/chat/utils/compactChat';
import { wholeChatFor } from '../src/features/chat/hooks/useChatPanels';
import { buildChatHistory } from '../src/features/chat/utils/chatRequest';

/** The answer that a test writes is the last message of its chat */
const lastId = (chat: string) => useChatStore.getState().sessions[chat].messages.at(-1)!.id;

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

// A stand-in Engine that keeps what is saved: appends a new id at the end and replaces a known one in place, as the Engine does
function savingChat(t: TestContext, id: string, count: number, readDelay = 0) {
    const engine = { saved: Array.from({ length: count }, (_, i) => ({ id: `d${i}`, sender: i % 2 ? 'assistant' : 'user', text: `m${i}`, time: '', date: i })) as any[] };
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata'] as const) t.mock.method(chatStorageManager, name, async () => {});
    t.mock.method(chatStorageManager, 'loadSessionMetadata', async () => null);
    const driver = chatStorageManager.getDriver() as any;
    const page = async (_id: string, limit?: number, offset = 0) => {
        const list = engine.saved, end = Math.max(0, list.length - offset);
        const result = { messages: list.slice(limit === undefined ? 0 : Math.max(0, end - limit), end), total: list.length };
        if (readDelay && limit === undefined) await tick(readDelay);
        return result;
    };
    t.mock.method(driver, 'loadSessionPage', page);
    t.mock.method(driver, 'loadSessionMessages', async (s: string, limit?: number, offset?: number) => (await page(s, limit, offset)).messages);
    t.mock.method(driver, 'appendMessage', async (_s: string, message: any) => {
        const at = engine.saved.findIndex(m => m.id === message.id);
        engine.saved = at < 0 ? [...engine.saved, message] : engine.saved.map(m => m.id === message.id ? message : m);
    });
    t.mock.method(driver, 'deleteMessages', async (_s: string, ids: string[]) => { engine.saved = engine.saved.filter(m => !ids.includes(m.id)); });
    useChatStore.setState({ activeSessionId: id, saveErrors: {}, sessions: { [id]: {
        id, title: 'Chat', createdAt: 1, updatedAt: 1, unread: 0, pinned: false, archived: false,
        muted: false, tags: [], messages: [], messageCount: count,
    } } } as any);
    return engine;
}
const texts = (history: any[]) => history.map(m => typeof m.content === 'string' ? m.content : m.content?.[0]?.text);

test('an answer streamed while the chat is read for a compaction is kept whole', async t => {
    savingChat(t, 'h1', 120, 40);
    await useChatStore.getState().loadMessages('h1');
    t.mock.method(chatApi, 'createCompletion', async () => ({ choices: [{ message: { content: 'SUMMARY' } }] }) as any);
    const done = compactSession('h1', true);
    await tick(5);
    const store = useChatStore.getState();
    store.addMessage('h1', { sender: 'user', text: 'my question', time: '', date: 1 });
    store.addMessage('h1', { sender: 'assistant', text: '', time: '', date: 1 });
    for (const token of ['one ', 'two ', 'three']) { await tick(15); useChatStore.getState().appendAnswerText('h1', lastId('h1'), token); }
    await done;
    const answer = useChatStore.getState().sessions.h1.messages.find(m => m.sender === 'assistant' && m.text.startsWith('one'));
    assert.equal(answer?.text, 'one two three');
});

test('older pages read while the summary is written do not move the card onto a saved message', async t => {
    const engine = savingChat(t, 'o1', 120);
    await useChatStore.getState().loadMessages('o1');
    t.mock.method(chatApi, 'createCompletion', async () => { await tick(30); return { choices: [{ message: { content: 'SUMMARY' } }] } as any; });
    const done = compactSession('o1', false);
    await tick(5);
    await useChatStore.getState().loadOlderMessages('o1');
    await done;
    await tick();
    const changed = engine.saved.filter((m, i) => /^d\d+$/.test(m.id) && (m.id !== `d${i}` || m.text !== `m${i}`));
    assert.deepEqual(changed.map(m => m.id), []);
    const cards = useChatStore.getState().sessions.o1.messages.filter(m => m.compaction);
    assert.equal(cards.length, 1);
    assert.equal(cards[0].compaction?.status, 'done');
    assert.equal(engine.saved.at(-1).compaction?.summary, 'SUMMARY');
});

for (const deleted of ['the card', 'a message above it'] as const) {
    test(`deleting ${deleted} while the summary is written never overwrites a later message`, async t => {
        const engine = savingChat(t, 'o1b', 40);
        await useChatStore.getState().loadMessages('o1b');
        t.mock.method(chatApi, 'createCompletion', async () => { await tick(30); return { choices: [{ message: { content: 'SUMMARY' } }] } as any; });
        const done = compactSession('o1b', false);
        await tick(5);
        useChatStore.getState().addMessage('o1b', { sender: 'user', text: 'typed during compaction', time: '', date: 1 });
        const list = useChatStore.getState().sessions.o1b.messages;
        useChatStore.getState().deleteMessages('o1b', [deleted === 'the card' ? list.findIndex(m => m.compaction) : 0]);
        await done;
        await tick();
        const typed = engine.saved.find(m => m.text === 'typed during compaction');
        assert.equal(typed?.sender, 'user');
        assert.equal(typed?.compaction, undefined);
        assert.equal(engine.saved.filter(m => m.compaction).length, deleted === 'the card' ? 0 : 1);
    });
}

test('a message sent while the summary is written is sent after the summary, live and after a reload', async t => {
    const engine = savingChat(t, 'o2', 40);
    await useChatStore.getState().loadMessages('o2');
    t.mock.method(chatApi, 'createCompletion', async () => { await tick(30); return { choices: [{ message: { content: 'SUMMARY' } }] } as any; });
    const done = compactSession('o2', false);
    await tick(5);
    useChatStore.getState().addMessage('o2', { sender: 'user', text: 'sent during compaction', time: '', date: 1 });
    await done;
    await tick();
    // The Engine saved the card after that message
    assert.equal(engine.saved.at(-1).compaction?.status, 'done');
    assert.equal(engine.saved.at(-2).text, 'sent during compaction');
    const live = texts(buildChatHistory(useChatStore.getState().sessions.o2.messages));
    const reloaded = texts(buildChatHistory(engine.saved));
    for (const history of [live, reloaded]) {
        assert.match(history[0], /SUMMARY/);
        assert.equal(history.includes('m0'), false);
        assert.equal(history.at(-1), 'sent during compaction');
    }
});

test('a card saved before covers existed still stands for the messages above it', () => {
    const list = [
        { id: 'a', sender: 'user', text: 'old question', time: '', date: 1 },
        { id: 'c', sender: 'system', text: 'S', time: '', date: 2, compaction: { summary: 'S', replacedMessages: 1, auto: false, status: 'done' } },
        { id: 'b', sender: 'user', text: 'after the card', time: '', date: 3 },
    ] as any[];
    assert.deepEqual(texts(buildChatHistory(list)).slice(2), ['after the card']);
});

test('a compaction asked for while the chat streams an answer does nothing, even from another view', async t => {
    savingChat(t, 's1', 40);
    await useChatStore.getState().loadMessages('s1');
    let calls = 0;
    t.mock.method(chatApi, 'createCompletion', async () => { calls++; return { choices: [{ message: { content: 'SUMMARY' } }] } as any; });
    useChatStore.getState().addMessage('s1', { sender: 'user', text: 'question', time: '', date: 1 });
    useChatStore.getState().addMessage('s1', { sender: 'assistant', text: '', time: '', date: 1 });
    useChatStore.getState().setStreamingSession('s1');
    try {
        await compactSession('s1', true);
        useChatStore.getState().appendAnswerText('s1', lastId('s1'), 'answer');
        assert.equal(calls, 0);
        assert.equal(useChatStore.getState().sessions.s1.messages.some(m => m.compaction), false);
        assert.equal(useChatStore.getState().sessions.s1.messages.at(-1)?.text, 'answer');
    } finally { useChatStore.getState().setStreamingSession(null); }
});

test('a failed prompt left out of the summary is not named in covers, so it is still sent after the summary', async t => {
    const engine = savingChat(t, 'm2', 40);
    engine.saved.push({ id: 'failed-1', sender: 'user', text: 'the prompt that failed', time: '', date: 99, finishReason: 'error' });
    await useChatStore.getState().loadMessages('m2');
    const sent: any[] = [];
    t.mock.method(chatApi, 'createCompletion', async (request: any) => { sent.push(request); return { choices: [{ message: { content: 'SUMMARY' } }] } as any; });
    await compactSession('m2', false);
    await tick();
    assert.equal(texts(sent[0].messages).includes('the prompt that failed'), false);
    const card = useChatStore.getState().sessions.m2.messages.find(m => m.compaction);
    assert.equal(card?.compaction?.covers?.includes('failed-1'), false);
    const live = texts(buildChatHistory(useChatStore.getState().sessions.m2.messages, { preservePlainUserErrors: true }));
    assert.equal(live.includes('the prompt that failed'), true);
});

test('a prompt and a half-written answer saved while a never-loaded chat is read stay out of the summary', async t => {
    savingChat(t, 'm3', 120);
    // The saved chat is read after a wait, so what is saved meanwhile is in that read
    const driver = chatStorageManager.getDriver() as any;
    const read = driver.loadSessionMessages;
    t.mock.method(driver, 'loadSessionMessages', async (...args: any[]) => { await tick(20); return read(...args); });
    const sent: any[] = [];
    t.mock.method(chatApi, 'createCompletion', async (request: any) => { sent.push(request); return { choices: [{ message: { content: 'SUMMARY' } }] } as any; });
    // The chat's page never loaded (hasOlderMessages unset), so the compaction reads the whole saved chat
    const done = compactSession('m3', false);
    await tick(5);
    const store = useChatStore.getState();
    store.addMessage('m3', { sender: 'user', text: 'SENT-DURING', time: '', date: 1 });
    store.addMessage('m3', { sender: 'assistant', text: 'par', time: '', date: 1 });
    // A change to the answer saves it while it is still being written
    useChatStore.getState().updateMessage('m3', useChatStore.getState().sessions.m3.messages.length - 1, m => ({ ...m, thinkingDuration: '1' }));
    await done;
    useChatStore.getState().appendAnswerText('m3', lastId('m3'), 'tial-FULL');
    await useChatStore.getState().finalizeAssistantMessage('m3', lastId('m3'));
    await tick();
    const input = texts(sent[0].messages);
    assert.equal(input.includes('SENT-DURING'), false);
    assert.equal(input.includes('par'), false);
    const live = texts(buildChatHistory(useChatStore.getState().sessions.m3.messages));
    assert.deepEqual(live.slice(-2), ['SENT-DURING', 'partial-FULL']);
});

test('after a failed compaction, Compact now can try again at once; automatic compaction waits for new messages', async t => {
    savingChat(t, 'l6', 40);
    await useChatStore.getState().loadMessages('l6');
    let calls = 0, fail = true;
    t.mock.method(chatApi, 'createCompletion', async () => { calls++; if (fail) throw new Error('model unavailable'); return { choices: [{ message: { content: 'SUMMARY' } }] } as any; });
    await compactSession('l6', false);
    await tick();
    const after = useChatStore.getState().sessions.l6.messages;
    assert.equal(after.find(m => m.compaction)?.compaction?.status, 'failed');
    assert.ok(messagesSinceCompaction(after, false).length >= 2);
    assert.equal(messagesSinceCompaction(after).length, 0);
    fail = false;
    await compactSession('l6', false);
    await tick();
    assert.equal(calls, 2);
    assert.equal(useChatStore.getState().sessions.l6.messages.filter(m => m.compaction).at(-1)?.compaction?.status, 'done');
});

// What a summary leaves out (failed turns, stopped empty answers) is not something new to compact: counting it made
// automatic compaction start again after every card, one model request after another
const failedTurns = (n: number, more: object = {}) => Array.from({ length: n }, (_, i) => [
    { id: `fq${i}`, sender: 'user', text: 'again', time: '', date: 200 + i, ...more },
    { id: `fa${i}`, sender: 'assistant', text: 'Request failed', time: '', date: 200 + i, finishReason: 'error' },
]).flat() as any[];
const LEFT_OUT: Record<string, any[]> = {
    'four failed answers': failedTurns(4),
    'two failed file prompts': failedTurns(2, { finishReason: 'error', attachments: [{ name: 'a.pdf', size: 1, type: 'x' }] }),
    'two stopped empty answers': failedTurns(2).map(m => m.sender === 'assistant' ? { ...m, text: '', finishReason: undefined } : m),
};
for (const [name, rows] of Object.entries(LEFT_OUT)) for (const works of [true, false]) {
    test(`${name}: nothing is new to compact after a ${works ? 'finished' : 'failed'} card`, async t => {
        const engine = savingChat(t, 'n1', 40);
        engine.saved = [...engine.saved.slice(0, 20), ...rows, ...engine.saved.slice(20)];
        await useChatStore.getState().loadMessages('n1');
        t.mock.method(chatApi, 'createCompletion', async () => { if (!works) throw new Error('model unavailable'); return { choices: [{ message: { content: 'SUMMARY' } }] } as any; });
        await compactSession('n1', true);
        await tick();
        const after = useChatStore.getState().sessions.n1.messages;
        assert.equal(after.find(m => m.compaction)?.compaction?.status, works ? 'done' : 'failed');
        assert.deepEqual(messagesSinceCompaction(after).map(m => m.id), []);
        // New turns count again, and an old unanswered prompt does not come back into the request
        const store = useChatStore.getState();
        for (const sender of ['user', 'assistant'] as const) store.addMessage('n1', { sender, text: `new ${sender}`, time: '', date: 300 });
        const now = useChatStore.getState().sessions.n1.messages;
        assert.deepEqual(messagesSinceCompaction(now).map(m => m.text), ['new user', 'new assistant']);
        if (works) assert.deepEqual(texts(buildChatHistory(after)).slice(2), []);
    });
}

for (const live of [true, false]) test(`no compaction while a spoken answer ${live ? 'is written' : 'was stopped and is not logged yet'}, and a mark on it saves nothing`, async t => {
    const engine = savingChat(t, 'n2', 40);
    await useChatStore.getState().loadMessages('n2');
    let calls = 0;
    t.mock.method(chatApi, 'createCompletion', async () => { calls++; return { choices: [{ message: { content: 'SUMMARY' } }] } as any; });
    const chat = useChatStore.getState().sessions.n2;
    const row = { id: temporaryRowId(), sender: 'assistant', text: 'One. ', time: '', date: 99, live } as any;
    useChatStore.setState({ sessions: { n2: { ...chat, messages: [...chat.messages, row] } } } as any);
    await compactSession('n2', true);
    await compactSession('n2', false);
    assert.equal(calls, 0);
    useChatStore.getState().updateMessage('n2', useChatStore.getState().sessions.n2.messages.length - 1, m => ({ ...m, pinned: true }));
    await tick();
    assert.equal(engine.saved.some(m => m.id === row.id), false);
});
