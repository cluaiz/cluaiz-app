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
import { cluaizEngine } from '../src/core/engine';
import { useChatStore } from '../src/store/chat/useChatStore';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { useEngineStore } from '../src/store/engine/useEngineStore';
import { useProfileAccess } from '../src/features/profile/ProfileAccessState';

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
Object.assign(globalThis, { requestAnimationFrame: (run: () => void) => setTimeout(run), cancelAnimationFrame: clearTimeout, CSS: { supports: () => false, escape: (text: string) => text }, document: Object.assign(new EventTarget(), { body: { style: {} }, documentElement: { classList: { contains: () => false } }, querySelector: () => null }) });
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
afterEach(() => {
    chat().call.onEnd();
    hide();
    // An answer ends sometime. While one is written, a spoken turn waits with its last words, and the process would never end
    useChatStore.setState({ streamingSessionId: null });
});
const chat = () => find(view.out, props => 'onSend' in props && 'messages' in props);
const phase = (wanted: string) => until(() => chat().call.phase === wanted);
/** The call has no button: it hears when the user begins, and that the user has finished. */
const MS = 16, talk = async () => { mic.say(500 * MS, 0); mic.say(800 * MS); await phase('listening'); }, finish = () => mic.say(800 * MS, 0);
/** Retry of the failed message. It is offered on the last message only, so it is pressed as the words of the call come in. */
let again: () => Promise<void>;
/** A spoken turn that was stopped while the chat model loads: its words come into the chat `loads` ms later. */
const stopped = async (loads: number) => {
    engine.turns = [{ said: 'Spoken', answer: 'Aloud', loads }];
    again = chat().messages.at(-1).onRetry;
    chat().call.onStart();
    await phase('ready');
    await talk();
    finish();
    await phase('thinking');
    chat().call.onStopTurn();
    await phase('ready');
};
const type = (text: string) => { field.clear(); field.insertText(text); };
const press = () => find(box.out, props => 'onSubmit' in props).onSubmit();
/** Send as the box does it, with the result that the box gets. */
const sent = () => { press(); return last; };
const go = { send: () => { type('Typed in A'); return sent(); }, retry: () => again() };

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
    await talk();
    assert.equal(await going, false);
    assert.equal(written(), 'Typed in A');
    assert.ok(!texts('chat-a').includes('Typed in A'));
});

test('Retry while another chat is answering deletes nothing', async () => {
    again = chat().messages.at(-1).onRetry;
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

/** What the window draws at the place of the message box: the box or the line for a viewer. */
const boxShown = () => { const drawn = (runtime as any).mount(() => (ChatWindow as any)(find(view.out, props => 'readOnlyLabel' in props))); try { return Boolean(find(drawn.out, props => 'composerRef' in props && 'onSend' in props)); } finally { drawn.unmount(); } };
const member = (role: string) => ({ user: { id: 'me' }, working_org: 'org', orgs: [{ id: 'org', role }] }) as any;

for (const role of ['member', 'viewer', 'no answer']) test(`the App asks a second time who the user is: the box stays, and Send waits for the answer (${role})`, async t => {
    t.after(() => useProfileAccess.setState({ identity: undefined, identityPending: false }));
    assert.equal(boxShown(), true);
    useProfileAccess.setState({ identity: undefined, identityPending: true });
    await nap(20);
    assert.equal(boxShown(), true, 'taken out, the box loses its text and the cursor');
    const before = texts('chat-a'), going = go.send();
    await nap(200);
    assert.deepEqual([texts('chat-a'), written()], [before, 'Typed in A'], 'nothing goes out before the answer');
    useProfileAccess.setState({ identity: role === 'no answer' ? undefined : member(role), identityPending: false });
    const result = await going;
    await nap(300);
    assert.equal(result !== false, role !== 'viewer');
    assert.equal(texts('chat-a').includes('Typed in A'), role !== 'viewer');
    assert.equal(boxShown(), role !== 'viewer');
    if (role === 'viewer') assert.equal(written(), 'Typed in A');
});

/** `identityPending`, as the App sets it. */
const asking = (on: boolean, role?: string) => useProfileAccess.setState({ identity: role ? member(role) : undefined, identityPending: on });

for (const role of ['member', 'viewer']) test(`Retry is pressed and the App asks who the user is: nothing changes before the answer (${role})`, async t => {
    t.after(() => asking(false));
    again = chat().messages.at(-1).onRetry;
    const before = texts('chat-a'), going = again();
    asking(true);
    await nap(300);
    assert.deepEqual(texts('chat-a'), before);
    asking(false, role);
    await going;
    await nap(300);
    // A retry takes the failed turn away and asks once more
    assert.equal(useChatStore.getState().sessions['chat-a'].messages[0].id === 'a1', role === 'viewer');
    if (role === 'viewer') assert.deepEqual(texts('chat-a'), before);
});

for (const answer of ['at the start', 'behind the words of a call']) test(`Enter twice while the App asks who the user is, ${answer}: the message goes out once`, async t => {
    t.after(() => asking(false));
    if (answer !== 'at the start') await stopped(600);
    asking(answer === 'at the start');
    await nap(20);
    const first = go.send();
    await nap(100);
    asking(true);
    await nap(answer === 'at the start' ? 100 : 1500);
    const second = go.send();
    await nap(100);
    asking(false, 'member');
    assert.deepEqual(await Promise.all([first, second]), [true, false]);
    await nap(300);
    assert.equal(texts('chat-a').filter(text => text === 'Typed in A').length, 1);
});

test('the first question who the user is fails and the second is asked at once: a message does not go out in between', async t => {
    t.after(() => asking(false));
    asking(true);
    await nap(20);
    const before = texts('chat-a'), going = go.send();
    await nap(100);
    asking(false);
    asking(true);
    await nap(100);
    assert.deepEqual(texts('chat-a'), before);
    asking(false, 'viewer');
    assert.equal(await going, false);
    assert.deepEqual([texts('chat-a'), written()], [before, 'Typed in A']);
});

test('the App asks who the user is while a message waits for spoken words: it goes out after the answer only', async t => {
    t.after(() => asking(false));
    await stopped(600);
    const going = go.send();
    await nap(100);
    asking(true);
    await nap(1500);
    assert.equal(texts('chat-a').includes('Typed in A'), false);
    asking(false, 'viewer');
    assert.equal(await going, false);
    assert.equal(texts('chat-a').includes('Typed in A'), false);
});

test('"Try again" of a refused call opens none while the App asks who the user is, and opens one after it', async t => {
    t.after(() => asking(false));
    const reply = engine.reply.bind(engine);
    let fails = true;
    engine.reply = async (body: any) => { if (fails && body.method === 'voice.start') throw new TypeError('Failed to fetch'); return reply(body); };
    chat().call.onStart();
    await phase('blocked');
    fails = false;
    const before = engine.count('voice.start');
    asking(true);
    await nap(20);
    chat().call.note.action.onSelect();
    await nap(300);
    assert.deepEqual([engine.count('voice.start'), chat().call.phase], [before, 'blocked']);
    asking(false, 'member');
    await nap(20);
    chat().call.note.action.onSelect();
    await phase('ready');
    assert.equal(engine.count('voice.start'), before + 1);
});

for (const role of ['member', 'viewer']) test(`settings of the Engine and a yes to a tool wait while the App asks who the user is (${role})`, async t => {
    t.after(() => { asking(false); useEngineStore.setState({ booster: null } as any); });
    const asked: string[] = [], real = globalThis.fetch;
    globalThis.fetch = (async (url: unknown, options: any) => {
        const { id, method, params } = JSON.parse(options?.body ?? '{}');
        if (method === 'config.set') { asked.push(Object.keys(params.patch)[0]); return Response.json({ jsonrpc: '2.0', id, result: { [params.section]: params.patch } }); }
        if (method === 'approvals.approve') { asked.push(params.approval_id); return Response.json({ jsonrpc: '2.0', id, result: { approval: { id: params.approval_id, principal: 'agent', method: 'plugin:math', target: '{}', status: 'approved', created_at: '2026-12-24T10:00:00Z', expires_at: '2026-12-24T10:05:00Z' } } }); }
        return real(url as string, options);
    }) as typeof fetch;
    useEngineStore.setState({ booster: { reasoning_effort: 'auto', think_mode: 'auto' } } as any);
    useChatStore.getState().updateMessage('chat-a', 1, row => ({ ...row, permissionRequest: { requestId: 'ap_1', toolName: 'math', status: 'pending' } } as any));
    await nap(20);
    asking(true);
    await nap(20);
    chat().onEffortChange('high');
    chat().onThinkModeChange('on');
    chat().onBudgetMessageChange('Enough');
    const decided = chat().onDecideApproval({ id: 'ap_1' }, true);
    await nap(200);
    assert.deepEqual([asked, chat().effort, chat().thinkMode], [[], 'auto', 'auto']);
    asking(false, role);
    await decided;
    await nap(300);
    assert.deepEqual(asked.sort(), role === 'viewer' ? [] : ['ap_1', 'reasoning_budget_message', 'reasoning_effort', 'think_mode']);
    assert.deepEqual([chat().effort, chat().thinkMode], role === 'viewer' ? ['auto', 'auto'] : ['high', 'on']);
});

test('a message to an agent in its profile waits while the App asks who the user is, and a viewer\'s is refused', async t => {
    t.after(() => asking(false));
    engine.agents = true;
    const job = engine.startJob('chat-a', 'Report');
    hide();
    show();
    await until(() => chat().jobs?.length === 1);
    engine.endJob(job, 'completed', 'Done');
    chat().onOpenJob(job.task_id);
    await nap(20);
    const profile = () => find(view.out, props => 'job' in props && 'jobs' in props), started = () => engine.count('work.start');
    asking(true);
    await nap(20);
    const going = profile().jobs.goOn(profile().job, 'More').then(() => 'sent', (error: Error) => error.message);
    await nap(200);
    assert.equal(started(), 0);
    asking(false, 'viewer');
    assert.deepEqual([await going, started()], ['Viewer access · Read only', 0]);
    asking(false, 'member');
    await nap(20);
    await profile().jobs.goOn(profile().job, 'More');
    assert.equal(started(), 1);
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

test('a row behind an answer does not end it: the answer is still written, and the row is not', async () => {
    useChatStore.setState({ streamingSessionId: 'chat-a', streamingMessageId: 'a2' });
    await nap(20);
    const writing = () => chat().messages.map((item: any) => Boolean(item.streaming));
    assert.deepEqual(writing(), [false, true]);
    useChatStore.setState(({ sessions }) => ({ sessions: { ...sessions, 'chat-a': { ...sessions['chat-a'], messages: [...A(), message('voice-1', 'assistant', 'Spoken')] } } }));
    await nap(20);
    assert.deepEqual([writing(), chat().streaming], [[false, true, false], true]);
    useChatStore.setState({ streamingSessionId: null, streamingMessageId: null });
    await nap(20);
    assert.deepEqual(writing(), [false, false, false]);
});

test('two answers in one chat: both are shown as written, and each until it has ended', async () => {
    const rows = [...A(), message('a3', 'user', 'And?'), message('a4', 'assistant', 'Two')];
    useChatStore.setState(state => ({ sessions: { ...state.sessions, 'chat-a': { ...state.sessions['chat-a'], messages: rows } } }));
    const first = cluaizEngine.begin('a2'), second = cluaizEngine.begin('a4');
    useChatStore.setState({ streamingSessionId: 'chat-a', streamingMessageId: 'a4' });
    await nap(20);
    const writing = () => chat().messages.filter((item: any) => item.streaming).map((item: any) => item.id);
    try {
        assert.deepEqual(writing(), ['a2', 'a4']);
        const skipped: unknown[] = [], { skipThinking } = cluaizEngine;
        cluaizEngine.skipThinking = async answer => { skipped.push(answer); };
        try { await chat().onSkipThinking({ id: 'a2' }); } finally { cluaizEngine.skipThinking = skipThinking; }
        assert.deepEqual(skipped, ['a2'], 'Skip thinking is for the answer it stands on');
        // The end of an answer is written into it
        first.end();
        useChatStore.getState().updateMessage('chat-a', 1, row => ({ ...row, time: '10:00:00' }));
        await nap(20);
        assert.deepEqual(writing(), ['a4']);
    } finally { first.end(); second.end(); useChatStore.setState({ streamingSessionId: null, streamingMessageId: null }); }
});

test('with a date filter every action changes the message on the screen, not the one at the same place of the whole chat', async () => {
    const DAY = 86_400_000, rows = [message('d1', 'user', 'Old question'), message('d2', 'assistant', 'Old answer'), message('d3', 'user', 'New question', { date: 9 * DAY }), message('d4', 'assistant', 'Request failed: x', { date: 9 * DAY, finishReason: 'error' })];
    useChatStore.setState(({ sessions }) => ({ sessions: { ...sessions, 'chat-a': { ...sessions['chat-a'], messages: rows } } }));
    await nap(20);
    // Nothing on the page sets this state today. It stands right behind the name of the filter
    view.h[view.h.findIndex((state: any) => state.v === 'All') + 1].set({ from: new Date(9 * DAY), to: new Date(9 * DAY) });
    await nap(20);
    assert.deepEqual(chat().messages.map((item: any) => item.id), ['d3', 'd4']);
    const now = () => useChatStore.getState().sessions['chat-a'].messages, act = (action: string, at: number) => chat().onMessageAction(action, chat().messages[at], at);
    act('pin', 1); await nap(20);
    act('bookmark', 1); await nap(20);
    chat().onMessageReact('👍', chat().messages[1], 1); await nap(20);
    assert.deepEqual(now().map(item => [Boolean(item.pinned), Boolean(item.isBookmarked), item.reactions ?? []]), [[false, false, []], [false, false, []], [false, false, []], [true, true, ['👍']]]);
    act('reply', 1); await nap(20);
    assert.deepEqual([chat().replyingTo.text, chat().replyingTo.messageIndex], ['Request failed: x', 3]);
    assert.deepEqual([0, 1].map(at => chat().canEditMessage(chat().messages[at], at)), [true, false]);
    act('edit', 0); await nap(20);
    assert.deepEqual([chat().editing.text, chat().editing.messageIndex], ['New question', 2]);
    // A place that is not on the screen changes nothing
    chat().onMessageAction('pin', undefined, 7); await nap(20);
    assert.equal(now().filter(item => item.pinned).length, 1);
    assert.ok(chat().messages[1].onRetry, 'the last message of the chat can be asked again');
    act('delete', 0); await nap(20);
    assert.deepEqual(now().map(item => item.id), ['d1', 'd2', 'd4']);
});

test('Resume Generating starts an Engine that is off and goes on with the answer; when it does not start the answer stays as it is', async () => {
    const half = 'Half an answer\n\nRequest failed: Engine connection failed';
    let launches = 0, starts = false;
    const real = globalThis.fetch;
    globalThis.fetch = (async (url: unknown, options: any) => {
        if (!String(url).endsWith('/__cluaiz/engine')) return real(url as string, options);
        launches++;
        if (!starts) return Response.json({ error: 'Engine exited before readiness.' }, { status: 500 });
        engine.down = false;
        return Response.json({ state: 'ready', port: 8011 });
    }) as typeof fetch;
    engine.down = true;
    useConnectionStore.setState({ launcherPort: 8011 });
    useEngineStore.setState({ fetchStatus: 'error', initEngineSettings: async () => { useEngineStore.setState({ fetchStatus: engine.down ? 'error' : 'success' }); } } as any);
    try {
        useChatStore.setState(({ sessions }) => ({ sessions: { ...sessions, 'chat-a': { ...sessions['chat-a'], messages: [A()[0], message('a2', 'assistant', half, { finishReason: 'error' })] } } }));
        await nap(20);
        assert.equal(launches, 0, 'nothing is started without a press');
        await chat().messages.at(-1).onRetry();
        assert.deepEqual([launches, texts('chat-a')], [1, ['A question', half]]);
        starts = true;
        await nap(20);
        await chat().messages.at(-1).onRetry();
        assert.equal(launches, 2);
        assert.equal(texts('chat-a')[1], 'Half an answer');
        assert.match(texts('chat-a')[2], /continue your response/);
    } finally { useConnectionStore.setState({ launcherPort: undefined }); useEngineStore.setState({ fetchStatus: 'idle' }); }
});

/** The user talks in a call, and the words are in the chat as they come. */
const says = async (words: string) => {
    engine.turns = [{ said: words, answer: 'Aloud', hears: [words] }];
    if (chat().call.phase !== 'ready') { chat().call.onStart(); await phase('ready'); }
    await talk();
    await until(() => texts('chat-a').at(-1) === words);
};

test('the microphone goes off while the user talks: the words stand behind what is in the box, with its chips, and are not sent', async () => {
    fill();
    await nap(20);
    await says('and buy milk');
    chat().call.onPause();
    assert.equal(written(), `${FILLED} and buy milk`);
    await phase('paused');
    chat().call.onResume();
    await says('and bread');
    chat().call.onEnd();
    await nap(300);
    assert.deepEqual([written(), chips(), staged().sort()], [`${FILLED} and buy milk and bread`, CHIPS, FILES]);
    assert.deepEqual([[...texts('chat-a'), ...saved('chat-a')].filter(text => /milk|bread/.test(text)), engine.received], [[], []]);
});

for (const [where, leave] of [['another chat', inB], ['a new chat', newChat]] as const) test(`${where} is opened while the user talks: its box gets none of the words`, async () => {
    await says('Buy milk');
    leave();
    await nap(300);
    assert.deepEqual([written(), texts('chat-a'), texts('chat-b')], ['', ['A question', 'Request failed: x'], ['B question', 'B good answer']]);
});
