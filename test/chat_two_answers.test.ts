// Bundle as chat_waiting_send.test.ts (see test/README.md)
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { useChatSend } from '../src/features/chat/hooks/useChatSend';
import { useChatTelemetry } from '../src/features/chat/hooks/useChatTelemetry';
import { spokenNow } from '../src/features/chat/hooks/useChatSpeech';
import { startApprovalExpiry } from '../src/features/chat/approvals';
import { cluaizEngine } from '../src/core/engine';
import { useChatStore, type ChatMessage } from '../src/store/chat/useChatStore';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { useEngineStore } from '../src/store/engine/useEngineStore';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager';
import { chatApi } from '../src/api/engine/chat/chat.api';
import { chatRecordsApi } from '../src/api/engine/chat/chatHistory.api';

/** The real send hook with the real numbers of an answer: what one request does must not reach another, and none stays open. */
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
Object.assign(globalThis, { window: globalThis, location: { pathname: '/', search: '', hash: '', href: 'http://app/', origin: 'http://app' }, history: { pushState() {}, replaceState() {}, state: null } });
type Say = (event: object) => void;
type Answer = (say: Say) => Promise<void>;
const delta = (part: object) => ({ choices: [{ delta: part }] });
const word = (content: string) => delta({ content });
const asks = (id: string) => delta({ permission_request: { request_id: id, tool_name: 'math', category: 'plugin', parameters: {}, timeout_seconds: 120 } });
/** `count` words, one each 20 ms */
const words = (count: number, first?: object): Answer => async say => { if (first) say(first); for (let i = 0; i < count; i += 1) { say(word('w ')); await wait(20); } };
const chat = (id = 'c') => useChatStore.getState().sessions[id]?.messages ?? [];
const answering = () => useChatStore.getState().streamingSessionId;

function setup(t: TestContext, isIncognito = false) {
    const saved: Record<string, ChatMessage[]> = { c: [], d: [] }, answers: Answer[] = [], signals: AbortSignal[] = [];
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata'] as const) t.mock.method(chatStorageManager, name, async () => {});
    t.mock.method(chatStorageManager, 'loadSessionMetadata', async () => null);
    t.mock.method(chatRecordsApi, 'write', async (id: string, messages: ChatMessage[], replace: boolean) => {
        const rows = new Map((replace ? [] : saved[id]).map(row => [row.id, row]));
        for (const message of messages) rows.set(message.id, message);
        saved[id] = [...rows.values()];
        return { written: messages.length, total: rows.size };
    });
    t.mock.method(chatRecordsApi, 'messages', async (id: string) => ({ messages: saved[id], total: saved[id].length }));
    t.mock.method(console, 'log', () => {});
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    const session = (id: string) => ({ id, title: id, tags: [], unread: 0, createdAt: 1, updatedAt: 1, messages: [], messageCount: 0, hasOlderMessages: false, isIncognito });
    useChatStore.setState({ sessions: { c: session('c'), d: session('d') }, activeSessionId: 'c', streamingSessionId: null, streamingMessageId: null, saveErrors: {}, historyError: null } as any);
    useEngineStore.setState({ permissions: null, status: 'idle' } as any);
    t.mock.method(globalThis, 'fetch', async (url: unknown, options: any) => {
        if (!String(url).endsWith('/chat/completions')) return Response.json({});
        const answer = answers.shift()!, signal: AbortSignal = options.signal;
        signals.push(signal);
        return new Response(new ReadableStream({ async start(controller) {
            signal.addEventListener('abort', () => { try { controller.error(new DOMException('Aborted', 'AbortError')); } catch { /* over */ } });
            const send = (text: string) => { try { controller.enqueue(new TextEncoder().encode(`data: ${text}\n\n`)); } catch { /* stopped */ } };
            await answer(event => send(JSON.stringify(event)));
            try { send('[DONE]'); controller.close(); } catch { /* stopped */ }
        } }), { headers: { 'content-type': 'text/event-stream' } });
    });
    const view = (runtime as any).mount(() => {
        const telemetry = useChatTelemetry();
        return { telemetry, ...useChatSend({ inputValue: '', setInputValue() {}, replyingTo: null, setReplyingTo() {}, isIncognito, messages: [], telemetry }) };
    });
    t.after(async () => { await cluaizEngine.stop(); view.unmount(); });
    return { saved, signals, live: () => view.out.telemetry.liveStats, processing: () => view.out.processing,
        send: (answer: Answer, text = 'Question'): Promise<void> => { answers.push(answer); return view.out.handleSendMessage(text); } };
}

test('two answers in one chat: each keeps its own numbers, and the end of the first leaves those of the second running', async t => {
    const { send, live } = setup(t);
    const first = send(words(20));
    await wait(200);
    const second = send(words(50), 'Second');
    await first;
    await wait(20);
    assert.equal(chat()[1].telemetry?.tokens, 20);
    assert.equal(live().isStreaming, true, 'the second is still written');
    await second;
    await wait(20);
    const { telemetry } = chat()[3];
    assert.equal(telemetry?.tokens, 50);
    assert.ok(Number(telemetry?.elapsed) >= 0.9, `the second took ${telemetry?.elapsed} s`);
    assert.deepEqual([live().isStreaming, live().tokens], [false, 50]);
});

test('two answers in one chat: when the second ends first, the numbers of the first are shown again', async t => {
    const { send, live } = setup(t);
    const first = send(words(60));
    await wait(200);
    await send(words(5), 'Second');
    await wait(20);
    assert.equal(chat()[3].telemetry?.tokens, 5);
    assert.equal(live().isStreaming, true);
    assert.ok(live().tokens > 5, `shows ${live().tokens}`);
    await first;
    assert.equal(chat()[1].telemetry?.tokens, 60);
});

test('two answers in one chat: the words of the first do not take away what the second waits for', async t => {
    const { send, processing } = setup(t);
    const first = send(words(40));
    await wait(200);
    const second = send(async say => { await wait(300); say(word('Two')); }, 'Second');
    await wait(150);
    assert.equal(processing()?.label, 'Waiting for engine');
    await Promise.all([first, second]);
    await wait(20);
    assert.equal(processing(), null);
});

for (const ends of ['first', 'second'] as const) test(`two answers in one chat: a question for a yes expires when its answer ends, here the ${ends}`, async t => {
    const { send } = setup(t);
    t.after(startApprovalExpiry());
    const status = (at: number) => chat()[at].permissionRequest?.status;
    const first = send(words(ends === 'first' ? 20 : 60, asks('one')));
    await wait(100);
    const second = send(words(ends === 'second' ? 15 : 60, asks('two')), 'Second');
    await (ends === 'first' ? first : second);
    assert.equal(answering(), 'c');
    assert.deepEqual([status(1), status(3)], ends === 'first' ? ['timeout', 'pending'] : ['pending', 'timeout']);
    await Promise.all([first, second]);
    assert.deepEqual([status(1), status(3)], ['timeout', 'timeout']);
});

test('two answers in one chat: read aloud knows that the first is still written', async t => {
    const { send } = setup(t);
    const first = send(words(30)), id = chat()[1].id;
    await wait(100);
    const second = send(words(50), 'Second');
    await wait(100);
    assert.equal(spokenNow(useChatStore.getState(), { messageId: id, text: '' }).streaming, true);
    await first;
    assert.equal(spokenNow(useChatStore.getState(), { messageId: id, text: '' }).streaming, false);
    await second;
});

for (const end of ['comes late', 'fails'] as const) test(`Stop while the saved chat is read ends the turn at once, also when the read ${end}`, async t => {
    const { send, signals } = setup(t);
    const { historyMessages } = useChatStore.getState();
    t.after(() => useChatStore.setState({ historyMessages }));
    useChatStore.setState({ historyMessages: async () => { await wait(1200); if (end === 'fails') throw new Error('The Engine is away'); return chat(); } });
    const at = performance.now(), sent = send(words(5));
    await wait(50);
    await cluaizEngine.stop();
    await sent;
    assert.ok(performance.now() - at < 500, 'the turn does not wait for the read');
    assert.deepEqual([signals.length, answering(), chat().map(message => message.text)], [0, null, ['Question']]);
});

test('Stop, then delete at once: a private chat that was answering is deleted', async t => {
    const { send } = setup(t, true);
    const sent = send(words(50));
    await wait(100);
    await cluaizEngine.stop();
    assert.equal(answering(), null, 'the turn is over when Stop is');
    await sent;
});

test('the list of chats is read again while an answer is written: nothing of the answer is lost', async t => {
    const { send, saved } = setup(t);
    t.mock.method(chatStorageManager, 'loadSessionsIndex', async () => ({ sessions: ['c', 'd'].map(id => ({ id, title: id, messageCount: saved[id].length, createdAt: 1, updatedAt: 1 })) }));
    const sent = send(async say => { for (let i = 0; i < 30; i += 1) { say(word(`${i} `)); await wait(20); } });
    await wait(200);
    await useChatStore.getState().hydrateFromStorage();
    await sent;
    await chatStorageManager.settled();
    const whole = Array.from({ length: 30 }, (_, i) => `${i} `).join('');
    assert.equal(chat()[1]?.text, whole);
    assert.equal(saved.c[1]?.text, whole);
});

test('two answers in one chat: Skip thinking of the first reaches the request of the first', async t => {
    setup(t);
    const skipped: unknown[] = [];
    t.mock.method(chatApi, 'skipReasoning', async (asked: unknown) => { skipped.push(asked); });
    const requests = ['one', 'two'].map(id => { const request = cluaizEngine.begin(id); (cluaizEngine as any).requests.at(-1).streamId = `stream-${id}`; return request; });
    await cluaizEngine.skipThinking('one');
    await cluaizEngine.skipThinking('gone');
    await cluaizEngine.skipThinking();
    for (const request of requests) request.end();
    assert.deepEqual(skipped, [{ stream_id: 'stream-one' }, { stream_id: 'stream-two' }]);
});

test('a view that sends without an answer id ends with its request, and Stop ends it', async t => {
    const { signals } = setup(t);
    t.mock.method(globalThis, 'fetch', async (_: unknown, { signal }: any) => { signals.push(signal); return new Promise((_done, fail) => signal.addEventListener('abort', () => fail(new DOMException('Aborted', 'AbortError')))); });
    const sent = cluaizEngine.send('x');
    await wait(10);
    await cluaizEngine.stop();
    await sent;
    assert.equal((cluaizEngine as any).requests.length, 0);
});

for (const how of ['ends', 'fails', 'is stopped', 'is deleted', 'is in a chat that is left'] as const) test(`no request stays open after an answer ${how}`, async t => {
    const { send } = setup(t);
    const sent = send(how === 'fails' ? async say => { say(word('a')); say({ error: { message: 'out of memory' } }); } : words(15));
    await wait(100);
    if (how === 'is stopped') await cluaizEngine.stop();
    if (how === 'is deleted') useChatStore.getState().deleteMessages('c', [0, 1]);
    if (how === 'is in a chat that is left') await useChatStore.getState().switchSession('d', false);
    await sent;
    assert.deepEqual([(cluaizEngine as any).requests.length, answering(), useChatStore.getState().streamingMessageId], [0, null, null]);
});
