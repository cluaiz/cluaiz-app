// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { app, mic, newWindow, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { useChatStore } from '../src/store/chat/useChatStore';
import { keepAnswers } from '../src/store/chat/answerEnd';

let engine: FakeVoiceEngine;
beforeEach(() => { engine = new FakeVoiceEngine(); newWindow(); Object.assign(speaker, { played: 0, stopped: 0, speed: 20 }); });
const open = async (chatId: string | null = 'chat-a') => { const a = app(engine, chatId); a.call.onStart(); await a.phase('ready'); return a; };
const say = async (a: ReturnType<typeof app>) => { const before = engine.received.length; a.call.onTalk!('start'); mic.say(2048); a.call.onTalk!('send'); await until(() => engine.received.length > before); };
const shown = (id = 'chat-a') => useChatStore.getState().sessions[id].messages.map(message => [message.sender, message.text]);
const saved = (id = 'chat-a') => engine.view(id).map(message => [message.sender, message.text]);
/** A chat in which the App saved typed messages. */
const typed = () => { engine.logs.set('chat-a', []); engine.log('chat-a', 'app.message', { msg_id: 'm1', message: { id: 'm1', sender: 'user', text: 'Typed before', date: 1, time: '' } }); };

test('one turn: words, answer and voice in order; every part is reported once and the call listens again', async () => {
    engine.turns = [{ said: 'What time is it?', answer: 'It is noon.', parts: [1600, 1600, 800], takes: 150 }];
    const a = await open(), phases: string[] = [];
    await say(a);
    await until(() => { if (phases.at(-1) !== a.call.phase) phases.push(a.call.phase!); return a.call.phase === 'ready'; });
    assert.deepEqual(phases, ['transcribing', 'thinking', 'voicing', 'speaking', 'ready']);
    assert.equal(speaker.played, 4000);
    assert.deepEqual(engine.asked.filter(item => item.method === 'voice.played').map(item => [item.params.chunk, item.params.samples, item.params.complete]), [[1, 1600, true], [2, 1600, true], [3, 800, true]]);
    assert.deepEqual([a.call.note, engine.received.length], [null, 1]);
    a.unmount();
});

test('a pause between two parts is not the end: the call goes on speaking until voice.listen', async () => {
    engine.turns = [{ said: 'A', answer: 'B', parts: [800, 160], gaps: [0, 1200] }];
    const a = await open();
    await say(a);
    await a.phase('speaking');
    await until(() => speaker.played === 800);
    await new Promise(done => setTimeout(done, 100));
    assert.equal(a.call.phase, 'speaking');
    await a.phase('ready');
    assert.equal(speaker.played, 960);
    a.unmount();
});

test('a new chat: the Engine keeps the view, so the App reads the texts and writes nothing', async () => {
    engine.turns = [{ said: 'First', answer: 'Answer one' }, { said: 'Second', answer: 'Answer two' }];
    const a = await open(null), id = useChatStore.getState().activeSessionId!;
    a.props.chatId = id; a.render();
    for (const size of [2, 4]) { await say(a); await a.phase('ready'); await until(() => shown(id).length === size); }
    await a.call.settled();
    const texts = [['user', 'First'], ['assistant', 'Answer one'], ['user', 'Second'], ['assistant', 'Answer two']];
    assert.deepEqual([shown(id), saved(id), engine.count('sessions.put_messages')], [texts, texts, 0]);
    // The view holds the same ids after a reload
    assert.deepEqual(useChatStore.getState().sessions[id].messages.map(message => message.id), engine.view(id).map(message => message.id));
    a.unmount();
});

test('a chat with typed messages: the spoken texts are saved once, also when they are read again', async () => {
    typed();
    engine.turns = [{ said: 'Spoken', answer: 'Reply' }];
    engine.lose['sessions.messages'] = 1;
    const a = await open();
    await say(a);
    await a.phase('ready');
    await until(() => saved().length === 3);
    await a.call.settled();
    assert.deepEqual(saved(), [['user', 'Typed before'], ['user', 'Spoken'], ['assistant', 'Reply']]);
    assert.deepEqual(shown(), [['user', 'Spoken'], ['assistant', 'Reply']]);
    assert.equal(new Set(engine.view('chat-a').map(message => message.id)).size, 3);
    a.unmount();
});

test('talking over the answer stops it, keeps the new words, and nothing of the old turn is heard later', async () => {
    speaker.speed = 1;
    engine.turns = [{ said: 'Long one', answer: 'Very long', parts: Array(30).fill(1600) }, { said: 'Stop that', answer: 'Fine.', parts: [160] }];
    const a = await open();
    await say(a);
    await a.phase('speaking');
    a.call.onTalk!('start');
    await a.phase('listening');
    assert.ok(speaker.stopped > 0);
    const before = speaker.played;
    mic.say(3000);
    a.call.onTalk!('send');
    await until(() => shown().some(([, text]) => text === 'Fine.'));
    await a.phase('ready');
    assert.deepEqual(engine.received, [2048, 3000]);
    assert.equal(engine.last('voice.interrupt').reason, 'speech');
    assert.equal(speaker.played, before + 160);
    a.unmount();
});

test('Stop before the words are known ends that turn, and the call listens', async () => {
    engine.turns = [{ said: 'Never mind', answer: 'x', takes: 150 }];
    const a = await open();
    await say(a);
    a.call.onStopTurn!();
    await a.phase('ready');
    await until(() => engine.count('voice.interrupt') === 1);
    await new Promise(done => setTimeout(done, 350));
    assert.deepEqual([a.call.phase, speaker.played, engine.last('voice.interrupt').reason], ['ready', 0, 'manual']);
    a.unmount();
});

test('a stopped question stays in the chat without an empty answer', async () => {
    typed();
    engine.turns = [{ said: 'Question', answer: 'x', takes: 400 }];
    const a = await open();
    await say(a);
    await a.phase('thinking');
    a.call.onStopTurn!();
    await until(() => shown().length === 1);
    await a.call.settled();
    assert.deepEqual(saved(), [['user', 'Typed before'], ['user', 'Question']]);
    a.unmount();
});

const ends: [string, object, string, RegExp][] = [
    ['speech that was not clear', { said: '' }, 'That was not clear', /again/],
    ['an answer that is only written', { said: 'A', answer: 'B', textOnly: { role: 'tts', reason: 'nothing_to_speak', retryable: false } }, 'Nothing to read aloud', /in the chat/],
    ['a model that failed', { said: 'A', error: { role: 'chat', reason: 'worker_failed', retryable: true } }, 'The chat model failed', /again/],
    ['a voice that stopped half way', { said: 'A', answer: 'B', parts: [800, 160], notes: [{ type: 'voice.shortened', data: { role: 'tts', reason: 'deadline', retryable: true, spoken_ms: 50, spoken_characters: null, characters: 90 } }] }, 'The voice stopped half way', /too long.*in the chat/],
    ['an answer too long to speak', { said: 'A', answer: 'B', notes: [{ type: 'voice.shortened', data: { reason: 'too_long', spoken_characters: 10, characters: 90 } }] }, 'Only the beginning was spoken', /in the chat/],
];
for (const [name, turn, title, hint] of ends) test(`${name}: the strip says so and the call goes on`, async () => {
    engine.turns = [turn, { said: 'Next', answer: 'Works' }];
    const a = await open();
    await say(a);
    await until(() => a.call.phase === 'ready' && a.call.note);
    assert.equal(a.call.note!.title, title);
    assert.match(a.call.note!.hint!, hint);
    if ('parts' in turn) assert.equal(speaker.played, 960);
    await say(a);
    await a.phase('ready');
    await until(() => shown().some(([, text]) => text === 'Works'));
    assert.equal(a.call.note, null);
    a.unmount();
});

test('lost answers of events, played and interrupt change nothing for the user', async () => {
    engine.turns = [{ said: 'A', answer: 'B', parts: [800, 800] }];
    Object.assign(engine.lose, { 'voice.events': 1, 'voice.played': 1 });
    const a = await open();
    await say(a);
    await a.phase('speaking');
    await a.phase('ready');
    assert.equal(speaker.played, 1600);
    a.unmount();
});

const streamed = { said: 'Tell me', answer: 'One. Two. Three.', deltas: ['One. ', 'Two. ', 'Three.'], parts: [320, 320, 320], takes: 60 };
for (const own of [false, true]) test(`an answer in sentences: heard and shown while it is written, saved once (${own ? 'the App' : 'the Engine'} keeps the view)`, async () => {
    if (own) typed();
    // Each sentence stays long enough to be seen before the next one comes
    engine.turns = [{ ...streamed, gaps: [400, 400, 400] }];
    const a = await open(), steps: string[] = [];
    let early = false;
    await say(a);
    await until(() => {
        const last = useChatStore.getState().sessions['chat-a'].messages.at(-1);
        if (last?.sender === 'assistant' && steps.at(-1) !== `${last.live}:${last.text}`) steps.push(`${last.live}:${last.text}`);
        // Nothing waits for the whole answer
        if (last?.live) { early ||= speaker.played > 0; assert.ok(a.call.writing()); }
        return a.call.phase === 'ready';
    });
    await a.call.settled();
    // Nothing unfinished is saved, not even for a moment
    const written = engine.asked.filter(item => item.method === 'sessions.put_messages').flatMap(item => item.params.messages).filter(message => message.sender === 'assistant');
    assert.deepEqual(written.map(message => message.text), own ? ['One. Two. Three.'] : []);
    assert.deepEqual([...new Set(steps)].filter(step => step.startsWith('true')), ['true:One. ', 'true:One. Two. ']);
    assert.ok(early);
    const turn = [['user', 'Tell me'], ['assistant', 'One. Two. Three.']];
    assert.deepEqual([shown(), saved(), a.call.writing()], [turn, own ? [['user', 'Typed before'], ...turn] : turn, false]);
    const rows = useChatStore.getState().sessions['chat-a'].messages;
    assert.ok(rows.every(message => !message.live && !message.id.includes('live')));
    assert.deepEqual(rows.map(message => message.id), engine.view('chat-a').map(message => message.id).slice(own ? 1 : 0));
    a.unmount();
});

test('an answer stopped in its middle keeps what was written, once', async () => {
    typed();
    engine.turns = [{ ...streamed, gaps: [0, 40, 1500] }];
    const a = await open();
    await say(a);
    await until(() => shown().at(-1)?.[1] === 'One. Two. ');
    a.call.onStopTurn!();
    await until(() => saved().length === 3);
    await a.call.settled();
    assert.deepEqual(saved().slice(1), [['user', 'Tell me'], ['assistant', 'One. Two. ']]);
    assert.deepEqual(shown(), saved().slice(1));
    a.unmount();
});

test('an answer that ended early says so, and an unknown event changes nothing', async () => {
    engine.turns = [{ ...streamed, notes: [{ type: 'voice.sparkle', data: { much: true } }, { type: 'voice.shortened', data: { role: 'chat', reason: 'deadline', retryable: true, spoken_ms: 60, spoken_characters: null, characters: 16 } }] }];
    const a = await open();
    await say(a);
    await until(() => a.call.phase === 'ready' && a.call.note);
    assert.equal(a.call.note!.title, 'The answer ended early');
    await a.call.settled();
    assert.equal(speaker.played, 960);
    a.unmount();
});

test('an empty answer: the strip says so, the question stays, and the call goes on', async () => {
    engine.turns = [{ said: 'Hm', answer: '' }];
    const a = await open();
    await say(a);
    await until(() => a.call.phase === 'ready' && a.call.note);
    assert.deepEqual([a.call.note!.title, a.call.note!.hint], ['No answer came', 'You can go on talking']);
    await a.call.settled();
    assert.deepEqual(shown(), [['user', 'Hm']]);
    a.unmount();
});

test('text after the last spoken sentence grows the answer without sound', async () => {
    engine.turns = [{ ...streamed, answer: 'One. Two. Three.\n\n| a |', rest: '\n\n| a |' }];
    const a = await open();
    await say(a);
    await a.phase('speaking');
    await a.phase('ready');
    await a.call.settled();
    assert.deepEqual(shown(), [['user', 'Tell me'], ['assistant', 'One. Two. Three.\n\n| a |']]);
    assert.equal(speaker.played, 960);
    a.unmount();
});

for (const kind of ['new', 'typed'] as const) test(`a spoken answer is told once to who saves what it holds, with the id it has in the chat (${kind})`, async () => {
    if (kind === 'typed') typed();
    engine.turns = [{ said: 'First', answer: 'Answer one' }, { said: 'Second', answer: 'Answer two' }];
    const told: unknown[][] = [], open_ = { id: 'x' } as any;
    const end = keepAnswers({ asked: () => open_, ended: async (chat, id, asked) => { told.push([chat, useChatStore.getState().sessions[chat].messages.find(message => message.id === id)?.text, asked === open_]); } });
    try {
        const a = await open(kind === 'new' ? null : 'chat-a'), id = useChatStore.getState().activeSessionId ?? 'chat-a';
        if (kind === 'new') { a.props.chatId = id; a.render(); }
        const chat = a.props.chatId!;
        for (const size of [2, 4]) { await say(a); await a.phase('ready'); await until(() => shown(chat).length === size); }
        await a.call.settled();
        await new Promise(done => setTimeout(done, 50));
        assert.deepEqual(told, [[chat, 'Answer one', true], [chat, 'Answer two', true]]);
        a.unmount();
    } finally { end(); }
});
