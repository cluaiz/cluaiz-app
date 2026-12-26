import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { app, devices, mic, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { useChatStore } from '../src/store/chat/useChatStore';

let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); sessionStorage.removeItem('cluaiz_open_call'); });
const open = async () => { const a = app(engine); a.call.onStart(); await a.phase('ready'); return a; };
const say = (a: ReturnType<typeof app>) => { a.call.onTalk!('start'); mic.say(2048); a.call.onTalk!('send'); };
const texts = () => useChatStore.getState().sessions['chat-a'].messages.map(message => message.text);
const call = () => [...engine.calls.values()][0];

test('mute closes the microphone at once, keeps the call, and takes no talk; the Engine is not stopped; unmute listens again', async () => {
    const a = await open();
    assert.equal(mic.open, 1);
    a.call.onPause!();
    assert.equal(mic.open, 0);
    await a.phase('paused');
    a.call.onTalk!('start');
    mic.say(4096);
    await new Promise(done => setTimeout(done, 50));
    assert.deepEqual([a.call.phase, a.call.muted, call().state, engine.count('voice.input'), engine.count('voice.pause')], ['paused', true, 'listening', 0, 0]);
    a.call.onResume!(); a.call.onResume!();
    await a.phase('ready');
    assert.deepEqual([mic.open, a.call.muted, call().state, engine.count('voice.resume')], [1, false, 'listening', 0]);
    engine.turns = [{ said: 'After it', answer: 'Yes' }];
    say(a);
    await until(() => texts().length === 2);
    assert.deepEqual(texts(), ['After it', 'Yes']);
    a.unmount();
    assert.equal(mic.open, 0);
});

test('mute while the user talks drops the recording; its numbers start again after resume', async () => {
    const a = await open();
    a.call.onTalk!('start');
    mic.say(4096);
    await until(() => engine.count('voice.input'));
    a.call.onPause!();
    await a.phase('paused');
    await until(() => engine.count('voice.resume') === 1 && call().state === 'listening');
    a.call.onResume!();
    await a.phase('ready');
    say(a);
    await until(() => engine.received.length);
    assert.deepEqual(engine.received, [2048]);
    assert.deepEqual([engine.last('voice.input').epoch, a.call.note], [2, null]);
    a.unmount();
});

const TOLD = { said: 'Tell me', answer: 'One. Two. Three.', deltas: ['One. ', 'Two. ', 'Three.'], parts: [8000, 8000, 8000], gaps: [0, 200, 200] };
for (const when of ['speaking', 'thinking'] as const) test(`mute while the call is ${when}: the answer is spoken and written to its end`, async () => {
    engine.turns = [{ ...TOLD, loads: 150 }];
    const a = await open(), before = speaker.played, stops = speaker.stopped;
    say(a);
    await a.phase(when);
    a.call.onPause!();
    assert.equal(mic.open, 0);
    await until(() => a.call.muted);
    assert.equal(a.call.phase, when);
    await a.phase('speaking');
    await a.phase('paused');
    assert.deepEqual([speaker.played - before, speaker.stopped - stops, engine.count('voice.pause'), engine.count('voice.interrupt')], [24_000, 0, 0, 0]);
    await a.call.settled();
    assert.deepEqual(texts(), ['Tell me', 'One. Two. Three.']);
    a.call.onResume!();
    await a.phase('ready');
    engine.turns = [{ said: 'After it', answer: 'Yes' }];
    say(a);
    await until(() => texts().length === 4);
    await a.call.settled();
    a.unmount();
});

test('unmute while the answer is spoken: it goes on, and the call listens after it; without a microphone the call says so', async () => {
    engine.turns = [TOLD];
    const a = await open(), before = speaker.played, { getUserMedia } = devices;
    say(a);
    await a.phase('speaking');
    a.call.onPause!();
    await until(() => a.call.muted);
    devices.getUserMedia = async () => { throw Object.assign(new Error('none'), { name: 'NotFoundError' }); };
    a.call.onResume!();
    await until(() => a.call.note?.title === 'No microphone found');
    assert.deepEqual([a.call.phase, a.call.muted], ['speaking', true]);
    devices.getUserMedia = getUserMedia;
    a.call.onResume!();
    await until(() => !a.call.muted);
    assert.deepEqual([a.call.phase, mic.open], ['speaking', 1]);
    await a.phase('ready');
    assert.equal(speaker.played - before, 24_000);
    await a.call.settled();
    a.unmount();
});

test('an agent that is done while the microphone is off is told aloud', async () => {
    engine.agents = true;
    const a = await open(), before = speaker.played, job = engine.startJob('chat-a', 'Research');
    a.call.onPause!();
    await a.phase('paused');
    engine.endJob(job, 'completed', 'Found it', { answer: 'The research is done.', parts: [8000] });
    await a.phase('speaking');
    await a.phase('paused');
    assert.deepEqual([speaker.played - before, a.call.muted, mic.open], [8000, true, 0]);
    await a.call.settled();
    a.unmount();
});

test('an unplugged microphone in the middle of an answer: the sound stops, what was written stays, and typing is free', async () => {
    engine.turns = [{ said: 'Tell me', answer: 'One. Two.', deltas: ['One. ', 'Two.'], parts: [8000, 8000], gaps: [0, 500] }];
    const a = await open(), before = speaker.played;
    say(a);
    await a.phase('speaking');
    mic.track.onended();
    await until(() => call().state === 'paused');
    await until(() => !a.call.writing());
    await a.call.settled();
    assert.equal(speaker.played, before);
    assert.deepEqual(texts(), ['Tell me', 'One. ']);
    assert.equal(a.call.phase, 'paused');
    a.unmount();
});

test('an unplugged microphone before the words are known leaves nothing waiting', async () => {
    const a = await open();
    say(a);
    await until(() => engine.received.length);
    mic.track.onended();
    await until(() => call().state === 'paused');
    await a.call.settled();
    assert.equal(a.call.writing(), false);
    a.unmount();
});

test('an unplugged microphone pauses the call and says so; resume without one says what is missing', async () => {
    const a = await open();
    mic.track.onended();
    await a.phase('paused');
    assert.deepEqual([a.call.phase, a.call.note!.title, mic.open], ['paused', 'The microphone was disconnected', 0]);
    await until(() => call().state === 'paused');
    assert.equal(engine.last('voice.pause').reason, 'device_lost');
    const { getUserMedia } = devices;
    devices.getUserMedia = async () => { throw Object.assign(new Error('none'), { name: 'NotFoundError' }); };
    a.call.onResume!();
    await until(() => a.call.note?.title === 'No microphone found');
    assert.deepEqual([a.call.phase, engine.count('voice.resume')], ['paused', 0]);
    devices.getUserMedia = getUserMedia;
    a.call.onResume!();
    await a.phase('ready');
    assert.equal(a.call.note, null);
    a.unmount();
});

test('End works while muted, also while the call resumes', async () => {
    const a = await open();
    a.call.onPause!();
    await a.phase('paused');
    a.call.onResume!();
    a.call.onEnd();
    await until(() => engine.count('voice.end'));
    await until(() => mic.open === 0);
    await a.phase('ended');
    a.unmount();
});

test('the level is that of the microphone while the user talks, of the answer while it sounds, else 0', async () => {
    engine.turns = [{ said: 'A', answer: 'B', parts: [16_000] }];
    const a = await open();
    assert.equal(a.call.level!(), 0);
    a.call.onTalk!('start');
    await a.phase('listening');
    assert.ok(a.call.level!() > 0);
    mic.say(2048);
    a.call.onTalk!('send');
    await a.phase('thinking');
    assert.equal(a.call.level!(), 0);
    await a.phase('speaking');
    assert.ok(a.call.level!() > 0);
    await a.phase('ready');
    assert.equal(a.call.level!(), 0);
    a.unmount();
});

test('"Call ended" closes by itself; an end with a reason stays', async () => {
    const a = await open();
    a.call.onEnd();
    await a.phase('ended');
    await until(() => a.call.phase === null, 6000);
    a.call.onStart();
    await a.phase('ready');
    engine.close(call());
    await a.phase('ended');
    await new Promise(done => setTimeout(done, 4500));
    assert.deepEqual([a.call.phase, a.call.note!.title], ['ended', 'The Engine closed the call']);
    a.unmount();
});

/** The user says something, and its words are in the chat as they are understood. */
const saying = async (words: string, handsFree = false) => {
    engine.turns = [{ said: words, answer: 'Yes', hears: [words] }];
    const a = app(engine, 'chat-a', {}, handsFree);
    a.call.onStart();
    await a.phase('ready');
    if (handsFree) mic.say(8000, 0); else a.call.onTalk!('start');
    mic.say(12_800);
    await until(() => texts().at(-1) === words);
    return a;
};

for (const handsFree of [false, true]) test(`microphone off in the middle of a sentence: its words come back once, are not sent and leave the chat (${handsFree ? 'hands-free' : 'a talk button'})`, async () => {
    const a = await saying('Buy milk', handsFree);
    a.call.onPause!();
    assert.deepEqual([a.unsent, texts(), mic.open], [['Buy milk'], [], 0]);
    await a.phase('paused');
    a.call.onResume!();
    await a.phase('ready');
    a.call.onPause!();
    await a.phase('paused');
    a.call.onEnd();
    await a.phase('ended');
    assert.deepEqual([a.unsent, texts(), engine.received], [['Buy milk'], [], []]);
    a.unmount();
});

test('words that arrive after the microphone went off are not shown, also not as the next thing the user says', async () => {
    const a = await saying('Buy milk'), reply = engine.reply.bind(engine), late = () => (engine as any).push(call(), 'transcript.partial', { epoch: 1, seq: 9, text: 'Buy milk and' });
    engine.reply = async body => { if (body.method === 'voice.pause') await new Promise(done => setTimeout(done, 250)); return reply(body); };
    a.call.onPause!();
    late();
    await new Promise(done => setTimeout(done, 40));
    assert.deepEqual(texts(), []);
    a.call.onResume!();
    await a.phase('ready');
    a.call.onTalk!('start');
    late();
    await new Promise(done => setTimeout(done, 40));
    assert.deepEqual([texts(), a.unsent], [[], ['Buy milk']]);
    engine.turns = [{ said: 'And bread', answer: 'Yes', hears: ['And bread'] }];
    mic.say(4096);
    await until(() => texts().at(-1) === 'And bread');
    a.call.onPause!();
    assert.deepEqual([a.unsent, texts()], [['Buy milk', 'And bread'], []]);
    a.unmount();
});

for (const [what, leave] of Object.entries({ 'the call ends': (a: ReturnType<typeof app>) => a.call.onEnd(), 'the microphone is unplugged': () => mic.track.onended() })) test(`${what} in the middle of a sentence: its words come back`, async () => {
    const a = await saying('Buy milk');
    leave(a);
    assert.deepEqual([a.unsent, texts()], [['Buy milk'], []]);
    a.unmount();
    assert.equal(a.unsent.length, 1);
});

test('another chat is opened in the middle of a sentence: its words go into no message box and no chat', async () => {
    const a = await saying('Buy milk');
    useChatStore.setState(state => ({ activeSessionId: 'chat-b', sessions: { ...state.sessions, 'chat-b': { id: 'chat-b', title: '', messages: [], hasOlderMessages: false } as any } }));
    a.props.chatId = 'chat-b'; a.render();
    await until(() => mic.open === 0);
    assert.deepEqual([a.unsent, texts(), useChatStore.getState().sessions['chat-b'].messages], [[], [], []]);
    a.unmount();
});

test('nothing understood yet, a recording that was thrown away, and words that were sent: nothing comes back', async () => {
    const a = await open();
    a.call.onTalk!('start');
    mic.say(4096);
    a.call.onPause!();
    await a.phase('paused');
    a.call.onResume!();
    await a.phase('ready');
    engine.turns = [{ said: 'Buy milk', answer: 'Yes', hears: ['Buy milk'], takes: 150 }];
    a.call.onTalk!('start');
    mic.say(4096);
    await until(() => texts().length === 1);
    a.call.onTalk!('cancel');
    assert.deepEqual([a.unsent, texts()], [[], []]);
    await a.phase('ready');
    a.call.onTalk!('start');
    mic.say(4096);
    await until(() => texts().length === 1);
    a.call.onTalk!('send');
    a.call.onPause!();
    await until(() => texts().length === 2);
    assert.deepEqual([a.unsent, texts()], [[], ['Buy milk', 'Yes']]);
    await a.call.settled();
    a.unmount();
});
