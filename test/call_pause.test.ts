import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { app, devices, mic, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { useChatStore } from '../src/store/chat/useChatStore';

let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); sessionStorage.removeItem('cluaiz_open_call'); });
const open = async () => { const a = app(engine); a.call.onStart(); await a.phase('ready'); return a; };
const say = (a: ReturnType<typeof app>) => { a.call.onTalk!('start'); mic.say(2048); a.call.onTalk!('send'); };
const texts = () => useChatStore.getState().sessions['chat-a'].messages.map(message => message.text);
const call = () => [...engine.calls.values()][0];

test('a pause closes the microphone at once, keeps the call, and takes no talk; resume opens both again', async () => {
    const a = await open();
    assert.equal(mic.open, 1);
    a.call.onPause!();
    assert.equal(mic.open, 0);
    await a.phase('paused');
    await until(() => call().state === 'paused');
    assert.equal(engine.last('voice.pause').reason, 'mute');
    a.call.onTalk!('start');
    assert.equal(a.call.phase, 'paused');
    a.call.onResume!(); a.call.onResume!();
    await a.phase('ready');
    assert.deepEqual([mic.open, call().state, engine.count('voice.resume')], [1, 'listening', 1]);
    engine.turns = [{ said: 'After it', answer: 'Yes' }];
    say(a);
    await until(() => texts().length === 2);
    assert.deepEqual(texts(), ['After it', 'Yes']);
    a.unmount();
    assert.equal(mic.open, 0);
});

test('a pause while the user talks drops the recording; its numbers start again after resume', async () => {
    const a = await open();
    a.call.onTalk!('start');
    mic.say(4096);
    await until(() => engine.count('voice.input'));
    a.call.onPause!();
    await until(() => call().state === 'paused');
    a.call.onResume!();
    await a.phase('ready');
    say(a);
    await until(() => engine.received.length);
    assert.deepEqual(engine.received, [2048]);
    assert.deepEqual([engine.last('voice.input').epoch, a.call.note], [2, null]);
    a.unmount();
});

test('a pause in the middle of an answer: the sound stops, what was written stays, and typing is free', async () => {
    engine.turns = [{ said: 'Tell me', answer: 'One. Two.', deltas: ['One. ', 'Two.'], parts: [8000, 8000], gaps: [0, 500] }];
    const a = await open(), before = speaker.played;
    say(a);
    await a.phase('speaking');
    a.call.onPause!();
    await until(() => call().state === 'paused');
    await a.call.settled();
    assert.equal(a.call.writing(), false);
    assert.equal(speaker.played, before);
    assert.deepEqual(texts(), ['Tell me', 'One. ']);
    assert.equal(a.call.phase, 'paused');
    a.unmount();
});

test('a pause before the words are known leaves nothing waiting', async () => {
    const a = await open();
    say(a);
    await until(() => engine.received.length);
    a.call.onPause!();
    await until(() => call().state === 'paused');
    await a.call.settled();
    assert.equal(a.call.writing(), false);
    a.unmount();
});

test('an unplugged microphone pauses the call and says so; resume without one says what is missing', async () => {
    const a = await open();
    mic.track.onended();
    await a.phase('paused');
    assert.deepEqual([a.call.phase, a.call.note!.title, mic.open], ['paused', 'The microphone was disconnected', 0]);
    await until(() => call().state === 'paused');
    assert.equal(engine.last('voice.pause').reason, 'device_lost');
    const { getUserMedia } = devices;
    devices.getUserMedia = async () => { throw Object.assign(new Error('none'), { name: 'NotFoundError' }); };
    a.call.onResume!();
    await until(() => a.call.note?.title === 'No microphone found');
    assert.deepEqual([a.call.phase, engine.count('voice.resume')], ['paused', 0]);
    devices.getUserMedia = getUserMedia;
    a.call.onResume!();
    await a.phase('ready');
    assert.equal(a.call.note, null);
    a.unmount();
});

test('End works in a pause, also while the call resumes', async () => {
    const a = await open();
    a.call.onPause!();
    await a.phase('paused');
    a.call.onResume!();
    a.call.onEnd();
    await until(() => engine.count('voice.end'));
    await until(() => mic.open === 0);
    await a.phase('ended');
    a.unmount();
});

test('the level is that of the microphone while the user talks, of the answer while it sounds, else 0', async () => {
    engine.turns = [{ said: 'A', answer: 'B', parts: [16_000] }];
    const a = await open();
    assert.equal(a.call.level!(), 0);
    a.call.onTalk!('start');
    await a.phase('listening');
    assert.ok(a.call.level!() > 0);
    mic.say(2048);
    a.call.onTalk!('send');
    await a.phase('thinking');
    assert.equal(a.call.level!(), 0);
    await a.phase('speaking');
    assert.ok(a.call.level!() > 0);
    await a.phase('ready');
    assert.equal(a.call.level!(), 0);
    a.unmount();
});

test('"Call ended" closes by itself; an end with a reason stays', async () => {
    const a = await open();
    a.call.onEnd();
    await a.phase('ended');
    await until(() => a.call.phase === null, 6000);
    a.call.onStart();
    await a.phase('ready');
    engine.close(call());
    await a.phase('ended');
    await new Promise(done => setTimeout(done, 4500));
    assert.deepEqual([a.call.phase, a.call.note!.title], ['ended', 'The Engine closed the call']);
    a.unmount();
});
