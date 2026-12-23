// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { mic, newWindow, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { ChatWorkspace } from '../src/features/chat/components/ChatWorkspace';
import { useChatStore } from '../src/store/chat/useChatStore';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { useEngineStore } from '../src/store/engine/useEngineStore';

/**
 * The real ChatWorkspace, with the Send of its text field and the Retry of its messages, while the words of a stopped
 * call are on the way to the chat. The hook runtime draws nothing: what it would draw is read from the elements.
 */
const element = (type: unknown, props: object) => ({ type, props });
Object.assign((runtime as any).default, { jsx: element, jsxs: element, createElement: element });
const find = (node: any, has: (props: any) => boolean): any => {
    if (Array.isArray(node)) { for (const child of node) { const hit = find(child, has); if (hit) return hit; } return null; }
    if (!node?.props) return null;
    return has(node.props) ? node.props : find(Object.values(node.props).filter(value => value && typeof value === 'object'), has);
};
Object.assign(globalThis, { document: Object.assign(new EventTarget(), { body: { style: {} }, querySelector: () => null }) });
const nap = (ms: number) => new Promise(done => setTimeout(done, ms));
const message = (id: string, sender: string, text: string, more = {}) => ({ id, sender, text, date: 1, time: '', ...more }) as any;
const A = () => [message('a1', 'user', 'A question'), message('a2', 'assistant', 'Request failed: x', { finishReason: 'error' })];
const B = () => [message('b1', 'user', 'B question'), message('b2', 'assistant', 'B good answer')];
const texts = (id: string) => useChatStore.getState().sessions[id].messages.map(item => item.text);
const saved = (id: string) => engine.view(id).map(item => item.text);

let engine: FakeVoiceEngine, view: any, field = '';
beforeEach(() => {
    newWindow();
    speaker.speed = 20;
    field = '';
    engine = new FakeVoiceEngine();
    globalThis.fetch = engine.fetch as typeof fetch;
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    useEngineStore.setState({ permissions: { chat_models: { text: 'chat' }, stt_models: { audio: 'stt' }, tts_models: { audio: 'tts' } }, initEngineSettings: async () => {} } as any);
    for (const [id, rows] of [['chat-a', A()], ['chat-b', B()]] as const) {
        engine.logs.set(id, []);
        for (const row of rows) engine.log(id, 'app.message', { msg_id: row.id, message: row });
    }
    const session = (id: string, messages: any[]) => ({ id, title: id, messages, hasOlderMessages: false });
    useChatStore.setState({ activeSessionId: 'chat-a', streamingSessionId: null, sessions: { 'chat-a': session('chat-a', A()), 'chat-b': session('chat-b', B()) } } as any);
    view = (runtime as any).mount(() => (ChatWorkspace as any)({}));
    chat().composerRef.current = { getText: () => field, setText: (text: string) => { field = text; }, clear: () => { field = ''; } };
});
afterEach(() => { chat().call.onEnd(); view.unmount(); });
const chat = () => find(view.out, props => 'onSend' in props && 'messages' in props);
const phase = (wanted: string) => until(() => chat().call.phase === wanted);
/** A spoken turn that was stopped while the chat model loads: its words come into the chat `loads` ms later. */
const stopped = async (loads: number) => {
    engine.turns = [{ said: 'Spoken', answer: 'Aloud', loads }];
    chat().call.onStart();
    await phase('ready');
    chat().call.onTalk('start');
    mic.say(2048);
    chat().call.onTalk('send');
    await phase('thinking');
    chat().call.onStopTurn();
    await phase('ready');
};
const go = { send: () => { field = 'Typed in A'; return chat().onSend(field, { attachments: [], files: [], skills: [] }); }, retry: () => chat().messages.at(-1).onRetry() };

for (const what of ['send', 'retry'] as const) test(`${what} waits in chat A and the user opens chat B: B stays as it is, and nothing is lost`, async () => {
    await stopped(2500);
    const going = go[what]();
    await nap(300);
    if (what === 'send') field = '';
    useChatStore.setState({ activeSessionId: 'chat-b' });
    const result = await Promise.race([going, nap(5000).then(() => 'still waiting')]);
    if (what === 'send') assert.deepEqual([result, field], [false, 'Typed in A']);
    await nap(3000);
    assert.deepEqual([texts('chat-b'), saved('chat-b')], [['B question', 'B good answer'], ['B question', 'B good answer']]);
    assert.deepEqual([texts('chat-a').slice(0, 2), saved('chat-a').slice(0, 2)], [['A question', 'Request failed: x'], ['A question', 'Request failed: x']]);
    assert.equal(engine.asked.filter(item => /delete/.test(item.method)).length, 0);
});

for (const what of ['send', 'retry'] as const) test(`${what} waits in chat A and the user stays: it goes out once, behind the spoken words`, async () => {
    await stopped(1200);
    const first = go[what]();
    await nap(100);
    void go[what]();
    await first;
    await nap(300);
    const rows = texts('chat-a'), asked = what === 'send' ? 'Typed in A' : 'A question';
    assert.equal(rows.filter(text => text === asked).length, 1);
    assert.ok(rows.indexOf('Spoken') >= 0 && rows.indexOf('Spoken') < rows.indexOf(asked), rows.join(' | '));
});

test('a chat without a spoken turn does not wait for the words of another one', async () => {
    await stopped(4000);
    useChatStore.setState({ activeSessionId: 'chat-b' });
    await nap(100);
    const from = Date.now();
    await go.send();
    assert.ok(Date.now() - from < 1000);
    assert.ok(texts('chat-b').includes('Typed in A'));
});

test('the user talks again while a message waits: it is not sent into the turn, and the text stays', async () => {
    await stopped(1200);
    const going = go.send();
    await nap(200);
    chat().call.onTalk('start');
    await phase('listening');
    assert.equal(await going, false);
    assert.equal(field, 'Typed in A');
    assert.ok(!texts('chat-a').includes('Typed in A'));
    chat().call.onTalk('cancel');
});

test('Retry while another chat is answering deletes nothing', async () => {
    useChatStore.setState({ streamingSessionId: 'chat-b' });
    await nap(20);
    await go.retry();
    assert.deepEqual(texts('chat-a'), ['A question', 'Request failed: x']);
});
