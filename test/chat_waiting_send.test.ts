// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md)
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { mic, newWindow, speaker, until } from './helpers/callHarness';
import { FakeVoiceEngine } from './helpers/fakeVoiceEngine';
import { ChatWindow } from '../packages/ui/src/chat/ChatWindow';
import { ChatWindowComposer } from '../packages/ui/src/chat/ChatWindowComposer';
import { useChatSession } from '../packages/ui/src/chat/useChatSession';
import { ChatWorkspace } from '../src/features/chat/components/ChatWorkspace';
import { useChatStore } from '../src/store/chat/useChatStore';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { useEngineStore } from '../src/store/engine/useEngineStore';

/**
 * The real ChatWorkspace and its real message box, with Send and the Retry of its messages, while the words of a stopped
 * call are on the way to the chat. The hook runtime draws nothing: what it would draw is read from the elements. Only the
 * editable field is a stand-in: a list of texts and chips.
 */
const element = (type: unknown, props: object) => ({ type, props });
Object.assign((runtime as any).default, { jsx: element, jsxs: element, createElement: element, useImperativeHandle: (ref: any, make: () => object) => { if (typeof ref === 'function') ref(make()); else if (ref) ref.current = make(); } });
const find = (node: any, has: (props: any) => boolean): any => {
    if (Array.isArray(node)) { for (const child of node) { const hit = find(child, has); if (hit) return hit; } return null; }
    if (!node?.props) return null;
    return has(node.props) ? node.props : find(Object.values(node.props).filter(value => value && typeof value === 'object'), has);
};
Object.assign(globalThis, { requestAnimationFrame: (run: () => void) => setTimeout(run), cancelAnimationFrame: clearTimeout, CSS: { supports: () => false, escape: (text: string) => text }, document: Object.assign(new EventTarget(), { body: { style: {} }, querySelector: () => null }) });
const nap = (ms: number) => new Promise(done => setTimeout(done, ms));
const message = (id: string, sender: string, text: string, more = {}) => ({ id, sender, text, date: 1, time: '', ...more }) as any;
const A = () => [message('a1', 'user', 'A question'), message('a2', 'assistant', 'Request failed: x', { finishReason: 'error' })];
const B = () => [message('b1', 'user', 'B question'), message('b2', 'assistant', 'B good answer')];
const texts = (id: string) => useChatStore.getState().sessions[id].messages.map(item => item.text);
const saved = (id: string) => engine.view(id).map(item => item.text);

const chipText = (chip: any) => chip.type === 'quote' ? `"${chip.quote}"` : chip.type === 'folder' ? `@[${chip.rawPath}/]` : `@[${chip.rawPath ?? chip.name}]`;
class Field {
    parts: any[] = [];
    clear() { this.parts = []; }
    focus() {}
    insertText(text: string) { this.parts.push(text); }
    insertChip(chip: any) { this.parts.push(chip, ' '); }
    getSerializedContent() {
        const chips = this.parts.filter(part => typeof part !== 'string');
        return { text: this.parts.map(part => typeof part === 'string' ? part : ` ${chipText(part)} `).join('').replace(/[ \t]+/g, ' ').trim(),
            quotes: chips.filter(chip => chip.type === 'quote').map(({ quote, messageIndex }) => ({ quote, messageIndex })),
            files: chips.filter(chip => chip.type !== 'skill' && chip.type !== 'quote').map(chip => ({ path: chip.rawPath, name: chip.name, lineRange: chip.lineRange })), skills: chips.filter(chip => chip.type === 'skill').map(chip => chip.name) };
    }
}

let engine: FakeVoiceEngine, view: any, box: any, field: Field, last: Promise<unknown>;
const show = () => {
    view = (runtime as any).mount(() => { queueMicrotask(() => box?.render()); return (ChatWorkspace as any)({}); });
    box = (runtime as any).mount(() => (ChatWindowComposer as any)({ ...chat(), onSend: (text: string, extra: any) => last = chat().onSend(text, extra) }));
    find(box.out, props => 'onDropSnippet' in props).ref.current = field = new Field();
};
/** React does this when a view goes away. */
const hide = () => { const ref = chat().composerRef; view.unmount(); find(box.out, props => 'onDropSnippet' in props).ref.current = null; box.unmount(); box = null; ref.current = null; };
const written = () => field.getSerializedContent().text;
const staged = () => find(box.out, props => 'attachments' in props && 'onRemove' in props)?.attachments.map((item: any) => item.name) ?? [];
beforeEach(() => {
    newWindow();
    speaker.speed = 20;
    engine = new FakeVoiceEngine();
    globalThis.fetch = engine.fetch as typeof fetch;
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: 8011 });
    useEngineStore.setState({ permissions: { chat_models: { text: 'chat' }, stt_models: { audio: 'stt' }, tts_models: { audio: 'tts' } }, initEngineSettings: async () => {} } as any);
    for (const [id, rows] of [['chat-a', A()], ['chat-b', B()]] as const) {
        engine.logs.set(id, []);
        for (const row of rows) engine.log(id, 'app.message', { msg_id: row.id, message: row });
    }
    const session = (id: string, messages: any[]) => ({ id, title: id, messages, hasOlderMessages: false });
    useChatStore.setState({ activeSessionId: 'chat-a', streamingSessionId: null, sessions: { 'chat-a': session('chat-a', A()), 'chat-b': session('chat-b', B()) } } as any);
    show();
});
afterEach(() => { chat().call.onEnd(); hide(); });
const chat = () => find(view.out, props => 'onSend' in props && 'messages' in props);
const phase = (wanted: string) => until(() => chat().call.phase === wanted);
/** A spoken turn that was stopped while the chat model loads: its words come into the chat `loads` ms later. */
const stopped = async (loads: number) => {
    engine.turns = [{ said: 'Spoken', answer: 'Aloud', loads }];
    chat().call.onStart();
    await phase('ready');
    chat().call.onTalk('start');
    mic.say(2048);
    chat().call.onTalk('send');
    await phase('thinking');
    chat().call.onStopTurn();
    await phase('ready');
};
const type = (text: string) => { field.clear(); field.insertText(text); };
const press = () => find(box.out, props => 'onSubmit' in props).onSubmit();
/** Send as the box does it, with the result that the box gets. */
const sent = () => { press(); return last; };
const go = { send: () => { type('Typed in A'); return sent(); }, retry: () => chat().messages.at(-1).onRetry() };

for (const what of ['send', 'retry'] as const) test(`${what} waits in chat A and the user opens chat B: B stays as it is, and nothing is lost`, async () => {
    await stopped(2500);
    const going = go[what]();
    await nap(300);
    useChatStore.setState({ activeSessionId: 'chat-b' });
    const result = await Promise.race([going, nap(5000).then(() => 'still waiting')]);
    if (what === 'send') assert.deepEqual([result, written()], [false, 'Typed in A']);
    await nap(3000);
    assert.deepEqual([texts('chat-b'), saved('chat-b')], [['B question', 'B good answer'], ['B question', 'B good answer']]);
    assert.deepEqual([texts('chat-a').slice(0, 2), saved('chat-a').slice(0, 2)], [['A question', 'Request failed: x'], ['A question', 'Request failed: x']]);
    assert.equal(engine.asked.filter(item => /delete/.test(item.method)).length, 0);
});

for (const what of ['send', 'retry'] as const) test(`${what} waits in chat A and the user stays: it goes out once, behind the spoken words`, async () => {
    await stopped(1200);
    const first = go[what]();
    await nap(100);
    void go[what]();
    await first;
    await nap(300);
    const rows = texts('chat-a'), asked = what === 'send' ? 'Typed in A' : 'A question';
    assert.equal(rows.filter(text => text === asked).length, 1);
    assert.ok(rows.indexOf('Spoken') >= 0 && rows.indexOf('Spoken') < rows.indexOf(asked), rows.join(' | '));
});

test('a chat without a spoken turn does not wait for the words of another one', async () => {
    await stopped(4000);
    useChatStore.setState({ activeSessionId: 'chat-b' });
    await nap(100);
    const from = Date.now();
    await go.send();
    assert.ok(Date.now() - from < 1000);
    assert.ok(texts('chat-b').includes('Typed in A'));
});

test('the user talks again while a message waits: it is not sent into the turn, and the text stays', async () => {
    await stopped(1200);
    const going = go.send();
    await nap(200);
    chat().call.onTalk('start');
    await phase('listening');
    assert.equal(await going, false);
    assert.equal(written(), 'Typed in A');
    assert.ok(!texts('chat-a').includes('Typed in A'));
    chat().call.onTalk('cancel');
});

test('Retry while another chat is answering deletes nothing', async () => {
    useChatStore.setState({ streamingSessionId: 'chat-b' });
    await nap(20);
    await go.retry();
    assert.deepEqual(texts('chat-a'), ['A question', 'Request failed: x']);
});

const file = (name: string) => new File(['x'], name, { type: 'text/plain' });
const newChat = () => document.dispatchEvent(new CustomEvent('start-new-chat'));
const inB = () => useChatStore.setState({ activeSessionId: 'chat-b' });
/** Text with a project file and a skill, and two files, as the user would send it. */
const fill = () => {
    type('ok look at');
    field.insertChip({ type: 'folder', rawPath: 'src', name: 'src' });
    field.insertChip({ type: 'skill', name: 'review' });
    field.insertText('please');
    chat().composerRef.current.stageFiles([file('a.txt'), file('b.txt')]);
};
const FILLED = 'ok look at @[src/] @[review] please', chips = () => field.parts.filter(part => typeof part !== 'string').map(part => [part.type, part.rawPath ?? part.name]);
const CHIPS = [['folder', 'src'], ['skill', 'review']], FILES = ['a.txt', 'b.txt'];

test('New chat empties the box while a message waits: text, chips and files come back', async () => {
    await stopped(2500);
    fill();
    await nap(20);
    const going = sent();
    await nap(200);
    newChat();
    assert.equal(written(), '');
    assert.equal(await going, false);
    await nap(50);
    assert.deepEqual([written(), chips(), staged().sort()], [FILLED, CHIPS, FILES]);
});

test('what was written after New chat stays above the message that came back, also when it contains its words', async () => {
    await stopped(2500);
    const going = (type('ok'), sent());
    await nap(200);
    // The wait ends with the chat, so the new words are there before the box hears of it
    chat().composerRef.current.clear();
    field.insertText('book');
    inB();
    assert.equal(await going, false);
    await nap(50);
    assert.equal(written(), 'book\nok');
});

test('files without a text come back too', async () => {
    await stopped(2500);
    chat().composerRef.current.stageFiles([file('a.txt')]);
    await nap(20);
    const going = sent();
    await nap(200);
    newChat();
    assert.equal(await going, false);
    await nap(50);
    assert.deepEqual([written(), staged()], ['', ['a.txt']]);
});

test('the chat is deleted while its message waits: the message is in the box once', async () => {
    await stopped(2500);
    fill();
    await nap(20);
    const going = sent();
    await nap(200);
    const { 'chat-a': _, ...sessions } = useChatStore.getState().sessions;
    useChatStore.setState({ activeSessionId: null, sessions });
    assert.equal(await going, false);
    await nap(50);
    assert.deepEqual([written(), staged().sort()], [FILLED, FILES]);
});

for (const [when, wait] of [['before', 0], ['after', 100]] as const) test(`another project chat replaces the whole view, and its box is there ${when} the message is given back`, async () => {
    await stopped(2500);
    fill();
    await nap(20);
    void sent();
    await nap(200);
    const { call } = chat();
    inB();
    hide();
    if (wait) await nap(wait);
    show();
    view.render();
    await nap(100);
    assert.deepEqual([written(), chips(), staged().sort()], [FILLED, CHIPS, FILES]);
    assert.deepEqual(texts('chat-b'), ['B question', 'B good answer']);
    // It is handed over once
    hide();
    show();
    view.render();
    await nap(50);
    assert.deepEqual([written(), staged()], ['', []]);
    call.onEnd();
});

test('words and files added while the message waits are not cleared with it', async () => {
    await stopped(1500);
    fill();
    await nap(20);
    const going = sent();
    await nap(200);
    field.insertText(' and then this');
    field.insertChip({ type: 'file', rawPath: 'later.ts', name: 'later.ts' });
    chat().composerRef.current.stageFiles([file('later.txt')]);
    assert.equal(await going, true);
    await nap(50);
    assert.deepEqual([written(), chips(), staged()], ['and then this @[later.ts]', [['file', 'later.ts']], ['later.txt']]);
    assert.ok(texts('chat-a').some(text => text.startsWith('ok look at')));
});

test('a queued message that is refused comes back with its files', async () => {
    useChatStore.setState({ streamingSessionId: 'chat-a' });
    await nap(20);
    fill();
    await nap(20);
    press();
    await nap(20);
    assert.deepEqual([written(), staged()], ['', []]);
    // The answer ends, and the Engine is away when the message goes out
    useEngineStore.setState({ permissions: null } as any);
    useChatStore.setState({ streamingSessionId: null });
    await nap(300);
    assert.deepEqual([written(), chips(), staged().sort()], [FILLED, CHIPS, FILES]);
});

test('a queued message stays with the chat it was written for: when another chat opens it comes back, and is not sent there', async () => {
    useChatStore.setState({ streamingSessionId: 'chat-a' });
    await nap(20);
    fill();
    await nap(20);
    press();
    inB();
    await nap(400);
    assert.deepEqual([written(), chips(), staged().sort()], [FILLED, CHIPS, FILES]);
    assert.deepEqual(texts('chat-b'), ['B question', 'B good answer']);
});

test('the first message of a chat does not make a new message box: it stays in the same place of the tree', () => {
    // React keeps what is written only when the parents and their order are the same
    const place = (node: any): string[] | null => {
        if (Array.isArray(node)) { for (const [at, child] of node.entries()) { const hit = place(child); if (hit) return [`${at}`, ...hit]; } return null; }
        if (!node?.props) return null;
        const name = typeof node.type === 'string' ? node.type : node.type?.name ?? 'component';
        if (node.type === ChatWindowComposer) return [name];
        const hit = place(node.props.children);
        return hit && [`${name}:${node.props.key ?? ''}`, ...hit];
    };
    const places = [[], [{ id: '1', role: 'user', text: 'x' }]].map(messages => {
        const window = (runtime as any).mount(() => (ChatWindow as any)({ messages, onSend() {}, showHeader: false }));
        const found = place(window.out);
        window.unmount();
        return found;
    });
    assert.ok(places[0]);
    assert.deepEqual(places[0], places[1]);
});

const stream = (id: string | null) => useChatStore.setState({ streamingSessionId: id });
const queued = async (...prompts: string[]) => { stream('chat-a'); await nap(20); for (const text of prompts) { type(text); press(); await nap(20); } };
const cards = () => find(box.out, props => 'pendingQueue' in props);
const waiting = () => cards().pendingQueue.map((item: any) => item.text);
const editFirst = async () => { chat().onMessageAction('edit', chat().messages[0], 0); await nap(20); };
const deleted = () => engine.asked.filter(item => /delete/.test(item.method)).length;

test('Edit on a message of chat A, then chat B opens: a message there deletes nothing, and the edit has ended', async () => {
    await editFirst();
    assert.equal(chat().editing.text, 'A question');
    inB();
    await nap(20);
    assert.equal(chat().editing, null);
    type('Hello B');
    await sent();
    await nap(100);
    assert.deepEqual([texts('chat-b').slice(0, 3), deleted()], [['B question', 'B good answer', 'Hello B'], 0]);
    useChatStore.setState({ activeSessionId: 'chat-a' });
    await nap(20);
    assert.equal(chat().editing, null);
});

test('an edited message replaces its old text and the answer', async () => {
    await editFirst();
    type('A question, better');
    await sent();
    await nap(100);
    assert.deepEqual([texts('chat-a')[0], texts('chat-a').includes('A question'), chat().editing], ['A question, better', false, null]);
});

test('an edit finds its message again when older messages are loaded before it', async () => {
    await editFirst();
    const now = useChatStore.getState().sessions['chat-a'];
    useChatStore.setState({ sessions: { ...useChatStore.getState().sessions, 'chat-a': { ...now, messages: [message('o1', 'user', 'Older'), message('o2', 'assistant', 'Older answer'), ...now.messages] } } });
    await nap(20);
    type('A question, better');
    await sent();
    await nap(100);
    assert.deepEqual(texts('chat-a').slice(0, 3), ['Older', 'Older answer', 'A question, better']);
});

test('an edit that cannot go out because another chat is answering deletes nothing', async () => {
    await editFirst();
    stream('chat-b');
    await nap(20);
    type('A question, better');
    assert.equal(await sent(), false);
    assert.deepEqual([texts('chat-a'), deleted(), written(), chat().editing?.text], [['A question', 'Request failed: x'], 0, 'A question, better', 'A question']);
});

test('a queued prompt goes out while a message is being edited: it is a new message, and the edited text stays in the box', async () => {
    await queued('Queued');
    await editFirst();
    type('My edit');
    stream(null);
    await nap(400);
    assert.deepEqual([texts('chat-a').slice(0, 3), deleted(), written()], [['A question', 'Request failed: x', 'Queued'], 0, 'My edit']);
    assert.equal(chat().editing, null);
});

test('an edit that is sent while an answer is written waits as a new message, and the next message is no edit', async () => {
    await editFirst();
    await queued('My edit');
    assert.deepEqual([waiting(), chat().editing], [['My edit'], null]);
});

test('useChatSession: a queued prompt is a new message, also while one is being edited', async () => {
    const rows = [{ id: '1', role: 'user', text: 'One' }, { id: '2', role: 'assistant', text: 'Two' }] as any[];
    const session = (runtime as any).mount(() => useChatSession(async () => {}, rows));
    const all = () => session.out.messages.map((item: any) => item.text);
    session.out.props.onMessageAction('edit', rows[0], 0);
    await nap(5);
    session.out.props.onSend('Queued', { attachments: [], files: [], skills: [], queuedFor: null });
    await nap(20);
    assert.deepEqual(all().slice(0, 3), ['One', 'Two', 'Queued']);
    session.out.props.onMessageAction('edit', session.out.messages[2], 2);
    await nap(5);
    session.out.props.onSend('Better', { attachments: [], files: [], skills: [] });
    await nap(20);
    assert.deepEqual(all().slice(0, 3), ['One', 'Two', 'Better']);
    session.unmount();
});

/** The message box alone, with a send that only notes the texts and their skills. */
const noted = () => {
    const out: any[] = [];
    box.unmount();
    box = (runtime as any).mount(() => (ChatWindowComposer as any)({ ...chat(), tools: { skills: [{ id: 'A', name: 'A' }, { id: 'B', name: 'B' }] }, onSend: (text: string, extra: any) => { out.push([text, extra.skills]); return true; } }));
    find(box.out, props => 'onDropSnippet' in props).ref.current = field = new Field();
    return out;
};
const pick = (name: string) => find(box.out, props => 'onMentionPick' in props).onMentionPick({ id: name, name });
/** The user deletes a chip: the field tells its new text. */
const unpick = (name: string) => { field.parts = field.parts.filter(part => part.name !== name); find(box.out, props => 'onMentionPick' in props).onTextChange(written()); };
const checked = () => find(box.out, props => 'selectedSkills' in props).selectedSkills;

test('a skill whose chip was deleted is not sent, not with this message and not with the next one', async () => {
    const out = noted();
    pick('A');
    pick('B');
    await nap(10);
    assert.deepEqual(checked(), ['A', 'B']);
    unpick('B');
    await nap(10);
    assert.deepEqual(checked(), ['A']);
    field.insertText('first');
    press();
    await nap(20);
    pick('B');
    await nap(10);
    unpick('B');
    type('second');
    press();
    await nap(20);
    assert.deepEqual([out, checked()], [[['@[A] first', ['A']], ['second', []]], []]);
});

test('a refused message came back and its skill was deleted: the skill is not sent', async () => {
    const out = noted();
    chat().composerRef.current.restore('x @[review]', { attachments: [], files: [], skills: ['review'] });
    await nap(10);
    assert.deepEqual([chips(), checked()], [[['skill', 'review']], ['review']]);
    unpick('review');
    type('something else');
    press();
    await nap(10);
    assert.deepEqual([out, checked()], [[['something else', []]], []]);
});

const B_ROWS = ['B question', 'B good answer'];
const steer = (at = 0) => cards().onSteer(cards().pendingQueue[at]);
const times = (id: string, text: string) => texts(id).filter(item => item === text).length;

test('the answer ends and chat B opens at once: the queued prompt comes back and is not sent to B', async () => {
    await queued('Queued');
    stream(null);
    await nap(50);
    inB();
    await nap(500);
    assert.deepEqual([written(), waiting(), texts('chat-b'), times('chat-a', 'Queued')], ['Queued', [], B_ROWS, 0]);
});

test('chat B opens in the moment the queued prompt goes out, before the box is drawn for it: B does not get it', async () => {
    await queued('Queued');
    stream(null);
    await nap(20);
    const { onSend } = chat();
    inB();
    assert.equal(await onSend('Queued', { attachments: [], files: [], skills: [], queuedFor: 'chat-a' }), false);
    await nap(300);
    assert.deepEqual(texts('chat-b'), B_ROWS);
});

test('a new answer starts right after the last one: the queued prompt waits for it, and then goes out once', async () => {
    await queued('Queued');
    stream(null);
    await nap(50);
    stream('chat-a');
    await nap(300);
    assert.deepEqual([waiting(), times('chat-a', 'Queued')], [['Queued'], 0]);
    stream(null);
    await nap(400);
    assert.deepEqual([waiting(), times('chat-a', 'Queued')], [[], 1]);
});

for (const last of ['the box goes with its chat', 'the box goes after the answer has ended']) test(`the whole view is replaced while prompts are queued, ${last}: they are in the next box`, async () => {
    stream('chat-a');
    await nap(20);
    fill();
    await nap(20);
    press();
    await nap(20);
    type('two');
    press();
    await nap(20);
    if (last.includes('ended')) { stream(null); await nap(50); }
    hide();
    inB();
    await nap(20);
    show();
    view.render();
    await nap(400);
    assert.deepEqual([written(), chips(), staged().sort()], [`${FILLED}\ntwo`, CHIPS, FILES]);
    assert.deepEqual([texts('chat-b'), times('chat-a', 'two')], [B_ROWS, 0]);
});

test('Steer, and chat B opens before the prompt goes out: it comes back and is not sent to B', async () => {
    await queued('Queued');
    steer();
    stream(null);
    await nap(40);
    inB();
    await nap(500);
    assert.deepEqual([written(), waiting(), texts('chat-b'), times('chat-a', 'Queued')], ['Queued', [], B_ROWS, 0]);
});

test('Steer sends that prompt first, and each one goes out once', async () => {
    await queued('one', 'two');
    steer(1);
    await nap(20);
    assert.deepEqual(waiting(), ['two', 'one']);
    stream(null);
    await nap(1000);
    assert.deepEqual([waiting(), texts('chat-a').filter(text => text === 'one' || text === 'two')], [[], ['two', 'one']]);
});

const mixed = () => {
    pick('A');
    chat().composerRef.current.insertPath('src', true);
    chat().composerRef.current.insertQuote('a  quoted line', 1);
};
const MIXED = '@[A] @[src/] "a quoted line"', MIXED_CHIPS = [['skill', 'A'], ['folder', 'src'], ['quote', 1]];
const kinds = () => field.parts.filter(part => typeof part !== 'string').map(part => [part.type, part.rawPath ?? part.name ?? part.messageIndex]);

test('a voice turn is sent with the skill, folder and quote chips that were in the box', async () => {
    const out = noted();
    mixed();
    await nap(10);
    const { composerRef } = chat();
    composerRef.current.send(`${composerRef.current.getText().trim()} check it`);
    assert.deepEqual([written(), kinds()], [`${MIXED} check it`, MIXED_CHIPS]);
    await nap(20);
    assert.deepEqual([out, written(), checked()], [[[`${MIXED} check it`, ['A']]], '', []]);
});

test('dictation keeps the chips while it corrects its words', async () => {
    const out = noted();
    let voice: any = { voiceActive: false, voiceText: '' };
    box.unmount();
    box = (runtime as any).mount(() => (ChatWindowComposer as any)({ ...chat(), ...voice, onSend: (text: string, extra: any) => { out.push([text, extra.skills]); return true; } }));
    find(box.out, item => 'onDropSnippet' in item).ref.current = field = new Field();
    mixed();
    for (const next of [{ voiceActive: true, voiceText: '' }, { voiceActive: true, voiceText: 'chick' }, { voiceActive: true, voiceText: 'check it' }, { voiceActive: false, voiceText: 'check it' }]) { voice = next; box.render(); await nap(5); }
    assert.deepEqual([written(), kinds()], [`${MIXED} check it`, MIXED_CHIPS]);
    press();
    await nap(20);
    assert.deepEqual(out, [[`${MIXED} check it`, ['A']]]);
});

test('a text without the old chips marks no skill', async () => {
    noted();
    pick('A');
    await nap(10);
    chat().composerRef.current.setText('something else');
    await nap(10);
    assert.deepEqual([written(), kinds(), checked()], ['something else', [], []]);
});

test('the pencil on a queued card brings back its text, chips and files, below what is in the box', async () => {
    stream('chat-a');
    await nap(20);
    fill();
    chat().composerRef.current.insertQuote('a quoted line', 1);
    await nap(20);
    press();
    await nap(20);
    type('My draft');
    cards().onEditQueued(cards().pendingQueue[0]);
    await nap(20);
    assert.deepEqual([written(), kinds(), staged().sort(), waiting()], [`My draft\n${FILLED} "a quoted line"`, [...CHIPS, ['quote', 1]], FILES, []]);
});
