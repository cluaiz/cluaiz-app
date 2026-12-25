// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { app, mic, newWindow, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { useChatStore } from '../src/store/chat/useChatStore';
import { appSound } from '../src/services/audio/appSound';

/** The user goes on before the chat model had the first words: the Engine asks both as one question. */
let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); newWindow(); });
const MS = 16, nap = (ms: number) => new Promise(done => setTimeout(done, ms));
const rows = () => useChatStore.getState().sessions['chat-a'].messages;
const shown = () => rows().map(message => `${message.sender}: ${message.text}`);
// The samples come faster than their own time: what is left of the last answer in the room would last for all of them
const speak = async () => { await until(() => !appSound.now()); const before = engine.received.length; mic.say(300 * MS, 0); mic.say(600 * MS); mic.say(800 * MS, 0); await until(() => engine.received.length > before); };
const typed = () => { engine.logs.set('chat-a', []); engine.log('chat-a', 'app.message', { msg_id: 'm1', message: { id: 'm1', sender: 'user', text: 'Typed', date: 1, time: '' } }); };
const open = async () => { const a = app(engine, 'chat-a', {}, true); a.call.onStart(); await a.phase('ready'); return a; };
const saved = () => rows().every(row => !row.id.startsWith('voice-live'));

for (const own of [true, false]) test(`two turns that are one question: one row, its answer, and the turns after it (${own ? 'the App' : 'the Engine'} keeps the view)`, async () => {
    if (own) typed();
    engine.turns = [{ said: 'one', answer: 'Never', queued: 5000 }, { said: 'two', answer: 'Both.' }, { said: 'three', answer: 'Third.' }];
    const a = await open();
    await speak();
    await until(() => shown().includes('user: one'));
    await speak();
    await until(() => shown().includes('assistant: Both.'));
    await a.phase('ready');
    await speak();
    await until(() => shown().includes('assistant: Third.'));
    await a.phase('ready');
    a.call.onEnd();
    await a.call.settled();
    const all = ['user: one two', 'assistant: Both.', 'user: three', 'assistant: Third.'];
    assert.deepEqual(shown(), all);
    assert.ok(saved());
    assert.deepEqual(engine.view('chat-a').slice(own ? 1 : 0).map(row => `${row.sender}: ${row.text}`), all);
    a.unmount();
});

test('three turns that are one question', async () => {
    typed();
    engine.turns = [{ said: 'one', queued: 5000 }, { said: 'two', queued: 5000 }, { said: 'three', answer: 'All.' }];
    const a = await open();
    for (const said of ['one', 'two', 'three']) { await speak(); await until(() => shown().some(row => row.endsWith(said))); }
    await until(() => shown().includes('assistant: All.') && saved());
    assert.deepEqual(shown(), ['user: one two three', 'assistant: All.']);
    a.unmount();
});

test('the next words come after the App has stopped looking for the first ones: both are in the chat', async () => {
    typed();
    engine.turns = [{ said: 'one', queued: 20_000 }, { said: 'two', answer: 'Both.' }];
    const a = await open();
    await speak();
    await until(() => shown().includes('user: one'));
    mic.say(300 * MS, 0); mic.say(600 * MS);
    await a.phase('listening');
    await until(() => !shown().includes('user: one'), 12_000);
    mic.say(800 * MS, 0);
    await until(() => shown().includes('assistant: Both.') && saved());
    assert.deepEqual(shown(), ['user: one two', 'assistant: Both.']);
    a.unmount();
});

test('only a noise stopped the first words: their answer comes after all, as long as it takes', async () => {
    typed();
    engine.turns = [{ said: 'one', queued: 5000 }, { ignored: 'no_speech', answer: 'Yes. Here.', deltas: ['Yes. ', 'Here.'], parts: [320, 320], gaps: [0, 9000] }];
    const a = await open();
    await speak();
    await until(() => shown().includes('user: one'));
    await speak();
    await until(() => shown().includes('assistant: Yes. '));
    await until(() => shown().includes('assistant: Yes. Here.') && saved(), 12_000);
    assert.deepEqual(shown(), ['user: one', 'assistant: Yes. Here.']);
    a.unmount();
});

test('words that the Engine forgot hold up nothing: the turns after them are saved', async () => {
    typed();
    engine.turns = [{ said: 'one', queued: 5000 }, { said: 'two', answer: 'Second.' }, { said: 'one', answer: 'Third.' }];
    const a = await open();
    await speak();
    await a.phase('thinking');
    a.call.onStopTurn!();
    await speak();
    await until(() => shown().includes('assistant: Second.'));
    await a.phase('ready');
    await speak();
    await until(() => shown().includes('assistant: Third.') && saved());
    await nap(50);
    assert.deepEqual(shown(), ['user: two', 'assistant: Second.', 'user: one', 'assistant: Third.']);
    a.unmount();
});
