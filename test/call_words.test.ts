import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { app, mic, speaker, until } from './helpers/callHarness';
import { view } from './helpers/fakePage';
import { FakeVoiceEngine, type FakeTurn } from './helpers/fakeVoiceEngine';
import { useChatStore } from '../src/store/chat/useChatStore';
import { useSpeechHighlightStore } from '../src/store/chat/useSpeechHighlightStore';

/** The spoken word in a call: from the sound that is really played to the mark on the page. */
let engine: FakeVoiceEngine;
/** Every state of the page while the answer is marked, each once: the word and the dim rest. */
let seen: [string | null, string | null][];
let unwatch = () => {};
const answers = () => (useChatStore.getState().sessions['chat-a']?.messages ?? []).filter(message => message.sender === 'assistant');
beforeEach(() => {
    engine = new FakeVoiceEngine(); sessionStorage.removeItem('cluaiz_open_call'); Object.assign(speaker, { played: 0, stopped: 0, speed: 1 });
    view.clear(); seen = []; unwatch();
    const look = () => { const now: [string | null, string | null] = [view.word, view.rest]; if (JSON.stringify(seen.at(-1)) !== JSON.stringify(now)) seen.push(now); };
    const chat = useChatStore.subscribe(() => { view.rows(answers()); look(); }), word = useSpeechHighlightStore.subscribe(look);
    unwatch = () => { chat(); word(); };
});
const nap = (ms: number) => new Promise(done => setTimeout(done, ms));
const open = async () => { const a = app(engine, 'chat-a'); a.call.onStart(); await a.phase('ready'); return a; };
const say = async (a: ReturnType<typeof app>) => { const before = engine.received.length; a.call.onTalk!('start'); mic.say(2048); a.call.onTalk!('send'); await until(() => engine.received.length > before); };
const typed = () => { engine.logs.set('chat-a', []); engine.log('chat-a', 'app.message', { msg_id: 'm1', message: { id: 'm1', sender: 'user', text: 'Typed before', date: 1, time: '' } }); };
const plain = () => assert.deepEqual([view.word, view.rest, useSpeechHighlightStore.getState().activeMessageId], [null, null, null]);
/** The marked words one after the other. */
const words = () => seen.map(([word]) => word).filter((word, at, all) => word && word !== all[at - 1]);

for (const own of [true, false]) test(`each word is marked once, in order, what follows is dim, and at the end all is normal (${own ? 'the App' : 'the Engine'} keeps the view)`, async () => {
    if (own) typed();
    engine.turns = [{ said: 'Hi', answer: 'One two three. Four five.', deltas: ['One two three. ', 'Four five.'], parts: [9600, 6400] }];
    const a = await open();
    await say(a);
    await a.phase('speaking');
    await a.phase('ready');
    plain();
    assert.deepEqual(words(), ['One', 'two', 'three', 'Four', 'five']);
    const marked = seen.map(([word]) => Boolean(word)), first = marked.indexOf(true), last = marked.lastIndexOf(true);
    // Dim from the first letter on, and never a moment without the mark until the end, though the row got another id
    assert.ok(seen.slice(0, first).some(([, rest]) => rest?.startsWith('One')), JSON.stringify(seen));
    assert.ok(seen.slice(first, last + 1).every(([word]) => word), JSON.stringify(seen));
    for (const [word, rest] of seen.slice(first, last + 1)) if (word === 'two') assert.match(rest!, /^ three\./);
    await a.call.settled();
    assert.equal(answers().length, 1);
    assert.ok(!answers()[0].id.startsWith('voice-live-'));
    a.unmount();
});

test('the mark is where the sound is: three parts of one sentence, the last one late', async () => {
    engine.turns = [{ said: 'Hi', answer: 'One two three four five six.', deltas: ['One two three four five six.'], sentences: [1, 1, 1], parts: [4800, 4800, 4800], gaps: [10, 10, 1200] }];
    const a = await open();
    await say(a);
    await a.phase('speaking');
    await nap(900);
    // Two of three parts are over and the third is not here: the mark waits and does not run to the end
    const waits = view.word;
    await nap(150);
    assert.equal(view.word, waits);
    assert.ok(['two', 'three', 'four', 'five'].includes(waits!), String(waits));
    await a.phase('ready');
    assert.equal(words().at(-1), 'six');
    a.unmount();
});

for (const how of ['Stop', 'the user talks', 'the microphone is unplugged', 'End'] as const) test(`${how} in the middle: everything is normal at once and stays so`, async () => {
    engine.turns = [{ said: 'Hi', answer: 'One two three four. Five six.', deltas: ['One two three four. ', 'Five six.'], parts: [24000, 8000] }];
    const a = await open();
    await say(a);
    await until(() => view.word === 'two', 4000);
    if (how === 'Stop') a.call.onStopTurn!(); else if (how === 'the user talks') a.call.onTalk!('start'); else if (how === 'the microphone is unplugged') mic.track.onended(); else a.call.onEnd();
    plain();
    seen = [];
    await nap(400);
    assert.deepEqual(words(), []);
    plain();
    a.unmount();
});

test('microphone off in the middle: the answer goes on aloud, and so does its mark, to the last word', async () => {
    engine.turns = [{ said: 'Hi', answer: 'One two three four. Five six.', deltas: ['One two three four. ', 'Five six.'], parts: [24000, 8000] }];
    const a = await open();
    await say(a);
    await until(() => view.word === 'two', 4000);
    a.call.onPause!();
    await a.phase('paused');
    assert.deepEqual(words(), ['One', 'two', 'three', 'four', 'Five', 'six']);
    plain();
    a.unmount();
});

test('a table that is not read: the mark goes from the sentence before it to the one after it', async () => {
    const deltas = ['Look here. ', '\n| a | b |\n', 'That is all.'];
    engine.turns = [{ said: 'Hi', answer: deltas.join(''), deltas, spoken: ['Look here.', '', 'That is all.'], sentences: [1, 3], parts: [6400, 6400] }];
    const a = await open();
    await say(a);
    await a.phase('speaking');
    await a.phase('ready');
    assert.deepEqual(words(), ['Look', 'here', 'That', 'is', 'all']);
    a.unmount();
});

test('the voice reads other words than are written: the mark is on the written ones', async () => {
    engine.turns = [{ said: 'Hi', answer: 'It weighs 2 kg now.', deltas: ['It weighs 2 kg now.'], spoken: ['It weighs two kilograms now.'], parts: [12800] }];
    const a = await open();
    await say(a);
    await a.phase('speaking');
    await a.phase('ready');
    assert.deepEqual(words(), ['It', 'weighs', '2', 'kg', 'now']);
    a.unmount();
});

test('a voice that knows its times: the mark follows them, also when they come in two parts and signs stand alone', async () => {
    // "It" lasts for most of the first second: by its length it would be over after a tenth
    engine.turns = [{ said: 'Hi', answer: 'It – weighs 2 kg now.', deltas: ['It – weighs 2 kg now.'], spoken: ['It – weighs two kilograms now.'], sentences: [1, 1], parts: [16000, 16000], gaps: [10, 10],
        times: [[[0, 0, 800], [2, 800, 1000]], [[3, 1000, 1700], [4, 1700, 1850], [5, 1850, 2000]]] }];
    const a = await open(), at: Record<string, number> = {}, from = { ms: 0 };
    const stop = useSpeechHighlightStore.subscribe(() => { from.ms ||= performance.now(); if (view.word) at[view.word] ??= performance.now() - from.ms; });
    await say(a);
    await a.phase('speaking');
    await a.phase('ready');
    stop();
    assert.deepEqual(words(), ['It', 'weighs', '2', 'kg', 'now']);
    const far = Object.entries({ weighs: 800, 2: 1000, kg: 1700, now: 1850 }).filter(([word, ms]) => Math.abs(at[word] - at.It - ms) > 90);
    assert.deepEqual(far, [], JSON.stringify(at));
    a.unmount();
});

test('an Engine that sends no sentences: the whole answer is one, and each word is marked', async () => {
    engine.turns = [{ said: 'Hi', answer: 'One two three.', parts: [9600] }];
    const a = await open();
    await say(a);
    await a.phase('speaking');
    await a.phase('ready');
    assert.deepEqual(words(), ['One', 'two', 'three']);
    a.unmount();
});

test('ten sentences: the mark is not further behind at the end than at the beginning', async () => {
    speaker.speed = 4;
    const deltas = Array.from({ length: 10 }, (_, at) => `Word${at} goes on here. `);
    engine.turns = [{ said: 'Hi', answer: deltas.join(''), deltas, parts: deltas.map((_, at) => at % 2 ? 9600 : 16000), takes: 5 }];
    const a = await open(), late: number[] = [];
    await say(a);
    const heard = new Map<number, number>(), stop = useSpeechHighlightStore.subscribe(({ sentenceIndex }) => { if (sentenceIndex > 0 && !heard.has(sentenceIndex)) heard.set(sentenceIndex, performance.now()); });
    await a.phase('speaking');
    await until(() => a.call.phase === 'ready', 6000);
    stop();
    const times = [...heard.values()], lengths = deltas.map((_, at) => (at % 2 ? 600 : 1000) / speaker.speed);
    assert.equal(times.length, 10);
    let due = times[0];
    for (let at = 1; at < 10; at++) { due += lengths[at - 1]; late.push(Math.round(times[at] - due)); }
    assert.ok(late.every(ms => Math.abs(ms) < 60), `late by (ms): ${late}`);
    a.unmount();
});

test('the next answer begins dim again, and a word of the last one is not marked', async () => {
    const turn = (answer: string): FakeTurn => ({ said: 'Hi', answer, deltas: [answer], parts: [4800] });
    engine.turns = [turn('One two.'), turn('One three.')];
    const a = await open();
    for (const last of ['two', 'three']) {
        seen = [];
        await say(a);
        await a.phase('speaking');
        await a.phase('ready');
        assert.deepEqual(words(), ['One', last]);
    }
    a.unmount();
});
