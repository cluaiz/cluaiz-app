import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { useChatSend } from '../src/features/chat/hooks/useChatSend';
import { spokenNow } from '../src/features/chat/hooks/useChatSpeech';
import { useChatStore } from '../src/store/chat/useChatStore';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { useEngineStore } from '../src/store/engine/useEngineStore';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager';
import { chatRecordsApi } from '../src/api/engine/chat/chatHistory.api';

/** The real send hook, adapter, SSE reader and store: what of an answer is saved while it is written, and when. */
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
const page = new EventTarget();
Object.assign(globalThis, { window: globalThis, location: { pathname: '/', search: '', hash: '', href: 'http://app/', origin: 'http://app' }, history: { pushState() {}, replaceState() {}, state: null },
    addEventListener: page.addEventListener.bind(page), removeEventListener: page.removeEventListener.bind(page), dispatchEvent: page.dispatchEvent.bind(page) });
interface Save { at: number; text: string; tools: string[]; leaving: boolean }
type Say = (chunk: object) => void;
const words = (text: string) => ({ choices: [{ delta: { content: text } }] });
const call = (id: string) => ({ choices: [{ delta: { tool_calls: [{ id, type: 'function', function: { name: 'math', arguments: '{}' } }] } }] });
const result = (id: string) => ({ choices: [{ delta: { tool_result: { id, name: 'math', status: 'completed', result: '1' } } }] });

/** Sends one message; `answer` is what the Engine writes. Returns every save of the answer. */
function chat(t: TestContext, answer: (say: Say, signal: AbortSignal) => Promise<void | 'broken'>, isIncognito = false) {
    const saves: Save[] = [];
    const note = (leaving: boolean) => async (_: string, message: any) => { if (message.sender === 'assistant') saves.push({ at: performance.now(), text: message.text, tools: (message.toolCalls ?? []).map((tool: any) => tool.status), leaving }); };
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata', 'saveAllMessages'] as const) t.mock.method(chatStorageManager, name, async () => {});
    t.mock.method(chatStorageManager, 'appendMessage', note(false));
    t.mock.method(chatStorageManager, 'appendLeaving', note(true));
    t.mock.method(chatStorageManager, 'loadSessionMetadata', async () => null);
    t.mock.method(chatRecordsApi, 'create', async () => ({ id: 's1', last_seq: 0, title: 'T' }));
    t.mock.method(console, 'log', () => {});
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    useChatStore.setState({ sessions: {}, activeSessionId: null, streamingSessionId: null });
    useEngineStore.setState({ permissions: null });
    t.mock.method(globalThis, 'fetch', async (_url: unknown, options: any) => {
        const encoder = new TextEncoder();
        return new Response(new ReadableStream({ async start(controller) {
            const abort = () => { try { controller.error(new DOMException('Aborted', 'AbortError')); } catch { /* over */ } };
            options?.signal?.addEventListener('abort', abort);
            const say = (chunk: object) => { try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`)); } catch { /* stopped */ } };
            if (await answer(say, options?.signal) === 'broken') { try { controller.error(new Error('The connection broke')); } catch { /* over */ } return; }
            try { controller.enqueue(encoder.encode('data: [DONE]\n\n')); controller.close(); } catch { /* stopped */ }
        } }), { headers: { 'content-type': 'text/event-stream' } });
    });
    let send!: ReturnType<typeof useChatSend>['handleSendMessage'];
    const telemetry = { startStreaming() {}, endStreaming: () => null, recordToken() {}, recordToolExecution() {}, setBreakdown() {}, syncSessionTokens() {} } as any;
    renderToString(React.createElement(() => { send = useChatSend({ inputValue: '', setInputValue() {}, replyingTo: null, setReplyingTo() {}, isIncognito, messages: [], telemetry }).handleSendMessage; return null; }));
    return { saves, done: send('Hi'), text: () => Object.values(useChatStore.getState().sessions)[0].messages.at(-1)!.text };
}

test('words before a long tool are saved at once, and its result soon after it', async t => {
    let asked = 0, given = 0;
    const { saves, done } = chat(t, async say => {
        for (let i = 0; i < 10; i += 1) { say(words('word ')); await wait(20); }
        say(call('a'));
        asked = performance.now();
        await wait(600);
        say(result('a'));
        given = performance.now();
        await wait(2600);
        say(words('end'));
    });
    await done;
    assert.equal(saves[0].text, 'word '.repeat(10));
    assert.ok(saves[0].at - asked < 300, `${saves[0].at - asked} ms after the tool began`);
    assert.ok(saves[1].at - given < 2300 && saves[1].tools[0] === 'completed', JSON.stringify(saves));
    assert.equal(saves.at(-1)!.text, `${'word '.repeat(10)}end`);
});

test('words before a pause are saved within two seconds, and a steady answer is saved once in two seconds', async t => {
    let said = 0;
    const { saves, done } = chat(t, async say => {
        say(words('Alone. '));
        said = performance.now();
        await wait(2600);
        for (let i = 0; i < 100; i += 1) { say(words('w ')); await wait(25); }
    });
    await done;
    assert.equal(saves[0].text, 'Alone. ');
    assert.ok(saves[0].at - said < 2300, `${saves[0].at - said} ms after the word`);
    const written = saves.filter(save => !save.text.endsWith('w '.repeat(100)));
    assert.ok(written.length >= 2 && written.length <= 3, JSON.stringify(saves.map(save => [Math.round(save.at), save.text.length])));
});

for (const how of ['ends', 'breaks', 'is stopped'] as const) test(`after an answer that ${how} no late save comes, and the last one is the whole text`, async t => {
    const { saves, done, text } = chat(t, async (say, signal) => {
        say(words('One '));
        await wait(300);
        say(words('two'));
        if (how === 'is stopped') { await wait(300); const { cluaizEngine } = await import('../src/core/engine'); void cluaizEngine.stop(); await wait(100); }
        if (how === 'breaks') { await wait(100); return 'broken'; }
    });
    await done;
    const count = saves.length, last = saves.at(-1)!;
    assert.ok(text().startsWith('One two'));
    assert.equal(last.text, text());
    window.dispatchEvent(new Event('pagehide'));
    await wait(2400);
    assert.equal(saves.length, count, JSON.stringify(saves));
});

test('a page that closes saves what is written, without waiting for the queue', async t => {
    const { saves, done } = chat(t, async say => { say(words('Half ')); await wait(30); say(words('written')); await wait(400); });
    await wait(200);
    window.dispatchEvent(new Event('pagehide'));
    assert.deepEqual(saves.map(save => [save.text, save.leaving]), [['Half written', true]]);
    await done;
});

test('a private chat is never saved', async t => {
    const { saves, done } = chat(t, async say => { say(words('Secret ')); say(call('a')); await wait(2300); say(result('a')); say(words('words')); }, true);
    await wait(500);
    window.dispatchEvent(new Event('pagehide'));
    await done;
    assert.deepEqual(saves, []);
});

test('the leaving save goes out with keepalive while it is short enough for a browser', async t => {
    const sent: any[] = [];
    t.mock.method(chatRecordsApi, 'write', async (...args: any[]) => { sent.push(args[4]); return { written: 1, total: 1 }; });
    const row = (text: string) => ({ id: 'm', sender: 'assistant', text, date: 1, time: '' }) as any;
    await chatStorageManager.appendLeaving('s1', row('short'));
    await chatStorageManager.appendLeaving('s1', row('ह'.repeat(25_000)));
    await chatStorageManager.appendMessage('s1', row('usual'));
    assert.deepEqual(sent, [{ keepalive: true }, undefined, undefined]);
});

test('read aloud follows the answer while it is written, and its end', () => {
    const row = (id: string, text: string) => ({ id, sender: 'assistant', text });
    const state = (text: string, streamingSessionId: string | null) => ({ streamingSessionId, sessions: { a: { id: 'a', messages: [row('old', 'Old.'), row('m', text)] }, b: { id: 'b', messages: [] } } }) as any;
    const target = { messageId: 'm', text: 'First', streaming: true };
    assert.deepEqual(spokenNow(state('First words. More', 'a'), target), { messageId: 'm', text: 'First words. More', streaming: true });
    assert.deepEqual(spokenNow(state('First words. More words.', null), target), { messageId: 'm', text: 'First words. More words.', streaming: false });
    // A spoken row behind the answer does not end it
    const behind = { ...state('x', 'a'), streamingMessageId: 'm' };
    behind.sessions.a.messages.push(row('voice-1', 'Spoken.'));
    assert.deepEqual([spokenNow(behind, target).streaming, spokenNow(behind, { messageId: 'voice-1', text: 'Spoken.' }).streaming], [true, false]);
    // An older message is whole although the chat is answering, and a chat of an extension is not in the store
    assert.equal(spokenNow(state('x', 'a'), { messageId: 'old', text: 'Old.' }).streaming, false);
    assert.deepEqual(spokenNow(state('x', 'a'), { messageId: 'else', text: 'Its words', streaming: true }), { messageId: 'else', text: 'Its words', streaming: true });
});
