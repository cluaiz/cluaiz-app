// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { app, mic, newWindow, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { appSound } from '../src/services/audio/appSound';

/** The App's own sounds in the microphone of a call, and what is said after a recording without words. */
const MS = 16;
let engine: FakeVoiceEngine, silent = () => {};
beforeEach(() => { engine = new FakeVoiceEngine(); newWindow(); speaker.speed = 20; });
afterEach(async () => { silent(); silent = () => {}; await until(() => !appSound.on && !appSound.now()); });
const nap = (ms: number) => new Promise(done => setTimeout(done, ms));
const free = async () => { const a = app(engine, 'chat-a', {}, true); a.call.onStart(); await a.phase('ready'); quiet(500); return a; };
const quiet = (ms: number) => mic.say(ms * MS, 0), speak = (ms: number, loud = 0.2) => mic.say(ms * MS, loud);
/** Loud as speech is: words with short gaps. */
const talkLike = (ms: number, loud: number) => { for (let left = ms; left > 0; left -= 300) { speak(200, loud); speak(100, loud / 8); } };
/** Read aloud as the call knows it: `loud` is what its sound file holds. */
const readAloud = (loud = 0.1) => {
    const voice = { stopped: 0, low: [] as boolean[] }, end = appSound.begin({ loudness: () => loud, lower: low => voice.low.push(low), stop: () => { voice.stopped++; silent(); } });
    silent = end;
    return voice;
};

test('Read aloud during a call: its echo is not taken for the user, also right after its end', async () => {
    const a = await free(), voice = readAloud();
    talkLike(6000, 0.045);
    silent();
    speak(200, 0.045);
    await nap(20);
    assert.deepEqual([engine.count('voice.input'), voice.stopped, a.call.phase], [0, 0, 'ready']);
    // The room is quiet again, and so is the App: the same loudness is the user now
    await nap(450);
    speak(700, 0.045); quiet(800);
    await until(() => engine.received.length === 1);
    a.unmount();
});

test('the user talks over Read aloud: the sound stops, and the words are heard from their beginning', async () => {
    const a = await free(), voice = readAloud();
    speak(3000, 0.02);
    speak(900);
    await a.phase('listening');
    assert.deepEqual([voice.stopped, voice.low[0]], [1, true]);
    quiet(800);
    await until(() => engine.received.length === 1);
    assert.ok(engine.received[0] >= 900 * MS, `${engine.received[0]} samples`);
    a.unmount();
});

test('the call\'s own answer comes back loud, late and all the time: it does not interrupt itself', async () => {
    speaker.speed = 1;
    // Samples of 0x0909: 0.07. The echo gets quieter with the voice
    engine.turns = [{ said: 'Hi', answer: 'One.', parts: [16000, 16000] }];
    const a = await free();
    speak(700); quiet(800);
    await a.phase('speaking');
    for (let part = 0; part < 18; part++) { await nap(100); speak(100, (part % 3 === 2 ? 0.004 : 0.03) * speaker.volume); }
    assert.deepEqual([engine.count('voice.interrupt'), engine.received.length], [0, 1]);
    await a.phase('ready');
    a.unmount();
});

test('a signal of the App in the microphone is nobody who talks', async () => {
    const a = await free();
    appSound.signal(0.3);
    speak(300, 0.05);
    assert.equal(engine.count('voice.input'), 0);
    a.unmount();
});

test('a short word right after the voice has ended is heard: only its echo is not', async () => {
    const a = await free();
    readAloud();
    talkLike(2000, 0.02);
    silent();
    speak(260); quiet(800);
    await until(() => engine.received.length === 1);
    a.unmount();
});

test('a noise that was no speech: nothing is said about it', async () => {
    engine.turns = [{ said: '' }];
    const a = await free();
    speak(300); quiet(800);
    await until(() => engine.received.length === 1);
    await a.phase('ready');
    await nap(50);
    assert.equal(a.call.note, null);
    a.unmount();
});

for (const ignored of ['echo', 'no_speech'] as const) test(`the Engine drops a recording (${ignored}): the call listens again and says nothing`, async () => {
    engine.turns = [{ ignored }, { said: 'Next', answer: 'Works' }];
    const a = await free();
    speak(1000); quiet(800);
    await until(() => engine.received.length === 1);
    await a.phase('ready');
    assert.equal(a.call.note, null);
    speak(1000); quiet(800);
    await a.phase('speaking');
    a.unmount();
});

test('a sentence that could not be read: "not clear" is said once, and goes away by itself', async () => {
    engine.turns = [{ said: '' }];
    const a = await free();
    speak(1200); quiet(800);
    await until(() => a.call.note);
    assert.deepEqual([a.call.note!.title, a.call.phase], ['That was not clear', 'ready']);
    await until(() => !a.call.note, 5000);
    assert.equal(a.call.phase, 'ready');
    a.unmount();
});

test('"not clear" is gone as soon as the user talks again', async () => {
    engine.turns = [{ said: '' }];
    const a = await free();
    speak(1200); quiet(800);
    await until(() => a.call.note);
    speak(300);
    await a.phase('listening');
    assert.equal(a.call.note, null);
    a.unmount();
});

for (const reason of ['empty_answer', 'only_thought']) test(`the model gives no answer (${reason}): that is said, and the user can go on`, async () => {
    engine.turns = [{ said: 'Hello', error: { role: 'chat', reason, retryable: true } }, { said: 'Next', answer: 'Works' }];
    const a = await free();
    speak(1000); quiet(800);
    await until(() => a.call.note);
    assert.deepEqual(a.call.note, { title: 'No answer came', hint: 'You can go on talking' });
    speak(1000); quiet(800);
    await a.phase('speaking');
    assert.equal(a.call.note, null);
    a.unmount();
});

test('what was read aloud while the user was recorded goes with the last packet, to an Engine that knows it', async () => {
    engine.takesHeard = true;
    const a = await free(), read = (text: string) => { const end = appSound.begin({ text, loudness: () => 0.1, stop: () => silent() }); silent = end; };
    read('Long over.');
    silent();
    // Samples come faster here than their own time
    await nap(2500);
    read('The weather is fine.');
    await nap(20);
    speak(1200, 0.3);
    await a.phase('listening');
    quiet(800);
    await until(() => engine.received.length === 1);
    const packets = engine.asked.filter(item => item.method === 'voice.input').map(item => item.params);
    assert.deepEqual(packets.map(packet => packet.heard).filter(Boolean), [['The weather is fine.']]);
    assert.ok(packets.at(-1).final && packets.at(-1).heard);
    // Nothing was read aloud during the next one
    await a.phase('ready');
    await nap(2500);
    speak(1000); quiet(800);
    await until(() => engine.received.length === 2);
    assert.equal(engine.last('voice.input').heard, undefined);
    a.unmount();
});

test('an Engine that does not know it gets no such field', async () => {
    const a = await free(), end = appSound.begin({ text: 'Read.', loudness: () => 0.1, stop: () => silent() });
    silent = end;
    speak(1200, 0.3); quiet(800);
    await until(() => engine.received.length === 1);
    assert.ok(engine.asked.filter(item => item.method === 'voice.input').every(item => !('heard' in item.params)));
    a.unmount();
});
