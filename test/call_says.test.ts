// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { app, mic, newWindow, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { useChatStore } from '../src/store/chat/useChatStore';

/** The voice speaks without a question: it greets, or tells how far an agent is. */
let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); newWindow(); Object.assign(speaker, { played: 0, stopped: 0, speed: 20 }); });
const nap = (ms: number) => new Promise(done => setTimeout(done, ms));
const open = async () => { const a = app(engine); a.call.onStart(); await a.phase('ready'); return a; };
const say = async (a: ReturnType<typeof app>) => { const before = engine.received.length; a.call.onTalk!('start'); mic.say(2048); a.call.onTalk!('send'); await until(() => engine.received.length > before); };
const typed = () => { engine.logs.set('chat-a', []); engine.log('chat-a', 'app.message', { msg_id: 'm1', message: { id: 'm1', sender: 'user', text: 'Typed before', date: 1, time: '' } }); };
const messages = () => useChatStore.getState().sessions['chat-a'].messages;
const shown = () => messages().map(message => [message.sender, message.text]);
const saved = () => engine.view('chat-a').map(message => [message.sender, message.text]);
const greeting = { answer: 'Hello, how can I help?', deltas: ['Hello, how can I help?'], parts: [1600] };

for (const own of [true, false]) test(`a greeting, then a question: both stand in the chat once and in order (${own ? 'the App' : 'the Engine'} keeps the view)`, async () => {
    if (own) typed();
    engine.turns = [{ said: 'Q', answer: 'A.', deltas: ['A.'], parts: [320] }];
    const a = await open();
    engine.say('chat-a', 'greeting', greeting);
    await a.phase('speaking');
    assert.deepEqual(shown(), [['assistant', greeting.answer]]);
    await a.phase('ready');
    await say(a);
    await until(() => shown().length === 3);
    await a.phase('ready');
    await a.call.settled();
    const turn = [['assistant', greeting.answer], ['user', 'Q'], ['assistant', 'A.']];
    assert.deepEqual([shown(), saved()], [turn, own ? [['user', 'Typed before'], ...turn] : turn]);
    assert.ok(messages().every(message => !message.id.startsWith('voice-live')), messages().map(message => message.id).join());
    a.unmount();
});

test('nobody answers the greeting: the chat is as empty as it was', async () => {
    const a = await open();
    engine.say('chat-a', 'greeting', greeting);
    await a.phase('speaking');
    await a.phase('ready');
    a.call.onEnd();
    await until(() => shown().length === 0, 5000);
    assert.deepEqual(saved(), []);
    a.unmount();
});

test('two updates in the same words, and the end of the call: both are saved', async () => {
    const a = await open(), update = { answer: 'Still at it.', deltas: ['Still at it.'], parts: [320] };
    await say(a);
    await until(() => shown().length === 2);
    await a.phase('ready');
    for (let n = 3; n < 5; n++) {
        engine.say('chat-a', 'update', update);
        await until(() => shown().length === n);
        await a.phase('ready');
    }
    a.call.onEnd();
    await a.call.settled();
    const all = [['user', 'Hello'], ['assistant', 'Hi.'], ['assistant', 'Still at it.'], ['assistant', 'Still at it.']];
    assert.deepEqual([shown(), saved()], [all, all]);
    assert.ok(messages().every(message => !message.id.startsWith('voice-live')));
    a.unmount();
});

test('the user talks over the greeting: it stops, and the words are answered', async () => {
    speaker.speed = 1;
    engine.turns = [{ said: 'Q', answer: 'A.', deltas: ['A.'], parts: [320] }];
    const a = await open();
    engine.say('chat-a', 'greeting', { ...greeting, parts: [32000] });
    await a.phase('speaking');
    await say(a);
    assert.equal(engine.count('voice.interrupt'), 1);
    await until(() => shown().some(([, text]) => text === 'A.'));
    await a.call.settled();
    assert.deepEqual(shown().at(-2), ['user', 'Q']);
    a.unmount();
});

test('the user begins just before the greeting: it is neither heard nor shown', async () => {
    engine.turns = [{ said: 'Q', answer: 'A.', deltas: ['A.'], parts: [320] }];
    const a = await open();
    a.call.onTalk!('start');
    engine.say('chat-a', 'greeting', { ...greeting, takes: 100 });
    await nap(20);
    mic.say(2048);
    a.call.onTalk!('send');
    await until(() => shown().length === 2);
    await a.call.settled();
    assert.deepEqual(shown(), [['user', 'Q'], ['assistant', 'A.']]);
    a.unmount();
});
