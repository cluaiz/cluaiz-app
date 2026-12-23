// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { app, leavePage, mic, newWindow, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { useChatStore } from '../src/store/chat/useChatStore';

let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); newWindow(); });

test('a call opens on the chat with the chosen models, and End frees it at once', async () => {
    const a = app(engine);
    a.call.onStart();
    await a.phase('ready');
    const start = engine.last('voice.start');
    assert.deepEqual([start.version, start.session_id, start.settings], [1, 'chat-a', { chat: 'chat', stt: 'stt', tts: 'tts', voice: 'default', language: 'en-IN' }]);
    assert.ok(a.call.connectedAt);
    a.call.onEnd();
    await a.phase('ended');
    await until(() => engine.calls.size === 0);
    assert.equal(mic.open, 0);
    a.call.onClose();
    await a.phase(null);
});

test('a new chat gets its session from the call, and the call stays open in it', async () => {
    const a = app(engine, null);
    a.call.onStart();
    await until(() => useChatStore.getState().activeSessionId);
    a.props.chatId = useChatStore.getState().activeSessionId;
    a.render();
    await a.phase('ready');
    assert.equal(engine.last('voice.start').session_id, a.props.chatId);
    assert.equal(engine.count('sessions.create'), 1);
    a.unmount();
});

test('a lost answer to voice.start returns the same call, not a second one', async () => {
    engine.lose['voice.start'] = 1;
    const a = app(engine);
    a.call.onStart();
    await a.phase('ready');
    assert.equal(engine.count('voice.start'), 2);
    assert.equal(engine.calls.size, 1);
    a.unmount();
    await until(() => engine.calls.size === 0);
});

test('an open call is followed all the time, which keeps its lease', async () => {
    engine.leaseMs = 80;
    const a = app(engine);
    a.call.onStart();
    await a.phase('ready');
    await until(() => engine.count('voice.events') > 0);
    const call = [...engine.calls.values()][0];
    assert.equal(engine.last('voice.events').wait_ms, 15_000);
    // The lease ran out in the Engine: the App says so and shows no call any more
    call.expires = 0;
    await a.phase('ended');
    assert.equal(a.call.note?.title, 'The Engine closed the call');
    a.unmount();
});

test('an Engine that stops answering is shown as lost, and the same call goes on', async () => {
    const a = app(engine);
    a.call.onStart();
    await a.phase('ready');
    await until(() => engine.count('voice.events') > 0);
    engine.down = true;
    for (const call of engine.calls.values()) for (const go of call.waiting) go();
    (engine as any).push([...engine.calls.values()][0], 'voice.listen');
    await a.phase('lost');
    engine.down = false;
    await a.phase('ready');
    assert.equal(engine.count('voice.start'), 1);
    a.unmount();
});

test('after a reload the same window takes its call over; another window is asked first', async () => {
    const first = app(engine);
    first.call.onStart();
    await first.phase('ready');
    const old = [...engine.calls.keys()][0];
    // The page closes while its last request does not reach the Engine; the window's storage is still there
    engine.down = true;
    leavePage();
    engine.down = false;
    assert.ok(engine.calls.has(old));
    const reloaded = app(engine);
    reloaded.call.onStart();
    await reloaded.phase('ready');
    assert.ok(!engine.calls.has(old));
    assert.equal(engine.asked.filter(item => item.method === 'voice.end' && item.params.call_id === old).length, 1);

    // A duplicated window has a copy of the storage
    const second = app(engine);
    second.call.onStart();
    await second.phase('blocked');
    assert.equal(second.call.note?.title, 'This chat has a call in another window');
    assert.equal(reloaded.call.phase, 'ready');
    second.call.note!.action!.onSelect();
    await second.phase('ready');
    await reloaded.phase('ended');
    assert.match(reloaded.call.note!.hint!, /another window/);
    second.unmount();
});

test('a page that was closed cleanly and opened again asks before it takes the call of another window', async () => {
    const first = app(engine);
    first.call.onStart();
    await first.phase('ready');
    leavePage();
    await until(() => engine.calls.size === 0);
    const kept = sessionStorage;
    newWindow();
    const other = app(engine);
    other.call.onStart();
    await other.phase('ready');
    Object.assign(globalThis, { sessionStorage: kept });
    const again = app(engine);
    again.call.onStart();
    await again.phase('blocked');
    assert.deepEqual([again.call.note?.title, other.call.phase], ['This chat has a call in another window', 'ready']);
    for (const window of [first, other, again]) window.unmount();
});

test('another chat, leaving the screen and closing the page end the call in the Engine', async () => {
    for (const leave of [(a: ReturnType<typeof app>) => { a.props.chatId = 'chat-b'; a.render(); }, (a: ReturnType<typeof app>) => a.unmount(), leavePage]) {
        const a = app(engine);
        a.call.onStart();
        await a.phase('ready');
        leave(a);
        await until(() => engine.calls.size === 0);
        a.unmount();
    }
});

test('a call that the Engine opens after the user left is ended, and nothing is shown', async () => {
    const a = app(engine);
    a.call.onStart();
    await until(() => engine.count('rpc.discover'));
    const reply = engine.reply.bind(engine);
    engine.reply = async body => { const value = await reply(body); if (body.method === 'voice.start') { a.call.onEnd(); await new Promise(done => setTimeout(done, 20)); } return value; };
    await until(() => engine.count('voice.end'));
    assert.equal(engine.calls.size, 0);
    assert.equal(a.call.phase, null);
    a.unmount();
});

test('a refused start says what to do', async () => {
    engine.models = ['stt', 'chat'];
    const a = app(engine);
    a.call.onStart();
    await a.phase('blocked');
    assert.equal(a.call.note?.title, 'The text-to-speech model is not installed');
    assert.equal(a.call.note?.action?.label, 'Open models');
    assert.equal(mic.open, 0);
    a.unmount();
});
