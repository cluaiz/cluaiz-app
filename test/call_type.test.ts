import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { app, mic, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { freeToType } from '../src/features/chat/call/freeToType';

/** When a typed or repeated message may go into a chat with a call. */
let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); sessionStorage.removeItem('cluaiz_open_call'); });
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
