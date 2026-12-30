// Bundle as chat_waiting_send.test.ts (see test/README.md)
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { useChatSend } from '../src/features/chat/hooks/useChatSend';
import { useChatTelemetry } from '../src/features/chat/hooks/useChatTelemetry';
import { cluaizEngine } from '../src/core/engine';
import { useChatStore, type ChatMessage } from '../src/store/chat/useChatStore';
import { useArtifactStore } from '../src/store/chat/useArtifactStore';
import { useSystemEventsStore } from '../src/store/engine/useSystemEventsStore';
import { useConnectionStore } from '../src/store/engine/useConnectionStore';
import { useProfileAccess } from '../src/features/profile/ProfileAccessState';
import { useEngineStore } from '../src/store/engine/useEngineStore';
import { chatStorageManager } from '../src/services/storage/ChatStorageManager';
import { chatRecordsApi } from '../src/api/engine/chat/chatHistory.api';
import { artifactsOffered, findChatArtifacts, loadArtifacts, refreshArtifacts, removeArtifact, restoreArtifact, saveArtifact, separateArtifact, useArtifactItems } from '../src/store/library/useArtifactItems';
import { isNoBin } from '../src/api/engine/storage/storageUsage.api';
import type { ArtifactSave } from '../src/api/engine/artifacts/artifacts.api';
import { itemOf, startSavingAnswers } from '../src/features/chat/utils/saveAnswer';
import { answerArtifacts, readArtifact, type ChatArtifact } from '../packages/ui/src/chat/visual';
import { codeBlocks } from '../packages/ui/src/markdown/codeBlocks';
import { FakeArtifacts } from './helpers/fakeArtifacts';

/** The reader of the blocks looks at the elements that the Markdown component makes; the hook runtime draws none. */
const hooks = (runtime as any).default;
hooks.jsx = hooks.jsxs = (type: unknown, props: unknown) => ({ type, props });
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
Object.assign(globalThis, { window: globalThis, location: { pathname: '/', search: '', hash: '', href: 'http://app/', origin: 'http://app' }, history: { pushState() {}, replaceState() {}, state: null } });

const lines = (count: number, line: (at: number) => string) => Array.from({ length: count }, (_, at) => line(at)).join('\n');
const page = (title: string, word = 'text') => `<!doctype html>\n<html><head><title>${title}</title></head><body>\n${lines(16, at => `<p>${word} ${at}</p>`)}\n</body></html>`;
const document = (title: string) => `# ${title}\n\n${lines(16, at => `Point ${at}`)}`;
const fence = (language: string, text: string) => `\`\`\`${language}\n${text}\n\`\`\``;
const block = (language: string, text: string) => readArtifact(language, text) as ChatArtifact;
const chat = () => useChatStore.getState().sessions.c.messages;
const items = () => Object.values(useArtifactItems.getState().items);

let port = 9000;
function setup(t: TestContext, { isIncognito = false, engine = new FakeArtifacts() as FakeArtifacts | null, away = (_method: string) => false } = {}) {
    engine?.chats.add('c');
    const answers: { text: string; stop: boolean; finish: string }[] = [], calls: string[] = [];
    for (const name of ['saveSessionsIndex', 'saveSessionMetadata'] as const) t.mock.method(chatStorageManager, name, async () => {});
    t.mock.method(chatStorageManager, 'loadSessionMetadata', async () => null);
    t.mock.method(chatRecordsApi, 'write', async (_: string, messages: ChatMessage[]) => ({ written: messages.length, total: messages.length }));
    t.mock.method(chatRecordsApi, 'messages', async () => ({ messages: [], total: 0 }));
    t.mock.method(console, 'log', () => {});
    // Another address for each test, so nothing of the one before counts
    useConnectionStore.setState({ protocol: 'http', host: '127.0.0.1', port: ++port });
    useArtifactStore.setState({ open: null });
    useChatStore.setState({ sessions: { c: { id: 'c', title: 'c', tags: [], unread: 0, createdAt: 1, updatedAt: 1, messages: [], messageCount: 0, hasOlderMessages: false, isIncognito } }, activeSessionId: 'c', streamingSessionId: null, streamingMessageId: null, saveErrors: {}, historyError: null } as any);
    useEngineStore.setState({ permissions: null, status: 'idle' } as any);
    t.mock.method(globalThis, 'fetch', async (url: unknown, options: any) => {
        if (String(url).endsWith('/v1/cep')) {
            const asked = JSON.parse(options.body);
            calls.push(asked.method);
            if (/^artifacts\.|^rpc\.discover$/.test(asked.method)) {
                if (away(asked.method)) throw new TypeError('fetch failed');
                return Response.json(engine ? engine.answer(asked) : asked.method === 'rpc.discover' ? { jsonrpc: '2.0', id: asked.id, result: { methods: [] } }
                    : { jsonrpc: '2.0', id: asked.id, error: { code: -32601, message: 'Unknown method' } });
            }
            return Response.json({ jsonrpc: '2.0', id: asked.id, result: {} });
        }
        if (!String(url).endsWith('/chat/completions')) return Response.json({});
        const answer = answers.shift()!;
        return new Response(new ReadableStream({ async start(controller) {
            const say = (value: string) => { try { controller.enqueue(new TextEncoder().encode(`data: ${value}\n\n`)); } catch { /* stopped */ } };
            options.signal.addEventListener('abort', () => { try { controller.error(new DOMException('Aborted', 'AbortError')); } catch { /* over */ } });
            for (let at = 0; at < answer.text.length; at += 200) { say(JSON.stringify({ choices: [{ delta: { content: answer.text.slice(at, at + 200) } }] })); await wait(1); }
            if (answer.stop) { await wait(5000); return; }
            say(JSON.stringify({ choices: [{ delta: {}, finish_reason: answer.finish }] }));
            try { say('[DONE]'); controller.close(); } catch { /* stopped */ }
        } }), { headers: { 'content-type': 'text/event-stream' } });
    });
    const view = hooks.mount(() => {
        const telemetry = useChatTelemetry();
        return { telemetry, ...useChatSend({ inputValue: '', setInputValue() {}, replyingTo: null, setReplyingTo() {}, isIncognito, messages: [], telemetry }) };
    });
    t.after(startSavingAnswers());
    t.after(async () => { await cluaizEngine.stop(); view.unmount(); });
    const send = async (text: string, { stop = false, finish = 'stop' } = {}) => {
        answers.push({ text, stop, finish });
        const sent = view.out.handleSendMessage('Question');
        if (stop) { await wait(150); await cluaizEngine.stop(); }
        await sent; await wait(40);
    };
    const saves = () => engine!.asked.filter(({ method }) => method === 'artifacts.save').map(({ params }) => params);
    return { engine: engine!, calls, send, saves };
}

test('codeBlocks finds each block with its line and whether it is closed', () => {
    const text = `Hello\n\n${fence('html', '<p>1</p>')}\n\n- a list\n\n  ${fence('svg', '<svg/>').replace(/\n/g, '\n  ')}\n\n\`\`\`md\n# open`;
    const found = codeBlocks(text);
    assert.deepEqual(found.map(({ language, closed }) => [language, closed]), [['html', true], ['svg', true], ['md', false]]);
    assert.equal(found[1].value.trim(), '<svg/>');
    assert.equal(new Set(found.map(({ line }) => line)).size, 3);
});

test('answerArtifacts takes pages, drawings and documents, no plain code, and an open block only of a complete answer', () => {
    const text = `${fence('html', page('Plan'))}\n\n${fence('js', lines(30, () => 'run()'))}\n\n${fence('svg', '<svg><title>Logo</title></svg>')}\n\n\`\`\`markdown\n${document('Notes')}`;
    assert.deepEqual(answerArtifacts(text, true).map(({ kind, title }) => [kind, title]), [['page', 'Plan'], ['drawing', 'Logo'], ['document', 'Notes']]);
    assert.deepEqual(answerArtifacts(text, false).map(({ kind }) => kind), ['page', 'drawing']);
});

test('an answer is saved once, when it ends, with the message and the place of each block', async t => {
    const { send, saves } = setup(t);
    await send(`Here:\n\n${fence('html', page('Plan'))}\n\nand\n\n${fence('markdown', document('Notes'))}`);
    const id = chat()[1].id;
    assert.deepEqual(saves().map(({ session_id, message_id, title, type, extension }) => [session_id, message_id, title, type, extension]),
        [['c', id, 'Plan', 'page', 'html'], ['c', id, 'Notes', 'document', 'md']]);
    assert.ok(saves().every(({ key, id: item }) => key.startsWith(`${id}:`) && item === undefined));
    assert.notEqual(saves()[0].key, saves()[1].key);
    assert.equal(saves()[0].text.trimEnd(), page('Plan'));
    await loadArtifacts();
    assert.equal(items().length, 2);
    assert.equal(itemOf(useArtifactItems.getState(), id, block('html', saves()[0].text))?.title, 'Plan');
});

test('an answer without such a block asks the Engine nothing', async t => {
    const { send, calls } = setup(t);
    await send(`Hello\n\n${fence('js', 'run()')}`);
    assert.deepEqual(calls.filter(method => /^artifacts|discover/.test(method)), []);
});

test('a temporary chat saves nothing', async t => {
    const { send, engine } = setup(t, { isIncognito: true });
    await send(fence('html', page('Plan')));
    assert.deepEqual(engine.asked, []);
});

test('an answer that was stopped keeps its closed blocks and leaves the open one', async t => {
    const { send, saves } = setup(t);
    await send(`${fence('html', page('Plan'))}\n\n\`\`\`markdown\n${document('Notes')}`, { stop: true });
    assert.deepEqual(saves().map(({ title }) => title), ['Plan']);
});

test('a chat that is opened again finds its items, reads no message and saves nothing', async t => {
    const { send, engine, saves } = setup(t);
    await send(fence('html', page('Plan')));
    const id = chat()[1].id, text = saves()[0].text;
    useConnectionStore.setState({ port: ++port });
    engine.asked = [];
    await findChatArtifacts('c');
    assert.equal(itemOf(useArtifactItems.getState(), id, block('html', text))?.title, 'Plan');
    assert.deepEqual([...new Set(engine.asked.map(({ method }) => method))], ['rpc.discover', 'artifacts.list', 'artifacts.get']);
    assert.ok(engine.asked.filter(({ method }) => method === 'artifacts.get').every(({ params }) => params.content === false));
});

test('asked from an open page, the next page is a version of it, also with another title; a document is not', async t => {
    const { send, engine, saves } = setup(t);
    await send(fence('html', page('Plan')));
    const first = chat()[1].id, place = saves()[0].key;
    useArtifactStore.setState({ open: { id: place, chatId: 'c', artifact: block('html', saves()[0].text), writing: false } });
    await send(`${fence('markdown', document('Notes'))}\n\n${fence('html', page('New name', 'more'))}`);
    assert.deepEqual(saves().slice(1).map(({ title, id }) => [title, id]), [['Notes', undefined], ['New name', engine.items[0].id]]);
    assert.equal(engine.items[0].versions.length, 2);
    // Its card of the first answer still knows it
    assert.equal(itemOf(useArtifactItems.getState(), first, block('html', saves()[0].text))?.id, engine.items[0].id);
});

test('an open item that was deleted gets no new version', async t => {
    const { send, engine, saves } = setup(t);
    await send(fence('html', page('Plan')));
    const { id } = engine.items[0];
    useArtifactStore.setState({ open: { id: saves()[0].key, chatId: 'c', artifact: block('html', saves()[0].text), writing: false } });
    assert.equal(await removeArtifact(id, 'bin'), 'bin');
    await send(fence('html', page('Other', 'more')));
    assert.equal(saves()[1].id, undefined);
    assert.deepEqual(engine.items.map(({ title }) => title), ['Other']);
});

test('a deleted item is gone from the list, and a late save of it is neither kept nor said', async t => {
    const { send, engine, saves } = setup(t);
    await send(fence('html', page('Plan')));
    const id = chat()[1].id, now = () => itemOf(useArtifactItems.getState(), id, block('html', saves()[0].text));
    assert.ok(now());
    await removeArtifact(engine.items[0].id, 'permanent');
    assert.equal(now(), undefined);
    await saveArtifact('late', saves()[0] as ArtifactSave);
    assert.deepEqual([engine.items, useArtifactItems.getState().unsaved], [[], {}]);
});

test('where no bin takes an item nothing is deleted', async t => {
    const { send, engine } = setup(t);
    await send(fence('html', page('Plan')));
    engine.bin = false;
    await assert.rejects(removeArtifact(engine.items[0].id, 'bin'), isNoBin);
    assert.deepEqual([engine.items.length, items().length], [1, 1]);
    assert.equal(await removeArtifact(engine.items[0].id, 'permanent'), 'permanent');
});

test('an old version becomes the newest, and the versions between stay', async t => {
    const { send, engine } = setup(t);
    await send(fence('html', page('Plan')));
    await send(fence('html', page('Plan', 'more')));
    const { id } = engine.items[0];
    await restoreArtifact(id, 1);
    const { items: known, versions } = useArtifactItems.getState();
    assert.deepEqual([known[id].version, versions[id].map(({ number }) => number)], [3, [1, 2, 3]]);
});

test('a version made separate is an item of its own, and both have the right versions', async t => {
    const { send, engine } = setup(t);
    await send(fence('html', page('Plan')));
    await send(fence('html', page('Plan', 'more')));
    const [item] = engine.items, made = await separateArtifact(item.id, 1), { versions } = useArtifactItems.getState();
    assert.notEqual(made.id, item.id);
    assert.deepEqual([versions[made.id].map(({ number }) => number), versions[item.id].map(({ number }) => number)], [[1], [2]]);
});

test('an Engine without artifacts: no save, no word and no error', async t => {
    const { send, calls } = setup(t, { engine: null });
    await send(fence('html', page('Plan')));
    assert.equal(await artifactsOffered(), false);
    assert.deepEqual(calls.filter(method => method.startsWith('artifacts.')), []);
    assert.deepEqual([items(), useArtifactItems.getState().unsaved, useArtifactItems.getState().status], [[], {}, 'idle']);
    assert.equal(chat()[1].text.includes('Plan'), true);
});

test('a refused save is said on the card, a chat the Engine does not keep is not', async t => {
    const { send, engine } = setup(t);
    const { FakeError } = await import('./helpers/fakeArtifacts');
    engine.chats.clear();
    await send(fence('html', page('Plan')));
    assert.deepEqual(useArtifactItems.getState().unsaved, {});
    engine.chats.add('c');
    const reply = engine.reply.bind(engine);
    engine.reply = (method, params) => { if (method === 'artifacts.save') throw new FakeError(-32006, 'too_large', 'Too large'); return reply(method, params); };
    await send(fence('html', page('Big')));
    assert.deepEqual(Object.values(useArtifactItems.getState().unsaved), ['Too large']);
});

test('an Engine that is away for a moment gets the save again, once', async t => {
    let gone = true;
    const { send, engine } = setup(t, { away: method => gone && method === 'artifacts.save' });
    await artifactsOffered();
    await send(fence('html', page('Plan')));
    assert.equal(engine.items.length, 0);
    gone = false;
    await wait(3500);
    assert.equal(engine.items.length, 1);
    assert.deepEqual(useArtifactItems.getState().unsaved, {});
});

test('the Engine is away and comes back before the next try: the page is still saved', async t => {
    let gone = true;
    const { send, engine } = setup(t, { away: method => gone && method === 'artifacts.save' });
    await artifactsOffered();
    await send(fence('html', page('Plan')));
    // The reader of the events notices the end, then the return
    useSystemEventsStore.setState({ lost: true });
    useSystemEventsStore.setState({ lost: false });
    gone = false;
    await wait(3500);
    assert.equal(engine.items.length, 1);
});

test('"Not saved" stays on the card when the Engine comes back', async t => {
    const { send } = setup(t);
    const { FakeArtifacts: Fake, FakeError } = await import('./helpers/fakeArtifacts');
    const reply = Fake.prototype.reply;
    t.mock.method(Fake.prototype, 'reply', function (this: FakeArtifacts, method: string, params: any) { if (method === 'artifacts.save') throw new FakeError(-32006, 'too_large', 'Too large'); return reply.call(this, method, params); });
    await send(fence('html', page('Plan')));
    useSystemEventsStore.setState({ lost: true });
    useSystemEventsStore.setState({ lost: false });
    assert.deepEqual(Object.values(useArtifactItems.getState().unsaved), ['Too large']);
});

test('another user does not get a save that waits for the Engine', async t => {
    let gone = true;
    const { send, engine } = setup(t, { away: method => gone && method === 'artifacts.save' });
    await artifactsOffered();
    await send(fence('html', page('Plan')));
    useProfileAccess.setState(state => ({ credentialEpoch: state.credentialEpoch + 1 }));
    gone = false;
    await wait(3500);
    assert.equal(engine.items.length, 0);
});

test('an Engine that is away before it was asked whether it keeps artifacts gets the save later', async t => {
    let gone = true;
    const { send, engine } = setup(t, { away: () => gone });
    await send(fence('html', page('Plan')));
    gone = false;
    await wait(3500);
    assert.equal(engine.items.length, 1);
});

test('the same page in a later answer is known as saved', async t => {
    const { send, engine, saves } = setup(t);
    await send(fence('html', page('Plan')));
    engine.items[0].versions[0].key = 'other';
    const reply = engine.reply.bind(engine);
    // The Engine answers `same` for content that is the newest version already, and keeps the first message on it
    engine.reply = (method, params) => method === 'artifacts.save' ? (engine.asked.push({ method, params: params! }), { artifact: engine.view(engine.items[0]), saved: 'same' }) : reply(method, params);
    await send(fence('html', page('Plan')));
    const last = chat().at(-1)!;
    assert.equal(itemOf(useArtifactItems.getState(), last.id, block('html', saves()[0].text), 'c')?.title, 'Plan');
});

test('a message id of another chat is not taken for this one', async t => {
    const { send, engine, saves } = setup(t);
    await send(fence('html', page('Plan')));
    const { message_id } = engine.items[0].versions[0], text = block('html', saves()[0].text);
    assert.equal(itemOf(useArtifactItems.getState(), message_id!, text, 'c')?.title, 'Plan');
    assert.equal(itemOf(useArtifactItems.getState(), message_id!, text, 'another'), undefined);
});

test('a list that could not be read is read again when the next chat asks', async t => {
    const { engine } = setup(t);
    engine.reply('artifacts.save', { session_id: 'c', key: 'k', title: 'Plan', type: 'page', extension: 'html', text: 'x' });
    const { FakeError } = await import('./helpers/fakeArtifacts');
    const reply = engine.reply.bind(engine);
    engine.reply = (method, params) => { if (method === 'artifacts.list') throw new FakeError(-32000, 'busy', 'Busy'); return reply(method, params); };
    await findChatArtifacts('c');
    assert.equal(useArtifactItems.getState().status, 'failed');
    engine.reply = reply;
    await findChatArtifacts('c');
    assert.equal(useArtifactItems.getState().status, 'ready');
});

test('a page that opens again keeps its list and gets what changed behind it', async t => {
    const { engine } = setup(t);
    const add = (title: string) => engine.reply('artifacts.save', { session_id: 'c', key: title, title, type: 'page', extension: 'html', text: title });
    add('Plan');
    await loadArtifacts();
    await refreshArtifacts();
    const before = items();
    assert.deepEqual(before.map(({ title }) => title), ['Plan']);
    // Put into the folder by hand: no event tells it
    add('Notes');
    const reading = refreshArtifacts();
    assert.equal(useArtifactItems.getState().status, 'ready');
    assert.equal(items()[0], before[0]);
    assert.equal(refreshArtifacts(), reading);
    await reading;
    assert.deepEqual(items().map(({ title }) => title).sort(), ['Notes', 'Plan']);
    assert.equal(items().find(({ title }) => title === 'Plan'), before[0]);
    engine.items.splice(0, 1);
    await refreshArtifacts();
    assert.deepEqual(items().map(({ title }) => title), ['Notes']);
    // An Engine that does not answer takes nothing away
    const reply = engine.reply.bind(engine);
    engine.reply = (method, params) => { if (method === 'artifacts.list') throw new Error('away'); return reply(method, params); };
    await refreshArtifacts();
    assert.equal(useArtifactItems.getState().status, 'ready');
    assert.equal(items().length, 1);
});
