// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { app, devices, leavePage, mic, newWindow, until } from './helpers/callHarness';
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

const nap = (ms: number) => new Promise(done => setTimeout(done, ms));
/** `voice.start` does its work at once, and its answer needs this long. */
const slowStart = (ms: number) => { const reply = engine.reply.bind(engine); engine.reply = async body => { const answer = await reply(body); if (body.method === 'voice.start') await nap(ms); return answer; }; };

test('End while the call is opened, then Call again: the second one opens when the first one is gone', async () => {
    slowStart(300);
    const a = app(engine);
    a.call.onStart();
    await until(() => engine.count('voice.start') === 1);
    a.call.onEnd();
    await a.phase(null);
    a.call.onStart();
    await until(() => a.call.phase === 'ready' || a.call.phase === 'blocked');
    assert.deepEqual([a.call.phase, a.call.note, engine.calls.size, mic.open], ['ready', null, 1, 1]);
    // The texts of the open call come into the chat, not those of the one that was left
    a.unmount();
    await until(() => engine.calls.size === 0);
});

test('End and Call again at once: the open call is over in the Engine before the next one begins', async () => {
    const reply = engine.reply.bind(engine);
    engine.reply = async body => { if (body.method === 'voice.end') await nap(200); return reply(body); };
    const a = app(engine);
    a.call.onStart();
    await a.phase('ready');
    a.call.onEnd();
    await a.phase('ended');
    a.call.onStart();
    await until(() => a.call.phase === 'ready' || a.call.phase === 'blocked');
    assert.deepEqual([a.call.phase, engine.count('voice.start')], ['ready', 2]);
    a.unmount();
});

test('the App cannot ask whether agents work here: no call opens without the chosen approval mode', async () => {
    engine.agents = true;
    const reply = engine.reply.bind(engine);
    let fails = true;
    engine.reply = async body => { if (fails && body.method === 'rpc.discover' && body.params?.group === 'work') throw new TypeError('Failed to fetch'); return reply(body); };
    const a = app(engine);
    a.props.approvalMode = 'strict'; a.render();
    a.call.onStart();
    await until(() => a.call.phase === 'blocked' || a.call.phase === 'ready', 5000);
    assert.deepEqual([a.call.phase, engine.count('voice.start'), mic.open, a.call.note?.action?.label], ['blocked', 0, 0, 'Try again']);
    fails = false;
    a.call.note!.action!.onSelect();
    await a.phase('ready');
    assert.equal(engine.last('voice.start').settings.approval_mode, 'strict');
    a.unmount();
});

test('the approval mode is changed while the call is opened: the call begins with the new one', async () => {
    engine.agents = true;
    const reply = engine.reply.bind(engine);
    let go = () => {};
    engine.reply = async body => { if (body.method === 'voice.end') await new Promise<void>(done => { go = done; }); return reply(body); };
    const a = app(engine);
    a.props.approvalMode = 'full_access'; a.render();
    a.call.onStart();
    await a.phase('ready');
    a.call.onEnd();
    await a.phase('ended');
    a.call.onStart();
    await until(() => engine.count('rpc.discover') >= 2 && a.call.phase === 'starting');
    await nap(50);
    a.props.approvalMode = 'strict'; a.render();
    go();
    await a.phase('ready');
    assert.deepEqual([engine.count('voice.start'), engine.last('voice.start').settings.approval_mode, a.told], [2, 'strict', []]);
    go = () => {};
    a.unmount();
});

test('an Engine without agents gets no approval mode, and a call opens', async () => {
    const a = app(engine);
    a.props.approvalMode = 'strict'; a.render();
    a.call.onStart();
    await a.phase('ready');
    assert.ok(!('approval_mode' in engine.last('voice.start').settings));
    a.props.approvalMode = 'full_access'; a.render();
    assert.deepEqual(a.told, []);
    a.unmount();
});

test('another approval mode during a call: the user is told that it counts from the next call', async () => {
    engine.agents = true;
    const a = app(engine);
    a.props.approvalMode = 'full_access'; a.render();
    a.call.onStart();
    await a.phase('ready');
    assert.equal(a.told.length, 0);
    a.props.approvalMode = 'strict'; a.render();
    assert.equal(a.told.length, 1);
    assert.match(a.told[0], /keep the approval mode it began with/);
    a.props.approvalMode = 'full_access'; a.render();
    assert.equal(a.told.length, 1);
    a.call.onEnd();
    await a.phase('ended');
    a.props.approvalMode = 'strict'; a.render();
    assert.equal(a.told.length, 1);
    a.unmount();
});

test('the microphone goes away while it is opened: the call does not begin deaf', async () => {
    const get = devices.getUserMedia;
    devices.getUserMedia = async () => { const stream = await get(); stream.getTracks()[0].readyState = 'ended'; return stream; };
    const a = app(engine);
    try {
        a.call.onStart();
        await until(() => a.call.phase === 'blocked' || a.call.phase === 'ready');
        assert.deepEqual([a.call.phase, a.call.note?.title, engine.count('voice.start')], ['blocked', 'No microphone found', 0]);
    } finally { devices.getUserMedia = get; }
    a.unmount();
});

/** What `voice.start` answers with an installed model and `serving.slots` 1 (`api/src/voice/policy.rs`). */
const ONE_SLOT = { reason: 'needs_2_slots', message: 'Background work needs 2 slots, so the call can go on while it runs. Set serving.slots to 2 or more' };

test('a call that can start no agents says so and what they need, again after a turn, and then no more', async () => {
    engine.noJobs = ONE_SLOT;
    const a = app(engine);
    a.call.onStart();
    await a.phase('ready');
    assert.deepEqual([a.call.note?.title, a.call.note?.failed], ['This call cannot start agents', undefined]);
    assert.match(a.call.note!.hint!, /2 chat slots.*settings/);
    // Said in the user's words: no name of a field
    assert.doesNotMatch(`${a.call.note!.title} ${a.call.note!.hint}`, /serving|_|background/i);
    a.call.onPause!();
    await a.phase('paused');
    assert.equal(a.call.note, null, 'nothing but the microphone counts then');
    a.call.onResume!();
    await a.phase('ready');
    assert.equal(a.call.note?.title, 'This call cannot start agents');
    await new Promise(done => setTimeout(done, 8200));
    assert.equal(a.call.note, null);
    assert.equal(engine.asked.filter(item => /config|settings/.test(item.method)).length, 0, 'no setting is changed');
    a.unmount();
});

test('another reason is shown as the Engine said it; an Engine that tells nothing is quiet', async () => {
    engine.noJobs = { reason: 'agents_off', message: 'Agents are switched off here' };
    const told = app(engine);
    told.call.onStart();
    await told.phase('ready');
    assert.equal(told.call.note?.hint, 'Agents are switched off here');
    told.unmount();
    await until(() => engine.calls.size === 0);
    engine.noJobs = null;
    const quiet = app(engine);
    quiet.call.onStart();
    await quiet.phase('ready');
    assert.equal(quiet.call.note, null);
    quiet.unmount();
});

test('a call about something gets that at its start, as it is then, and it is in no chat', async () => {
    let about = 'before';
    const a = app(engine, 'chat-a', { instruction: () => about });
    about = 'The visitor asks for Pune';
    a.call.onStart();
    await a.phase('ready');
    assert.equal(engine.last('voice.start').settings.spoken_instruction, 'The visitor asks for Pune');
    assert.ok(!JSON.stringify(engine.asked.filter(one => one.method.startsWith('sessions.'))).includes('Pune'));
    a.unmount();
});
