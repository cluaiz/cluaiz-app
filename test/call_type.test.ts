import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { app, mic, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { useChatStore } from '../src/store/chat/useChatStore';
import { answerInstead, freeToType } from '../src/features/chat/call/freeToType';

/** When a typed or repeated message may go into a chat with a call. */
let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); sessionStorage.removeItem('cluaiz_open_call'); speaker.speed = 20; });
const open = async () => { const a = app(engine); a.call.onStart(); await a.phase('ready'); return a; };

test('refused with the reason while the user talks and while the answer is written, free after it', async () => {
    engine.turns = [{ said: 'Q', answer: 'A', takes: 100 }];
    const a = await open(), told: string[] = [], free = () => freeToType(() => a.call, text => told.push(text));
    assert.deepEqual([await free(), told.length], [true, 0]);
    a.call.onTalk!('start');
    await a.phase('listening');
    assert.equal(await free(), false);
    assert.match(told.pop()!, /You are talking/);
    mic.say(2048);
    a.call.onTalk!('send');
    await a.phase('thinking');
    assert.equal(await free(), false);
    assert.match(told.pop()!, /being written/);
    await a.phase('ready');
    assert.deepEqual([await free(), told.length], [true, 0]);
    a.unmount();
});

test('without a button the reason names what the user can do there', async () => {
    const told: string[] = [];
    assert.equal(await freeToType(() => ({ phase: 'listening', handsFree: true, writing: () => false, settled: async () => {} }), text => told.push(text)), false);
    assert.deepEqual(told, ['You are talking. Stop for a moment, then send your message.']);
});

test('a call that ended while its words were on the way: the wait is told, and nobody is told of a short one', async () => {
    const told: string[] = [];
    const call = (ms: number) => () => ({ phase: null, writing: () => false, settled: () => new Promise<void>(done => setTimeout(done, ms)) });
    assert.equal(await freeToType(call(50), text => told.push(text)), true);
    assert.equal(told.length, 0);
    const slow = freeToType(call(900), text => told.push(text));
    await until(() => told.length);
    assert.match(told[0], /still being added/);
    assert.equal(await slow, true);
    assert.equal(told.length, 1);
});

const handsFree = async () => { const a = app(engine, 'chat-a', {}, true); a.call.onStart(); await a.phase('ready'); mic.say(8000, 0); return a; };
const send = async (a: ReturnType<typeof app>, told: string[] = []) => { await answerInstead(() => a.call); return freeToType(() => a.call, text => told.push(text)); };
const rows = () => useChatStore.getState().sessions['chat-a'].messages.map(message => [message.sender, message.text]);

test('a typed message during a spoken answer: the voice stops, the message goes behind it, and the call goes on', async () => {
    speaker.speed = 1;
    engine.turns = [{ said: 'Q', answer: 'One. Two.', deltas: ['One. ', 'Two.'], parts: [16000, 160000], gaps: [0, 400] }, { said: 'Next', answer: 'Works' }];
    const a = await handsFree(), told: string[] = [];
    mic.say(16000); mic.say(12800, 0);
    await a.phase('speaking');
    assert.equal(await send(a, told), true);
    assert.deepEqual([engine.count('voice.interrupt'), told, a.call.phase], [1, [], 'ready']);
    assert.deepEqual(rows(), [['user', 'Q'], ['assistant', 'One. ']]);
    mic.say(16000); mic.say(12800, 0);
    await until(() => engine.received.length === 2);
    a.unmount();
});

test('a typed message while the user is still heard: the spoken words are in the chat before it', async () => {
    engine.turns = [{ said: 'Q', answer: 'A.', deltas: ['A.'], parts: [16000], takes: 100 }];
    const a = await handsFree();
    mic.say(16000);
    await a.phase('listening');
    const sent = send(a);
    mic.say(12800, 0);
    assert.equal(await sent, true);
    assert.deepEqual(rows()[0], ['user', 'Q']);
    a.unmount();
});

test('a typed message while a noise is heard goes out as soon as it is known to be none', async () => {
    engine.turns = [{ ignored: 'no_speech' }];
    const a = await handsFree();
    mic.say(4000);
    await a.phase('listening');
    const sent = send(a);
    mic.say(12800, 0);
    assert.deepEqual([await sent, rows(), a.call.phase], [true, [], 'ready']);
    a.unmount();
});
