// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { app, clock, mic, newWindow, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { TurnDetector, type Heard } from '../src/features/chat/call/turnDetector';
import { LOW } from '../src/services/audio/appSound';
import { useChatStore } from '../src/store/chat/useChatStore';

const MS = 16;
/** Runs `[ms, loudness]` pieces through a detector and tells what it heard, and when (ms). */
const listen = (pieces: [number, number][], answering = false, detector = new TurnDetector()) => {
    const heard: { type: Heard['type']; at: number; samples?: number }[] = [];
    let at = 0;
    for (const [ms, loud] of pieces) for (let left = ms; left > 0; left -= 8) {
        at += 8;
        const samples = Int16Array.from({ length: 8 * MS }, (_, n) => Math.sin(n / 3) * loud * Math.SQRT2 * 0x7fff);
        for (const event of detector.push(samples, answering)) heard.push({ type: event.type, at, samples: event.type === 'begin' ? event.samples.length : undefined });
    }
    return heard;
};
const types = (heard: { type: string }[]) => heard.map(item => item.type);

test('a sentence with short stops is one turn, and it begins before its first sound', () => {
    const heard = listen([[1000, 0.002], [600, 0.1], [400, 0.002], [800, 0.08], [1000, 0.002]]);
    assert.deepEqual(types(heard), ['begin', 'end']);
    assert.ok(heard[0].at <= 1000 + 200, `begin at ${heard[0].at}`);
    assert.ok(heard[0].samples! >= (140 + 280) * MS, 'the sound before it is kept');
    assert.ok(heard[1].at >= 2800 + 700 && heard[1].at <= 2800 + 760, `end at ${heard[1].at}`);
});

test('a click is nothing, a cough is noise, a fan is the room', () => {
    assert.deepEqual(types(listen([[1000, 0.002], [60, 0.3], [1000, 0.002]])), []);
    assert.deepEqual(types(listen([[1000, 0.002], [160, 0.3], [1500, 0.002]])), ['begin', 'noise']);
    assert.deepEqual(types(listen([[4000, 0.01], [600, 0.1], [1000, 0.01]])), ['begin', 'end']);
    assert.deepEqual(types(listen([[8000, 0.01]])), []);
});

test('somebody who talks at once is heard, and a room that gets loud ends the turn', () => {
    assert.deepEqual(types(listen([[900, 0.1], [1000, 0.002]])), ['begin', 'end']);
    assert.deepEqual(types(listen([[1000, 0.002], [600, 0.1], [7000, 0.012]])), ['begin', 'end']);
});

test('over an answer a short word is no interruption, a sentence is one', () => {
    assert.deepEqual(types(listen([[1000, 0.002], [300, 0.1], [1000, 0.002]], true)), ['maybe', 'nothing']);
    const heard = listen([[1000, 0.002], [900, 0.1]], true);
    assert.deepEqual(types(heard), ['maybe', 'begin']);
    assert.ok(heard[1].at <= 1500, `begin at ${heard[1].at}`);
    assert.ok(heard[1].samples! >= (heard[1].at - 1000) * MS, 'nothing said meanwhile is lost');
});

let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); newWindow(); speaker.volume = 1; });
const free = async () => { const a = app(engine, 'chat-a', {}, true); a.call.onStart(); await a.phase('ready'); return a; };
const shown = () => useChatStore.getState().sessions['chat-a'].messages.map(message => message.text);
const quiet = (ms: number) => mic.say(ms * MS, 0), speak = (ms: number) => mic.say(ms * MS, 0.2);

test('the user only talks: no button, the answer is spoken, and the call listens again', async () => {
    const a = await free();
    assert.equal(a.call.onTalk, undefined);
    quiet(500); speak(800);
    await a.phase('listening');
    quiet(800);
    await until(() => engine.received.length);
    assert.ok(engine.received[0] >= 1000 * MS && engine.received[0] <= 2000 * MS, `${engine.received[0]} samples`);
    await a.phase('speaking');
    await a.phase('ready');
    quiet(300); speak(500); quiet(800);
    await until(() => engine.received.length === 2);
    a.unmount();
});

// The microphone and the speaker on one clock: how fast the computer is changes nothing
for (const [when, after] of [['at its first moment', 0], ['at its first sound', 100], ['in its middle', 900]] as const) test(`"hmm" makes the answer quieter for a moment; a sentence stops it (${when})`, async () => {
    engine.turns = [{ said: 'Hello', answer: 'A long one.', parts: [32000, 32000] }];
    const a = await free();
    speaker.speed = 1;
    clock.hold();
    const { stopped } = speaker;
    try {
        quiet(300); speak(600); quiet(800);
        await a.phase('speaking');
        quiet(after);
        speak(200);
        assert.equal(speaker.volume, LOW);
        quiet(400);
        assert.deepEqual([speaker.volume, a.call.phase, engine.count('voice.interrupt')], [1, 'speaking', 0]);
        speak(700);
        // Not a moment later: no more of the answer comes out of the speaker
        assert.ok(speaker.stopped > stopped, 'the sentence stops the sound');
        await a.phase('listening');
        await until(() => engine.count('voice.interrupt') === 1);
        quiet(800);
        await until(() => engine.received.length === 2);
    } finally { clock.release(); speaker.speed = 20; }
    a.unmount();
});

test('going on after a stop before the words are known: both parts are recognised as one, each once', async () => {
    engine.turns = [{ said: 'one', takes: 1000 }, { said: 'two', answer: 'Fine.' }];
    const a = await free();
    quiet(300); speak(600); quiet(800);
    await until(() => engine.received.length === 1);
    speak(600); quiet(800);
    await until(() => engine.received.length === 2);
    // The Engine still has the first part and puts it in front, so the App sends the second one alone
    assert.ok(engine.received[1] < engine.received[0] + 600 * MS, `${engine.received}`);
    assert.equal(engine.recognised[1], engine.received[0] + engine.received[1]);
    assert.equal(engine.last('voice.interrupt').reason, 'speech');
    await until(() => shown().length === 2);
    assert.deepEqual(shown(), ['one two', 'Fine.']);
    a.unmount();
});

test('the call stops listening in the middle of a recording: it is dropped, and the silence after it is not recorded', async () => {
    const a = await free();
    quiet(300); speak(600);
    await a.phase('listening');
    a.props.deaf = true; a.render();
    quiet(1000);
    await a.phase('ready');
    a.props.deaf = false; a.render();
    quiet(62_000);
    await new Promise(done => setTimeout(done, 100));
    assert.deepEqual([engine.received, a.call.phase], [[], 'ready']);
    quiet(200); speak(600); quiet(800);
    await until(() => engine.received.length === 1);
    a.unmount();
});

test('microphone off, or a typed message being answered: nothing is recorded', async () => {
    const a = await free();
    a.props.deaf = true; a.render();
    quiet(200); speak(600); quiet(800);
    a.props.deaf = false; a.render();
    a.call.onPause!();
    await a.phase('paused');
    speak(600); quiet(800);
    assert.equal(engine.count('voice.input'), 0);
    a.call.onResume!();
    await a.phase('ready');
    quiet(200); speak(600); quiet(800);
    await until(() => engine.received.length === 1);
    a.unmount();
});
