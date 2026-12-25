import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { app, mic, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';

/** What the strip shows, and what its buttons do, when the Engine does not answer for a while. */
let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); sessionStorage.removeItem('cluaiz_open_call'); speaker.speed = 20; });
const nap = (ms: number) => new Promise(done => setTimeout(done, ms));
const open = async () => { const a = app(engine); a.call.onStart(); await a.phase('ready'); return a; };
const say = (a: ReturnType<typeof app>) => { a.call.onTalk!('start'); mic.say(2048); a.call.onTalk!('send'); };
const call = () => [...engine.calls.values()][0];
/** The user can talk and is heard. */
const answers = async (a: ReturnType<typeof app>) => {
    const before = engine.received.length;
    assert.equal(mic.open, 1);
    say(a);
    await until(() => engine.received.length > before);
    await a.phase('ready');
};

for (const out of [100, 400, 1000, 1600, 2500]) test(`the Engine is away for ${out} ms while the user talks: the call is ready again, not paused`, async () => {
    const a = await open();
    a.call.onTalk!('start');
    mic.say(4096);
    await until(() => engine.count('voice.input'));
    engine.down = true;
    await nap(out);
    engine.down = false;
    if (out > 300) await a.phase('lost');
    else a.call.onTalk!('cancel');
    await a.phase('ready').catch(() => assert.fail(`shows ${a.call.phase}, the Engine is ${call().state}`));
    await until(() => call().state === 'listening');
    await nap(100);
    assert.equal(a.call.phase, 'ready');
    await answers(a);
    a.unmount();
});

for (const when of ['before', 'after']) test(`Mute ${when} the strip says "lost": the microphone is off after it, and Resume opens it`, async () => {
    const a = await open();
    engine.down = true;
    if (when === 'after') await a.phase('lost');
    a.call.onPause!();
    await a.phase('lost');
    engine.down = false;
    await a.phase('paused');
    assert.deepEqual([a.call.phase, a.call.muted, mic.open, call().state], ['paused', true, 0, 'listening']);
    a.call.onResume!();
    await a.phase('ready');
    await answers(a);
    a.unmount();
});

test('a lost microphone is still named after an outage', async () => {
    const a = await open();
    mic.track.onended();
    await a.phase('paused');
    engine.down = true;
    await a.phase('lost');
    engine.down = false;
    await a.phase('paused');
    assert.equal(a.call.note?.title, 'The microphone was disconnected');
    a.unmount();
});

test('Resume works whenever the strip shows a pause', async () => {
    const a = await open();
    engine.down = true;
    a.call.onPause!();
    a.call.onResume!();
    await a.phase('lost');
    engine.down = false;
    await until(() => ['paused', 'ready'].includes(a.call.phase!));
    if (a.call.phase === 'paused') a.call.onResume!();
    await a.phase('ready');
    await until(() => call().state === 'listening');
    await answers(a);
    a.unmount();
});

test('a silent call is no longer "lost" soon after the Engine is back', async () => {
    const a = await open();
    engine.down = true;
    await a.phase('lost');
    engine.down = false;
    const back = Date.now();
    await a.phase('ready');
    assert.ok(Date.now() - back < 2500);
    a.unmount();
});

test('the end of a turn that was among the missed events: the call listens again', async () => {
    engine.turns = [{ said: 'Q', answer: 'A', textOnly: { reason: 'too_long' } }];
    const a = await open(), reply = engine.reply.bind(engine);
    let missed = false;
    engine.reply = async body => {
        if (body.method !== 'voice.events' || missed || !engine.received.length) return reply(body);
        missed = true;
        await until(() => call().turn === null);
        call().events = [];
        return reply(body);
    };
    say(a);
    await a.phase('transcribing');
    await a.phase('ready');
    assert.equal(missed, true);
    await answers(a);
    a.unmount();
});

test('while the Engine stops a turn it is not asked again and again', async () => {
    speaker.speed = 1;
    engine.turns = [{ said: 'Q', answer: 'A', parts: Array(20).fill(8000), gaps: Array(20).fill(5) }];
    const a = await open(), reply = engine.reply.bind(engine);
    say(a);
    await a.phase('speaking');
    engine.reply = async body => { if (body.method === 'voice.interrupt') await nap(400); return reply(body); };
    const before = engine.count('voice.events');
    a.call.onStopTurn!();
    await until(() => call().state === 'listening');
    const asked = engine.count('voice.events') - before;
    assert.ok(asked < 10, `${asked} requests in 400 ms`);
    a.unmount();
});

test('a pause for a lost microphone that reaches the Engine late: the answer that comes meanwhile is not heard', async () => {
    engine.turns = [{ said: 'Q', answer: 'A', parts: [320, 320], takes: 20 }];
    const a = await open(), reply = engine.reply.bind(engine), before = speaker.played;
    engine.reply = async body => { if (body.method === 'voice.pause') await nap(400); return reply(body); };
    say(a);
    await until(() => engine.received.length);
    mic.track.onended();
    await until(() => call().audio.length);
    await until(() => call().state === 'paused');
    assert.deepEqual([speaker.played - before, a.call.phase], [0, 'paused']);
    a.unmount();
});
