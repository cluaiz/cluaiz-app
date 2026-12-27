// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { app, mic, newWindow, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { answerInstead, freeToType } from '../src/features/chat/call/freeToType';
import { useChatStore } from '../src/store/chat/useChatStore';
import { appSound } from '../src/services/audio/appSound';

/** The user talks again while the chat model has not answered yet. */
let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); newWindow(); speaker.speed = 20; });
const MS = 16, nap = (ms: number) => new Promise(done => setTimeout(done, ms));
/** Later than somebody who only goes on after a short stop. */
const LONG = 1700;
const rows = () => useChatStore.getState().sessions['chat-a'].messages;
const shown = () => rows().map(message => `${message.sender}: ${message.text}`);
const begin = async () => { await until(() => !appSound.now()); mic.say(300 * MS, 0); mic.say(600 * MS); };
const speak = async () => { await begin(); mic.say(800 * MS, 0); };
const open = async () => { const a = app(engine, 'chat-a', {}, true); a.call.onStart(); await a.phase('ready'); return a; };
/** The call is over and its texts are saved: nothing of it reaches the next test. */
const close = async (a: Awaited<ReturnType<typeof open>>) => { a.call.onEnd(); await a.call.settled(); a.unmount(); };
/** The question is in the chat, and the model needs so long for its first word; a stop ends that at once. */
const slow = (said: string, ms: number) => ({ said, answer: 'Never', deltas: ['Never'], parts: [320], gaps: [ms] });
/** A first question whose answer takes `loads` ms, and the wait after it. */
const waiting = async () => { const a = await open(); await speak(); await a.phase('thinking'); await nap(LONG); return a; };
const WAITS = 'Waiting for the model', NEXT = 'Your words come next';

test('the same word again before the first words of the answer: the answer is not thrown away, and both are answered', async () => {
    engine.turns = [{ said: 'Hello.', answer: 'Good morning.', loads: 3500 }, { said: 'Hello.', answer: 'Yes, still here.' }];
    const a = await waiting(), { played } = speaker;
    await speak();
    await until(() => shown().includes('assistant: Good morning.'));
    await until(() => shown().includes('assistant: Yes, still here.'));
    await a.phase('ready');
    assert.ok(speaker.played > played);
    assert.deepEqual([engine.count('voice.interrupt'), engine.received.length], [0, 2]);
    assert.deepEqual(shown(), ['user: Hello.', 'assistant: Good morning.', 'user: Hello.', 'assistant: Yes, still here.']);
    await close(a);
});

test('said three times while waiting: one turn with all of the new words, and nothing is asked twice', async () => {
    engine.turns = [{ said: 'one', answer: 'First.', loads: 4000 }, { said: 'two three', answer: 'Second.' }];
    const a = await waiting();
    await speak();
    await until(() => a.call.note?.hint === NEXT);
    assert.deepEqual([a.call.phase, a.call.note?.title, engine.count('voice.interrupt'), engine.received.length], ['thinking', WAITS, 0, 1]);
    await speak();
    await until(() => a.call.phase === 'thinking');
    await until(() => shown().includes('assistant: Second.'));
    assert.deepEqual([engine.count('voice.interrupt'), engine.received.length], [0, 2]);
    // Both recordings, each with its silence
    assert.ok(engine.received[1] > 2 * 1200 * MS && engine.received[1] < 2 * 1800 * MS, `${engine.received[1]} samples`);
    await close(a);
});

test('the answer comes while the user still talks: the voice waits, says all of it, and the new words are answered', async () => {
    engine.turns = [{ said: 'one', answer: 'First.', loads: 2000, parts: [3200, 3200] }, { said: 'two', answer: 'Second.' }];
    const a = await waiting(), { played } = speaker;
    await begin();
    await a.phase('listening');
    await until(() => shown().includes('assistant: First.'));
    await nap(200);
    assert.deepEqual([a.call.phase, speaker.played], ['listening', played]);
    mic.say(800 * MS, 0);
    await a.phase('speaking');
    await until(() => engine.received.length === 2);
    assert.equal(speaker.played, played + 6400);
    await until(() => shown().includes('assistant: Second.'));
    assert.equal(engine.count('voice.interrupt'), 0);
    await close(a);
});

test('an answer that is heard is still stopped, and what was said before it goes out with the new words', async () => {
    engine.turns = [{ said: 'one', answer: 'A long one.', loads: 2500, parts: [32000, 32000] }, { said: 'two three', answer: 'Second.' }];
    const a = await waiting();
    speaker.speed = 1;
    await speak();
    await a.phase('speaking');
    const { stopped } = speaker;
    // Louder than the echo of the answer can be
    mic.say(900 * MS, 0.9);
    await a.phase('listening');
    assert.ok(speaker.stopped > stopped);
    mic.say(800 * MS, 0);
    await until(() => engine.received.length === 2);
    assert.deepEqual([engine.count('voice.interrupt'), engine.last('voice.interrupt').reason], [1, 'speech']);
    assert.ok(engine.received[1] > 2400 * MS, `${engine.received[1]} samples`);
    speaker.speed = 20;
    await until(() => shown().includes('assistant: Second.'));
    await close(a);
});

test('the model fails while the user waits with new words: the wait is over, and the new words are answered', async () => {
    engine.turns = [{ said: 'one', error: { role: 'chat', reason: 'provider_error' }, loads: 2500 }, { said: 'two', answer: 'Second.' }];
    const a = await waiting();
    await speak();
    await until(() => a.call.note?.hint === NEXT);
    await until(() => shown().includes('assistant: Second.'));
    await a.phase('ready');
    assert.deepEqual([a.call.note, engine.received.length], [null, 2]);
    await close(a);
});

test('the turn ends while the new words are still said: they go out complete', async () => {
    engine.turns = [{ said: 'one', error: { role: 'chat', reason: 'provider_error' }, loads: 2000 }, { said: 'two', answer: 'Second.' }];
    const a = await waiting();
    await begin();
    await a.phase('listening');
    await nap(700);
    assert.equal(a.call.phase, 'listening');
    mic.say(800 * MS, 0);
    await until(() => shown().includes('assistant: Second.'));
    assert.ok(engine.received[1] > 1200 * MS, `${engine.received[1]} samples`);
    await close(a);
});

test('Stop while waiting ends the first question only: the new words are answered', async () => {
    engine.turns = [slow('one', 5000), { said: 'two', answer: 'Second.' }];
    const a = await waiting();
    await speak();
    await until(() => a.call.note?.hint === NEXT);
    a.call.onStopTurn!();
    await until(() => shown().includes('assistant: Second.'), 8000);
    assert.equal(engine.last('voice.interrupt').reason, 'manual');
    assert.ok(!shown().includes('assistant: Never'));
    await close(a);
});

test('a typed message while waiting: the new words are in the chat before it', async () => {
    engine.turns = [slow('one', 5000), slow('two', 5000)];
    const a = await waiting();
    await speak();
    await until(() => a.call.note?.hint === NEXT);
    await answerInstead(() => a.call);
    assert.equal(await freeToType(() => a.call, () => {}), true);
    assert.deepEqual(shown().filter(row => row.startsWith('user')), ['user: one', 'user: two']);
    await close(a);
});

test('microphone off in the middle of the new words: they are sent as far as they were said', async () => {
    engine.turns = [{ said: 'one', answer: 'First.', loads: 2500 }, { said: 'two', answer: 'Second.' }];
    const a = await waiting();
    await begin();
    await a.phase('listening');
    a.call.onPause!();
    await a.phase('thinking');
    assert.equal(a.call.muted, true);
    await until(() => shown().includes('assistant: Second.'));
    await a.phase('paused');
    await close(a);
});

for (const talks of [false, true]) test(`hang-up while waiting (${talks ? 'the user talks' : 'new words are kept'}): the call is over, and nothing is sent after it`, async () => {
    engine.turns = [{ said: 'one', answer: 'Never', loads: 5000 }];
    const a = await waiting();
    if (talks) { await begin(); await a.phase('listening'); } else { await speak(); await until(() => a.call.note?.hint === NEXT); }
    a.call.onEnd();
    await a.phase('ended');
    assert.equal(a.call.note, null);
    await nap(300);
    assert.deepEqual([engine.received.length, a.call.phase], [1, 'ended']);
    await close(a);
});

test('an outage while the new words are said: they are kept, and answered when the Engine is back', async () => {
    engine.turns = [{ said: 'one', answer: 'First.', loads: 4000 }, { said: 'two', answer: 'Second.' }];
    const a = await waiting();
    await begin();
    await a.phase('listening');
    engine.down = true;
    await a.phase('lost');
    engine.down = false;
    await until(() => a.call.note?.hint === NEXT);
    await until(() => shown().includes('assistant: Second.'), 6000);
    assert.equal(engine.received.length, 2);
    await close(a);
});

test('the call says that it waits for the model, not at once, and until the first words are there', async () => {
    engine.turns = [{ said: 'one', answer: 'First. More.', deltas: ['First. ', 'More.'], parts: [320, 320], gaps: [0, 300], loads: 2500 }];
    const a = await open();
    await speak();
    await a.phase('thinking');
    assert.equal(a.call.note, null);
    await until(() => a.call.note?.title === WAITS);
    assert.deepEqual([a.call.phase, a.call.note!.hint], ['thinking', undefined]);
    await until(() => shown().some(row => row.startsWith('assistant: First.')));
    assert.equal(a.call.note, null);
    await a.phase('ready');
    assert.equal(a.call.note, null);
    await close(a);
});

for (const [how, turn, leave, phase] of [
    ['an error', { error: { role: 'chat', reason: 'provider_error' }, loads: 2200 }, () => {}, 'ready'],
    ['Stop', { answer: 'Never', loads: 5000 }, a => a.call.onStopTurn!(), 'ready'],
    ['a hang-up', { answer: 'Never', loads: 5000 }, a => a.call.onEnd(), 'ended'],
] as [string, object, (a: ReturnType<typeof app>) => void, string][]) test(`the wait ends with ${how}`, async () => {
    engine.turns = [{ said: 'one', ...turn }];
    const a = await waiting();
    assert.equal(a.call.note?.title, WAITS);
    leave(a);
    await a.phase(phase);
    assert.notEqual(a.call.note?.title, WAITS);
    await nap(LONG);
    assert.notEqual(a.call.note?.title, WAITS);
    await close(a);
});
