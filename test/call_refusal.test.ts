import { test } from 'node:test';
import assert from 'node:assert/strict';
import { callRefusal, speechModel, type CallSetup } from '../src/features/chat/utils/callRefusal';
import { VOICE_METHODS, voiceApi } from '../src/api/engine/voice/voice.api';
import { client } from '../src/api/client/client';

const good: CallSetup = { privateChat: false, chatModel: 'qwen', sttModel: 'whisper', ttsModel: 'kokoro', isCloud: id => id.startsWith('groq/') };
const checks = (over: Partial<{ calls: boolean | Error; mic: unknown }> = {}) => {
    const ran: string[] = [];
    return { ran, engineHasCalls: async () => { ran.push('engine'); if (over.calls instanceof Error) throw over.calls; return over.calls ?? true; },
        openMicrophone: async () => { ran.push('mic'); if (over.mic) throw over.mic; } };
};
const title = async (setup: Partial<CallSetup>, over = {}) => (await callRefusal({ ...good, ...setup }, checks(over)))!.title;

test('an Engine without voice methods is named first, and the microphone is not opened', async () => {
    const check = checks({ calls: false });
    const refusal = await callRefusal({ ...good, sttModel: null }, check);
    assert.equal(refusal!.title, 'Calls need a newer Engine');
    assert.deepEqual(check.ran, ['engine']);
});

test('each missing part has its own words', async () => {
    assert.equal(await title({ privateChat: true }), 'No calls in a private chat');
    assert.equal(await title({ chatModel: null }), 'No chat model is chosen');
    assert.match((await callRefusal({ ...good, sttModel: null }, checks()))!.hint!, /speech-to-text model/i);
    assert.match((await callRefusal({ ...good, ttsModel: 'groq/voice' }, checks()))!.hint!, /text-to-speech model/i);
    assert.match((await callRefusal({ ...good, sttModel: null, ttsModel: null }, checks()))!.hint!, /speech-to-text.*text-to-speech/i);
});

test('speech models that are installed are enough; the one chosen in Settings comes first', () => {
    assert.equal(speechModel('kokoro', ['piper', 'kokoro']), 'kokoro');
    assert.equal(speechModel(null, ['piper', 'kokoro']), 'piper');
    assert.equal(speechModel('', []), undefined);
    assert.equal(speechModel(undefined, undefined), undefined);
});

test('a failed check is an error with Try again, not "newer Engine"', async () => {
    const refusal = await callRefusal(good, checks({ calls: new Error('Engine did not answer') }));
    assert.deepEqual([refusal!.failed, refusal!.retry, refusal!.hint], [true, true, 'Engine did not answer']);
});

test('microphone: blocked, missing and busy are told apart', async () => {
    const named = (name: string) => Object.assign(new Error('x'), { name });
    assert.equal(await title({}, { mic: named('NotAllowedError') }), 'Microphone is blocked');
    assert.equal(await title({}, { mic: named('NotFoundError') }), 'No microphone found');
    assert.equal(await title({}, { mic: named('NotReadableError') }), 'The microphone cannot be opened');
});

test('with everything there nothing is refused, also with a chat model in the cloud', async () => {
    assert.equal(await callRefusal(good, checks()), null);
    assert.equal(await callRefusal({ ...good, chatModel: 'groq/llama' }, checks()), null);
});

test('the Engine has calls only when it lists every voice method', async t => {
    let reply: unknown;
    const post = t.mock.method(client, 'post', async (_: string, body: any) => ({ jsonrpc: '2.0', id: body.id, ...(reply as object) }));
    reply = { result: { methods: VOICE_METHODS.map(name => ({ name })) } };
    assert.equal(await voiceApi.available(), true);
    assert.deepEqual((post.mock.calls[0].arguments[1] as any).params, { group: 'voice' });
    for (const methods of [[], [{ name: 'voice.start' }], undefined, 'x']) {
        reply = { result: { methods } };
        assert.equal(await voiceApi.available(), false);
    }
    reply = { error: { code: -32601, message: 'no such method' } };
    assert.equal(await voiceApi.available(), false);
    reply = { error: { code: -32000, message: 'broken' } };
    await assert.rejects(voiceApi.available(), /broken/);
});
