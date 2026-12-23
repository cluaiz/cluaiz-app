// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { app, mic, newWindow, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { toPcm16 } from '../src/features/chat/call/callMicrophone';
import { Recording, base64Of } from '../src/features/chat/call/recording';

let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); newWindow(); });
const open = async () => { const a = app(engine); a.call.onStart(); await a.phase('ready'); return a; };
const inputs = () => engine.asked.filter(item => item.method === 'voice.input').map(item => item.params);
/** Makes the Engine refuse the next packet with this answer. */
const refuseOnce = (data: object) => {
    const reply = engine.reply.bind(engine);
    engine.reply = async body => {
        if (body.method !== 'voice.input') return reply(body);
        engine.reply = reply;
        engine.asked.push({ method: body.method, params: body.params });
        return { jsonrpc: '2.0', id: body.id, error: { code: -32005, message: 'refused', data } };
    };
};

test('packets are whole frames in order, sent while the user talks, and the last one starts the turn', async () => {
    const a = await open();
    mic.say(4000);
    a.call.onTalk!('start');
    await a.phase('listening');
    mic.say(10_000);
    await until(() => inputs().length > 0);
    assert.equal(inputs()[0].final, false);
    mic.say(777);
    a.call.onTalk!('send');
    await until(() => engine.received.length);
    // What was said before the button counts for nothing
    assert.deepEqual(engine.received, [10_777]);
    assert.deepEqual(inputs().map(packet => packet.seq), inputs().map((_, at) => at + 1));
    for (const packet of inputs().slice(0, -1)) assert.equal(Buffer.from(packet.pcm_b64, 'base64').length % 1024, 0);
    a.unmount();
});

test('a lost answer to a packet: the same packet again, and the Engine has it once', async () => {
    const a = await open();
    engine.lose['voice.input'] = 1;
    a.call.onTalk!('start');
    mic.say(5000);
    a.call.onTalk!('send');
    await until(() => engine.received.length);
    assert.deepEqual(engine.received, [5000]);
    assert.deepEqual(inputs()[0], inputs()[1]);
    a.unmount();
});

test('a refused packet number goes on from the number the Engine names', async () => {
    const a = await open();
    a.call.onTalk!('start');
    mic.say(4096);
    await until(() => inputs().length === 1);
    refuseOnce({ type: 'packet_gap', expected_seq: 2, epoch: 1, state: 'listening' });
    mic.say(4096);
    a.call.onTalk!('send');
    await until(() => engine.received.length);
    assert.deepEqual(engine.received, [8192]);
    a.unmount();
});

test('cancel drops what was sent, and the next recording holds only itself', async () => {
    const a = await open();
    a.call.onTalk!('start');
    mic.say(4096);
    await until(() => inputs().length);
    a.call.onTalk!('cancel');
    await a.phase('ready');
    a.call.onTalk!('start');
    mic.say(1024);
    a.call.onTalk!('send');
    await until(() => engine.received.length);
    assert.deepEqual(engine.received, [1024]);
    assert.deepEqual([inputs().at(-1).epoch, engine.count('voice.pause'), engine.count('voice.resume')], [2, 1, 1]);
    a.unmount();
});

test('a wrong command number is corrected with expected_cmd; a lost command is not done twice', async () => {
    const a = await open();
    [...engine.calls.values()][0].commands.push({ cmd: 4, key: 'other', asked: '', answer: {} });
    engine.lose['voice.pause'] = 1;
    a.call.onTalk!('start');
    mic.say(4096);
    await until(() => inputs().length);
    a.call.onTalk!('cancel');
    await until(() => engine.count('voice.resume'));
    const pauses = engine.asked.filter(item => item.method === 'voice.pause').map(item => item.params.cmd);
    assert.deepEqual(pauses, [1, 1, 5]);
    assert.equal(engine.last('voice.resume').cmd, 6);
    assert.equal([...engine.calls.values()][0].epoch, 2);
    a.unmount();
});

test('an old epoch loses the recording with a word, and the next one goes through', async () => {
    const a = await open();
    refuseOnce({ type: 'stale_epoch', expected_seq: 1, epoch: 1, state: 'listening' });
    a.call.onTalk!('start');
    mic.say(4096);
    await until(() => a.call.note?.title === 'The recording was lost');
    assert.equal(a.call.phase, 'ready');
    a.call.onTalk!('start');
    mic.say(2048);
    a.call.onTalk!('send');
    await until(() => engine.received.length);
    a.unmount();
});

test('nothing recorded: the Engine is not asked', async () => {
    const a = await open();
    a.call.onTalk!('start');
    a.call.onTalk!('send');
    await until(() => a.call.note?.title === 'Nothing was recorded');
    assert.equal(inputs().length, 0);
    a.unmount();
});

test('60 seconds are the most: the recording is sent by itself', async () => {
    const a = await open();
    a.call.onTalk!('start');
    mic.say(961_000);
    await a.phase('transcribing');
    // 235 packets, one after the other
    await until(() => engine.received.length, 15_000);
    assert.deepEqual(engine.received, [960_000]);
    a.unmount();
});

test('samples of another rate become 16 kHz, and packets are little-endian PCM16', async () => {
    const convert = toPcm16(48_000);
    let samples = 0;
    for (let at = 0; at < 10; at++) samples += convert(new Float32Array(480).fill(1)).length;
    assert.equal(samples, 1600);
    assert.deepEqual([...convert(new Float32Array([-1, -1, -1, 0, 0, 0]))], [-32768, 0]);
    assert.ok(Math.abs(toPcm16(44_100)(new Float32Array(44_100)).length - 16_000) <= 1);
    assert.equal(base64Of(Int16Array.from([1, -2])), Buffer.from([1, 0, 0xfe, 0xff]).toString('base64'));
    const recording = new Recording();
    recording.add(new Int16Array(700));
    recording.end();
    assert.deepEqual([(await recording.next(1, 1, 1))!.final, (await recording.next(1, 2, 1))!.final, await recording.next(1, 3, 1)], [false, true, null]);
});
