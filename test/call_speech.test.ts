// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { app, clock, mic, newWindow, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { speechWorker, useSpeechWorker } from './helpers/fakeSpeechWorker';
import { at, join, mix, noises, quietRoom, sentences, spoken, words } from './helpers/roomSounds';
import { SpeechCheck } from '../src/features/chat/call/speechCheck';
import { TurnDetector } from '../src/features/chat/call/turnDetector';
import { appSound } from '../src/services/audio/appSound';
import { useChatStore } from '../src/store/chat/useChatStore';

/** A call with the speech check: the App's real network and weights, and real sounds in the microphone. */
let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); newWindow(); useSpeechWorker(); Object.assign(speaker, { volume: 1, speed: 20 }); });
/** The microphone here is faster than the clock: what the App played in the test before must first be gone from the room. */
const free = async () => { await until(() => !appSound.now()); const a = app(engine, 'chat-a', {}, true); a.call.onStart(); await a.phase('ready'); return a; };
const shown = () => useChatStore.getState().sessions['chat-a'].messages.map(message => message.text);
const say = (name: string, loud = 0.1) => join(quietRoom(300), at(loud, spoken(name)), quietRoom(1000));
/** The user asks something, and the Engine has the whole question. */
const ask = async () => { await mic.hear(say('en-question')); await until(() => engine.received.length === 1); };

/** Which of these sounds the App sends to the Engine when nobody is answered. */
const taken = async (names: string[], loud: number) => {
    const a = await free(), sent: string[] = [];
    for (const name of names) {
        const before = engine.count('voice.input');
        await mic.hear(join(quietRoom(600), at(loud, noises[name]()), quietRoom(1200)));
        if (engine.count('voice.input') > before) sent.push(name);
        await a.phase('ready');
    }
    a.unmount();
    return sent;
};
const tones = ['hum of a wire', 'music without words', 'a phone that rings'], others = Object.keys(noises).filter(name => !tones.includes(name));

for (const loud of [0.03, 0.1, 0.25]) test(`noises of ${loud} are not sent: typing, claps, a door, a chair, a fan, a room that is turned up`, async () => {
    assert.deepEqual(await taken(others, loud), []);
    assert.deepEqual(shown(), []);
});

test('a clean tone can pass for a voice while nobody is answered: known, and less often than without the check', async context => {
    let withCheck = 0, without = 0;
    for (const loud of [0.03, 0.1, 0.25]) withCheck += (await taken(tones, loud)).length;
    speechWorker.fails = 'no worker';
    const { warn } = console;
    console.warn = () => {};
    try { for (const loud of [0.03, 0.1, 0.25]) without += (await taken(tones, loud)).length; } finally { console.warn = warn; }
    context.diagnostic(`${withCheck} of 9 with the check, ${without} of 9 without it`);
    assert.ok(withCheck < without, `${withCheck} with the check, ${without} without it`);
});

test('a noise while the answer is made: it is not stopped, and it is heard', async () => {
    for (const [name, sound] of Object.entries(noises)) {
        engine = new FakeVoiceEngine();
        engine.turns = [{ said: 'What is on my list?', answer: 'Two things.', loads: 700, parts: [4800] }];
        const a = await free(), { played } = speaker;
        await ask();
        await mic.hear(at(0.15, sound()));
        await until(() => speaker.played > played);
        await a.phase('ready');
        assert.deepEqual([engine.count('voice.interrupt'), engine.count('voice.pause'), engine.received.length], [0, 0, 1], name);
        await until(() => shown().length === 2);
        assert.deepEqual(shown(), ['What is on my list?', 'Two things.'], name);
        a.unmount();
    }
});

test('a noise while the answer is heard: it goes on, and is not made quieter', async () => {
    for (const [name, sound] of Object.entries(noises)) {
        engine = new FakeVoiceEngine();
        engine.turns = [{ said: 'What is on my list?', answer: 'Two things.', parts: [32_000, 32_000, 32_000, 32_000] }];
        const a = await free(), { stopped } = speaker;
        speaker.speed = 1;
        clock.hold();
        try {
            await ask();
            await a.phase('speaking');
            let quietest = 1;
            const noise = at(0.15, sound());
            for (let from = 0; from < noise.length; from += 1600) { await mic.hear(noise.subarray(from, from + 1600)); quietest = Math.min(quietest, speaker.volume); }
            assert.deepEqual([a.call.phase, engine.count('voice.interrupt'), speaker.stopped - stopped, quietest], ['speaking', 0, 0, 1], name);
        } finally { clock.release(); speaker.speed = 20; }
        a.unmount();
    }
});

test('a short "yes" or "haan" is a turn, also a quiet one, with its first sound', async () => {
    for (const name of words) for (const loud of [0.1, 0.03]) {
        engine = new FakeVoiceEngine();
        const a = await free();
        await mic.hear(say(name, loud));
        await until(() => engine.received.length === 1).catch(() => assert.fail(`${name} at ${loud} was not heard`));
        assert.ok(engine.received[0] >= spoken(name).length, `${name}: ${engine.received[0]} of ${spoken(name).length} samples`);
        a.unmount();
    }
});

test('a sentence over an answer stops it, and nothing of the sentence is lost', async () => {
    for (const name of sentences) {
        engine = new FakeVoiceEngine();
        engine.turns = [{ said: 'One?', answer: 'A long one.', parts: [32_000, 32_000, 32_000, 32_000] }];
        const a = await free(), { stopped } = speaker;
        speaker.speed = 1;
        clock.hold();
        try {
            await ask();
            await a.phase('speaking');
            await mic.hear(say(name));
            await until(() => engine.received.length === 2).catch(() => assert.fail(`${name} was not heard`));
            assert.ok(speaker.stopped > stopped);
            assert.equal(engine.last('voice.interrupt').reason, 'speech');
            assert.ok(engine.received[1] >= spoken(name).length, `${name}: ${engine.received[1]} of ${spoken(name).length} samples`);
        } finally { clock.release(); speaker.speed = 20; }
        a.unmount();
    }
});

test('a sentence is heard in the noise of a fan, and the turn ends although the fan goes on', async () => {
    const a = await free(), fan = at(0.03, noises['a fan that starts']().subarray(16_000));
    await mic.hear(mix(join(quietRoom(4000, 0), at(0.15, spoken('hi-sentence')), quietRoom(2500, 0)), fan));
    await until(() => engine.received.length === 1);
    a.unmount();
});

test('what is said while the model is loaded is not lost', async () => {
    const a = await free();
    // Without a pause for the page: everything is there before the first answer of the worker
    const sound = say('en-sentence');
    for (let from = 0; from < sound.length; from += 128) mic.port.onmessage({ data: sound.slice(from, from + 128) });
    assert.equal(engine.count('voice.input'), 0);
    await until(() => engine.received.length === 1);
    assert.ok(engine.received[0] >= spoken('en-sentence').length);
    a.unmount();
});

test('without the check the call listens by loudness, and says so once', async () => {
    const { warn } = console, said: string[] = [];
    console.warn = (...what) => { said.push(what.join(' ')); };
    try {
        for (const fails of ['no worker', 'no file', 'silent'] as const) {
            engine = new FakeVoiceEngine();
            said.length = 0;
            speechWorker.fails = fails;
            const a = await free();
            await mic.hear(say('en-sentence'));
            await until(() => engine.received.length === 1, 10_000);
            assert.equal(said.filter(line => line.includes('loudness alone')).length, 1, fails);
            await mic.hear(say('en-yes'));
            await until(() => engine.received.length === 2);
            a.unmount();
            assert.equal(speechWorker.open, 0, fails);
        }
    } finally { console.warn = warn; }
});

test('a worker that is late is not waited for, and is asked again once it has caught up', async () => {
    const { warn } = console, said: string[] = [], got: string[] = [];
    console.warn = (...what) => { said.push(what.join(' ')); };
    const later = (ms: number) => new Promise(done => setTimeout(done, ms)), window = (id: number) => new Int16Array(512).fill(id);
    // Late with the model itself, and later with answers
    speechWorker.busy = true;
    const check = new SpeechCheck((samples, speech) => { got.push(`${samples[0]}${speech === undefined ? '' : ' checked'}`); }, { load: 40, answer: 40 });
    const answers = async () => { speechWorker.busy = false; for (const tell of speechWorker.kept.splice(0)) tell(); await later(10); };
    try {
        check.push(window(1));
        assert.deepEqual(got, []);
        await later(100);
        check.push(window(2));
        assert.deepEqual(got.splice(0), ['1', '2']);
        await answers();
        check.push(window(3));
        await later(10);
        assert.deepEqual(got.splice(0), ['3 checked']);
        speechWorker.busy = true;
        check.push(window(4)); check.push(window(5));
        await later(100);
        check.push(window(6));
        assert.deepEqual(got.splice(0), ['4', '5', '6']);
        await answers();
        check.push(window(7));
        await later(10);
        assert.deepEqual([got, said.length], [['7 checked'], 1]);
    } finally { console.warn = warn; check.close(); }
});

test('the model is loaded for a hands-free call only, and closed with it', async () => {
    assert.equal(speechWorker.open, 0);
    const a = await free();
    assert.equal(speechWorker.open, 1);
    a.call.onEnd!();
    await a.phase('ended');
    assert.equal(speechWorker.open, 0);
    a.unmount();
    const b = app(engine, 'chat-a', {}, false);
    b.call.onStart();
    await b.phase('ready');
    assert.equal(speechWorker.open, 0);
    b.unmount();
});

test('a noise that stopped a turn before the chat model was asked does not take the answer with it, also without the check', async () => {
    // The fake Engine answers the first question with what it has for the noise
    engine.turns = [{ said: 'What is on my list?', queued: 5000 }, { ignored: 'no_speech', answer: 'Two things.', parts: [4800] }];
    speechWorker.fails = 'no worker';
    const { warn } = console;
    console.warn = () => {};
    try {
        const a = await free(), { played } = speaker;
        await ask();
        await a.phase('thinking');
        await mic.hear(join(at(0.2, noises.hiss().subarray(0, 2400)), quietRoom(1200)));
        await until(() => engine.count('voice.interrupt') === 1);
        await until(() => speaker.played > played);
        await until(() => shown().includes('Two things.'));
        assert.equal(engine.count('voice.pause'), 0);
        a.unmount();
    } finally { console.warn = warn; }
});

test('over an answer: when the word is over and only the fan goes on, the voice is loud again', () => {
    const detector = new TurnDetector(), heard: { type: string; at: number }[] = [];
    for (let ms = 0; ms < 6000; ms += 20) {
        const word = ms >= 3000 && ms < 3240, loud = ms < 2000 ? 0.002 : 0.06;
        for (const { type } of detector.push(Int16Array.from({ length: 320 }, (_, i) => (i % 2 ? 1 : -1) * loud * 0x7fff), true, 0.05, word ? 0.95 : 0.02)) heard.push({ type, at: ms });
    }
    assert.deepEqual(heard.map(({ type }) => type), ['maybe', 'nothing'], JSON.stringify(heard));
    assert.ok(heard[0].at >= 3000 && heard[1].at <= 3500, JSON.stringify(heard));
});
