import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { useChatSend } from '../src/features/chat/hooks/useChatSend';
import { deleteChatMessages } from '../src/features/chat/utils/deleteChatMessages';
import { put } from '../src/features/chat/call/loggedRows';
import { cluaizEngine } from '../src/core/engine';
import { useChatStore, type ChatMessage } from '../src/store/chat/useChatStore';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { useEngineStore } from '../src/store/engine/useEngineStore';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager';
import { chatRecordsApi } from '../src/api/engine/chat/chatHistory.api';

/** The real send hook, stream reader, store and storage: an answer that is being written changes its own message and no other. */
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
Object.assign(globalThis, { window: globalThis, location: { pathname: '/', search: '', hash: '', href: 'http://app/', origin: 'http://app' }, history: { pushState() {}, replaceState() {}, state: null } });
type Say = (delta: object) => void;
type Answer = (say: Say) => Promise<void | 'broken'>;
const words = (content: string) => ({ content });
const tool = { tool_calls: [{ id: 'a', type: 'function', function: { name: 'math', arguments: '{}' } }] };
const result = { tool_result: { id: 'a', name: 'math', status: 'completed', result: '1' } };
const asks = { permission_request: { request_id: 'ap', tool_name: 'math', category: 'plugin', parameters: {}, timeout_seconds: 120 } };
const OLD = { id: 'old-a', sender: 'assistant', text: 'OLD ANSWER', time: '1', date: 2 } as ChatMessage;
const before = () => [{ id: 'old-q', sender: 'user', text: 'old question', time: '1', date: 1 }, OLD] as ChatMessage[];
const chat = (id = 'c') => useChatStore.getState().sessions[id].messages;
const texts = (messages: ChatMessage[]) => messages.map(message => message.text);

/** Chats `c` and `d` with one old turn each. `saved` is what the Engine keeps; `requests` are the answers asked for. */
function setup(t: TestContext, isIncognito = false) {
    const saved: Record<string, ChatMessage[]> = { c: before(), d: before() }, requests: { signal?: AbortSignal }[] = [], answers: Answer[] = [], writes: string[] = [];
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata'] as const) t.mock.method(chatStorageManager, name, async () => {});
    t.mock.method(chatStorageManager, 'loadSessionMetadata', async () => null);
    // As the Engine: a known id is changed in its place, a new one comes last
    t.mock.method(chatRecordsApi, 'write', async (id: string, messages: ChatMessage[], replace: boolean) => {
        const rows = new Map((replace ? [] : saved[id]).map(row => [row.id, row]));
        for (const message of messages) { rows.set(message.id, message); if (!replace) writes.push(message.id); }
        saved[id] = [...rows.values()];
        return { written: messages.length, total: rows.size };
    });
    t.mock.method(chatRecordsApi, 'messages', async (id: string) => ({ messages: saved[id], total: saved[id].length }));
    t.mock.method(console, 'log', () => {});
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    const session = (id: string) => ({ id, title: 'T', tags: [], unread: 0, createdAt: 1, updatedAt: 1, messages: before(), messageCount: 2, hasOlderMessages: false, isIncognito });
    useChatStore.setState({ sessions: { c: session('c'), d: session('d') }, activeSessionId: 'c', streamingSessionId: null, saveErrors: {} } as any);
    useEngineStore.setState({ permissions: null });
    t.mock.method(globalThis, 'fetch', async (url: unknown, options: any) => {
        // Stopping an answer tells the Engine too
        if (!String(url).endsWith('/chat/completions')) return Response.json({});
        const answer = answers.shift()!, signal: AbortSignal = options.signal;
        requests.push({ signal });
        return new Response(new ReadableStream({ async start(controller) {
            signal?.addEventListener('abort', () => { try { controller.error(new DOMException('Aborted', 'AbortError')); } catch { /* over */ } });
            const send = (text: string) => { try { controller.enqueue(new TextEncoder().encode(`data: ${text}\n\n`)); } catch { /* stopped */ } };
            const end = await answer(delta => send(JSON.stringify({ choices: [{ delta }] })));
            try { if (end === 'broken') controller.error(new Error('The connection broke')); else { send('[DONE]'); controller.close(); } } catch { /* stopped */ }
        } }), { headers: { 'content-type': 'text/event-stream' } });
    });
    let hook!: ReturnType<typeof useChatSend>;
    const telemetry = { startStreaming() {}, endStreaming: () => ({ tps: '9', elapsed: '1', ttft: '1', tokens: 9 }), recordToken() {}, recordToolExecution() {}, setBreakdown() {}, syncSessionTokens() {} } as any;
    renderToString(React.createElement(() => { hook = useChatSend({ inputValue: '', setInputValue() {}, replyingTo: null, setReplyingTo() {}, isIncognito, messages: [], telemetry }); return null; }));
    return { answers, requests, writes, retry: hook.handleRetryMessage, send: (answer: Answer, text = 'New question') => { answers.push(answer); return hook.handleSendMessage(text); },
        /** What a chat shows after the App was opened again */
        async reload(id = 'c') {
            await chatStorageManager.settled();
            useChatStore.setState(state => ({ sessions: { ...state.sessions, [id]: { ...state.sessions[id], messages: [], messageCount: saved[id].length } } }));
            await useChatStore.getState().loadMessages(id);
            return chat(id);
        } };
}
// The Engine starts for each message and takes a while
const startsSlowly = (t: TestContext, ms = 80) => { useEngineStore.setState({ permissions: { lazy_load_model: true } } as any); t.mock.method(cluaizEngine, 'boot', async () => { await wait(ms); }); };
const slowly: Answer = async say => { for (let i = 0; i < 25; i += 1) { say(words('NEW ')); await wait(20); } };
const stop = () => cluaizEngine.stop();

test('the words, the end and the numbers of an answer whose row is gone change no other message', async t => {
    const { send, writes, reload } = setup(t);
    const done = send(async say => { await slowly(say); say(tool); say(result); say(words('end')); });
    await wait(200);
    assert.match(chat().at(-1)!.text, /^NEW /);
    useChatStore.getState().deleteMessages('c', [2, 3]);
    await done;
    assert.deepEqual(chat(), before());
    assert.deepEqual(await reload(), before());
    assert.equal(writes.includes('old-a'), false, 'the old answer is not saved again');
});

for (const [stage, first] of Object.entries({ words: words('NEW '), thinking: { reasoning_content: 'Hm ' }, 'a running tool': tool, 'a question for a yes': asks }))
    test(`deleting a turn while it brings ${stage} stops it, and it stays deleted`, async t => {
        const { send, requests, reload } = setup(t);
        const done = send(async say => { say(first); await wait(400); say(result); say(words('late')); });
        await wait(200);
        assert.equal(chat().length, 4);
        const at = performance.now();
        deleteChatMessages('c', chat().slice(2).map(message => message.id), stop);
        assert.equal(requests[0].signal!.aborted, true);
        assert.deepEqual(chat(), before());
        await done;
        assert.ok(performance.now() - at < 150, 'the turn ends with the delete');
        assert.equal(useChatStore.getState().streamingSessionId, null);
        await wait(2300);
        assert.deepEqual(chat(), before());
        assert.deepEqual(await reload(), before());
    });

test('a turn deleted before its request went out is never asked', async t => {
    const { send, requests, reload } = setup(t);
    const done = send(slowly);
    deleteChatMessages('c', chat().slice(2).map(message => message.id), stop);
    await done;
    assert.equal(requests.length, 0);
    assert.deepEqual(await reload(), before());
});

test('an answer that fails after its delete marks no other message', async t => {
    const { send, reload } = setup(t);
    const done = send(async say => { say(words('NEW ')); await wait(300); return 'broken'; });
    await wait(150);
    useChatStore.getState().deleteMessages('c', [2, 3]);
    await done;
    assert.deepEqual(await reload(), before());
});

test('deleting another message, or only the question, lets the answer go on to its end', async t => {
    const { send, requests, reload } = setup(t);
    const done = send(slowly);
    await wait(150);
    deleteChatMessages('c', ['old-a', chat()[2].id], stop);
    await done;
    assert.equal(requests[0].signal!.aborted, false);
    assert.deepEqual(texts(await reload()), ['old question', 'NEW '.repeat(25)]);
});

test('a private chat behaves the same and saves nothing', async t => {
    const { send, writes } = setup(t, true);
    const done = send(slowly);
    await wait(150);
    deleteChatMessages('c', chat().slice(2).map(message => message.id), stop);
    await done;
    assert.deepEqual(chat(), before());
    assert.deepEqual(writes, []);
});

test('the next question after a delete gets its own answer', async t => {
    const { send, reload } = setup(t);
    const first = send(slowly);
    await wait(150);
    deleteChatMessages('c', chat().slice(2).map(message => message.id), stop);
    const second = send(async say => { say(words('Second ')); await wait(300); say(words('answer')); }, 'Second question');
    await first;
    assert.equal(useChatStore.getState().streamingSessionId, 'c', 'the end of the first request does not end the second');
    await second;
    assert.equal(useChatStore.getState().streamingSessionId, null);
    assert.deepEqual(texts(await reload()), ['old question', 'OLD ANSWER', 'Second question', 'Second answer']);
});

test('regenerate waits for the answer that is being written, and then replaces only its own turn', async t => {
    const { send, retry, answers, requests, reload } = setup(t);
    const done = send(slowly);
    await wait(150);
    await retry(1);
    assert.deepEqual([requests.length, chat().length, chat()[1].text], [1, 4, 'OLD ANSWER']);
    await done;
    answers.push(async say => { say(words('Again')); });
    await retry(3);
    assert.deepEqual(texts(await reload()), ['old question', 'OLD ANSWER', 'New question', 'Again']);
});

test('an edited question replaces its turn, and the answer before it stays', async t => {
    const { send, reload } = setup(t);
    await send(async say => { say(words('First')); });
    // As the page does for an edit: the question and what follows go, then the new text is sent
    useChatStore.getState().deleteMessages('c', [2, 3]);
    await send(async say => { say(words('Edited answer')); }, 'Edited question');
    assert.deepEqual(texts(await reload()), ['old question', 'OLD ANSWER', 'Edited question', 'Edited answer']);
});

test('an answer goes on in its own chat while another chat is open, used and answered', async t => {
    const { send, requests, reload } = setup(t);
    const done = send(slowly);
    await wait(150);
    await useChatStore.getState().switchSession('d', false);
    await send(slowly, 'Refused');
    assert.deepEqual([requests.length, chat('d').length], [1, 2], 'one answer at a time');
    // An answer of another writer in chat d, at the same moment
    useChatStore.getState().addMessage('d', { sender: 'assistant', text: 'D: ', time: '', date: 3 });
    const other = chat('d').at(-1)!.id;
    for (let i = 0; i < 3; i += 1) { useChatStore.getState().appendAnswerText('d', other, 'x'); await wait(30); }
    deleteChatMessages('d', ['old-q'], stop);
    await done;
    assert.equal(requests[0].signal!.aborted, false);
    assert.deepEqual(texts(chat('d')), ['OLD ANSWER', 'D: xxx']);
    assert.deepEqual(texts(await reload()), ['old question', 'OLD ANSWER', 'New question', 'NEW '.repeat(25)]);
});

test('a spoken row of a call behind a typed answer keeps its words, and the answer keeps its own', async t => {
    const { send, reload } = setup(t);
    const done = send(slowly);
    await wait(150);
    put('c', [{ id: 'voice-9', sender: 'assistant', text: 'Spoken.', time: '1', date: 9 }]);
    await done;
    assert.deepEqual(texts(chat()), ['old question', 'OLD ANSWER', 'New question', 'NEW '.repeat(25), 'Spoken.']);
    assert.equal(chat().at(-1)!.telemetry, undefined);
    assert.deepEqual(texts(await reload()), ['old question', 'OLD ANSWER', 'New question', 'NEW '.repeat(25)]);
});

test('Stop while the Engine still starts: the message is not sent and the next one is', async t => {
    const { send, requests, answers } = setup(t);
    startsSlowly(t);
    const sent = send(slowly);
    await wait(30);
    await stop();
    await sent;
    assert.equal(requests.length, 0);
    assert.deepEqual(texts(chat()), ['old question', 'OLD ANSWER', 'New question']);
    answers.length = 0;
    await send(async say => { say(words('SECOND')); }, 'Next');
    assert.deepEqual([requests.length, chat().at(-1)!.text], [1, 'SECOND']);
});

test('Stop while the Engine still starts ends the turn at once, also when the start takes long', async t => {
    const { send, requests } = setup(t);
    startsSlowly(t, 1500);
    const at = performance.now(), sent = send(slowly);
    await wait(30);
    await stop();
    await sent;
    assert.ok(performance.now() - at < 500, 'the turn does not wait for the Engine');
    assert.deepEqual([requests.length, useChatStore.getState().streamingSessionId], [0, null]);
});

/** Two answers in one chat: the second question goes out while the first answer is written. */
const two = async (t: TestContext) => {
    const chats = setup(t);
    const first = chats.send(slowly), again = async (say: Say) => { for (let i = 0; i < 25; i += 1) { say(words('TWO ')); await wait(20); } };
    await wait(100);
    const second = chats.send(again, 'Second question');
    await wait(100);
    assert.equal(chats.requests.length, 2);
    return { ...chats, first, second };
};
const stopOne = (id: string) => cluaizEngine.stop(id);

test('two answers in one chat: deleting the first stops only the first', async t => {
    const { requests, first, second, reload } = await two(t);
    deleteChatMessages('c', chat().slice(2, 4).map(message => message.id), stopOne);
    assert.deepEqual(requests.map(({ signal }) => signal!.aborted), [true, false]);
    await first;
    assert.equal(useChatStore.getState().streamingSessionId, 'c');
    await second;
    assert.deepEqual(texts(await reload()), ['old question', 'OLD ANSWER', 'Second question', 'TWO '.repeat(25)]);
});

test('two answers in one chat: deleting the second stops only the second, and the chat still answers', async t => {
    const { requests, first, second, reload } = await two(t), id = chat()[3].id;
    deleteChatMessages('c', chat().slice(4).map(message => message.id), stopOne);
    assert.deepEqual(requests.map(({ signal }) => signal!.aborted), [false, true]);
    await second;
    const { streamingSessionId, streamingMessageId } = useChatStore.getState();
    assert.deepEqual([streamingSessionId, streamingMessageId], ['c', id]);
    await first;
    assert.equal(useChatStore.getState().streamingSessionId, null);
    assert.deepEqual(texts(await reload()), ['old question', 'OLD ANSWER', 'New question', 'NEW '.repeat(25)]);
});

test('two answers in one chat: Stop ends both', async t => {
    const { requests, first, second } = await two(t);
    await stop();
    assert.deepEqual(requests.map(({ signal }) => signal!.aborted), [true, true]);
    await Promise.all([first, second]);
    assert.equal(useChatStore.getState().streamingSessionId, null);
});
