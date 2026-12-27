// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { app, mic, newWindow, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { useChatStore } from '../src/store/chat/useChatStore';
import { appSound } from '../src/services/audio/appSound';

/** What the call says while the chat model has not answered yet. */
let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); newWindow(); speaker.speed = 20; });
const MS = 16, nap = (ms: number) => new Promise(done => setTimeout(done, ms));
const LONG = 1700;
const rows = () => useChatStore.getState().sessions['chat-a'].messages;
const shown = () => rows().map(message => `${message.sender}: ${message.text}`);
const begin = async () => { await until(() => !appSound.now()); mic.say(300 * MS, 0); mic.say(600 * MS); };
const speak = async () => { await begin(); mic.say(800 * MS, 0); };
const open = async () => { const a = app(engine, 'chat-a', {}, true); a.call.onStart(); await a.phase('ready'); return a; };
/** The call is over and its texts are saved: nothing of it reaches the next test. */
const close = async (a: Awaited<ReturnType<typeof open>>) => { a.call.onEnd(); await a.call.settled(); a.unmount(); };
/** A first question whose answer takes `loads` ms, and the wait after it. */
const waiting = async () => { const a = await open(); await speak(); await a.phase('thinking'); await nap(LONG); return a; };
const WAITS = 'Waiting for the model';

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
