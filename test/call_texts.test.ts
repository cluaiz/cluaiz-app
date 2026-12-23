import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { app, mic, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { useChatStore } from '../src/store/chat/useChatStore';

/** What the chat shows and keeps of a call when the Engine is slow, or the user is quick. */
let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); sessionStorage.removeItem('cluaiz_open_call'); Object.assign(speaker, { played: 0, stopped: 0, speed: 20 }); });
const nap = (ms: number) => new Promise(done => setTimeout(done, ms));
const open = async () => { const a = app(engine, 'chat-a'); a.call.onStart(); await a.phase('ready'); return a; };
const say = async (a: ReturnType<typeof app>) => { const before = engine.received.length; a.call.onTalk!('start'); mic.say(2048); a.call.onTalk!('send'); await until(() => engine.received.length > before); };
const typed = () => { engine.logs.set('chat-a', []); engine.log('chat-a', 'app.message', { msg_id: 'm1', message: { id: 'm1', sender: 'user', text: 'Typed before', date: 1, time: '' } }); };
const messages = () => useChatStore.getState().sessions['chat-a'].messages;
const shown = () => messages().map(message => [message.sender, message.text]);
const saved = () => engine.view('chat-a').map(message => [message.sender, message.text]);
const savesAnswer = () => engine.asked.some(item => item.method === 'sessions.put_messages' && item.params.messages.some((message: any) => message.sender === 'assistant'));

for (const own of [true, false]) test(`the chat model needs 10 s to load: the turn is not lost, and typing waits for its answer (${own ? 'the App' : 'the Engine'} keeps the view)`, async () => {
    if (own) typed();
    engine.turns = [{ said: 'Hello', answer: 'One. Two.', deltas: ['One. ', 'Two.'], parts: [320, 320], loads: 10_000 }];
    const a = await open();
    await say(a);
    await a.phase('thinking');
    await nap(9500);
    assert.equal(a.call.writing(), true);
    await until(() => shown().length === 2, 5000);
    await a.phase('ready');
    await a.call.settled();
    const turn = [['user', 'Hello'], ['assistant', 'One. Two.']];
    assert.deepEqual([shown(), saved()], [turn, own ? [['user', 'Typed before'], ...turn] : turn]);
    a.unmount();
});

for (const what of ['End', 'Stop']) test(`${what} while the logged answer is being saved: it is there once`, async () => {
    typed();
    engine.saveMs = 200;
    speaker.speed = 1;
    engine.turns = [{ said: 'Q', answer: 'One. Two.', deltas: ['One. ', 'Two.'], parts: [1600, 8000] }];
    const a = await open();
    await say(a);
    await until(savesAnswer);
    if (what === 'End') a.call.onEnd(); else a.call.onStopTurn!();
    await nap(500);
    await a.call.settled();
    assert.deepEqual(shown(), [['user', 'Q'], ['assistant', 'One. Two.']]);
    assert.ok(messages().every(message => message.id.startsWith('voice-e_')));
    assert.equal(saved().length, 3);
    a.unmount();
});

for (const lost of [false, true]) test(`a stopped answer over 8 KB stays${lost ? ', also when its text cannot be read from the Engine' : ''}`, async () => {
    typed();
    const long = 'word '.repeat(2000);
    if (lost) { const reply = engine.reply.bind(engine); engine.reply = async body => reply(body.method === 'sessions.get_blob' ? { ...body, params: { ref: 'gone' } } : body); }
    engine.turns = [{ said: 'Q', answer: `${long}end`, deltas: [long, 'end'], parts: [1600, 1600], gaps: [0, 1000] }];
    const a = await open();
    await say(a);
    await until(() => shown().length === 2);
    a.call.onStopTurn!();
    await until(() => saved().length === 3);
    await a.call.settled();
    assert.deepEqual([shown(), saved().slice(1)], [[['user', 'Q'], ['assistant', long]], [['user', 'Q'], ['assistant', long]]]);
    a.unmount();
});

test('the Engine goes away in the middle of an answer: what was written stays while it is away, and is saved when the Engine has logged it', async () => {
    typed();
    engine.turns = [{ said: 'Q', answer: 'One. Two.', deltas: ['One. ', 'Two.'], parts: [1600, 1600], gaps: [10, 1500] }];
    const a = await open();
    await say(a);
    await until(() => shown().length === 2);
    engine.down = true;
    await a.phase('lost');
    a.call.onEnd();
    await nap(11_000);
    assert.deepEqual(shown(), [['user', 'Q'], ['assistant', 'One. ']]);
    const from = Date.now();
    await a.call.settled();
    assert.ok(Date.now() - from < 1000, 'a message does not wait for an Engine that is away');
    engine.down = false;
    await until(() => saved().length === 3, 8000);
    assert.deepEqual(shown(), saved().slice(1));
    a.unmount();
});
