import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Words the user has sent outlive an App that closes before the Engine has saved them. The Engine is a stand-in behind fetch.
const kept = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { get length() { return kept.size; }, key: (at: number) => [...kept.keys()][at] ?? null, getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => { if (value.length > 5000) throw new Error('full'); kept.set(key, value); }, removeItem: (key: string) => { kept.delete(key); } } });
let held: string[] = [];
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { locks: { request: () => new Promise(() => undefined), query: async () => ({ held: held.map(name => ({ name })) }) } } });
const headers = new Map<string, any>(), rows = new Map<string, any[]>();
let refuse = '';
globalThis.fetch = (async (_url: string, init?: { body?: string }) => {
    const { id, method, params = {} } = JSON.parse(init?.body ?? '{}'), json = (body: object) => new Response(JSON.stringify({ jsonrpc: '2.0', id, ...body }), { headers: { 'content-type': 'application/json' } });
    if (method === refuse) throw new TypeError('Failed to fetch');
    const header = headers.get(params.session_id);
    if (!header) return json({ error: { code: -32004, message: 'not found', data: { type: 'session_not_found' } } });
    if (method === 'sessions.set_header') Object.assign(header, { app: params.app });
    if (method === 'sessions.put_messages') { rows.get(params.session_id)!.push(...params.messages); return json({ result: { written: 1, total: 1 } }); }
    if (method === 'sessions.messages') return json({ result: { messages: rows.get(params.session_id), total: rows.get(params.session_id)!.length } });
    return json({ result: header });
}) as typeof fetch;

const { dropTypedOf, keepBeforeChat, keepUntilSaved, restoreTyped } = await import('../src/store/chat/typedMessages');
const { markDeleting, markSaved } = await import('../src/store/chat/pendingWrites');
const { useUnsentMessages } = await import('../src/store/chat/useUnsentMessages');
const { useProfileAccess } = await import('../src/features/profile/ProfileAccessState');

const chat = (id: string, more = {}) => ({ id, createdAt: 1, updatedAt: 1, title: '', messages: [], ...more }) as any;
const said = (id: string, text: string, more = {}) => ({ id, sender: 'user', text, date: 1, time: '', ...more }) as any;
/** The page that wrote them is gone: the next one has another name */
const nextPage = () => { for (const [key, value] of kept) kept.set(key, JSON.stringify({ ...JSON.parse(value), page: 'gone' })); };
const engineHas = (id: string, app = {}, messages: any[] = []) => { headers.set(id, { id, app }); rows.set(id, messages); };
beforeEach(() => { kept.clear(); headers.clear(); rows.clear(); held = []; refuse = ''; useUnsentMessages.getState().take(); useProfileAccess.setState({ identity: undefined }); });

test('a message whose save never came goes into its chat at the next start, with the mark of its section', async () => {
    engineHas('c1');
    keepUntilSaved(chat('c1', { widget: 'w1' }), said('m1', 'Make it green'));
    await restoreTyped();
    assert.equal(kept.size, 1, 'this page still saves it itself');
    nextPage();
    assert.deepEqual([...await restoreTyped()], [['c1', 'Make it green']], 'for the row in the list');
    assert.deepEqual([rows.get('c1')!.map(row => row.text), headers.get('c1').app.widget, kept.size], [['Make it green'], 'w1', 0]);
});

test('nothing is saved twice: the row is there, or the Engine wrote the question into its own log', async () => {
    engineHas('row', {}, [said('m1', 'Hello')]);
    engineHas('log', {}, [said('engine-message:0', 'Hello'), { id: 'engine-message:1', sender: 'assistant', text: 'Hi' }]);
    engineHas('again', {}, [said('older', 'Hello')]);
    for (const id of ['row', 'log', 'again']) keepUntilSaved(chat(id), said(id === 'row' ? 'm1' : `new-${id}`, 'Hello'));
    nextPage();
    await restoreTyped();
    assert.deepEqual(['row', 'log', 'again'].map(id => rows.get(id)!.length), [1, 2, 2], 'the same words sent a second time are a second message');
});

test('it is kept while its window lives and while the Engine is away, and not for a deleted chat', async () => {
    engineHas('c1');
    keepUntilSaved(chat('c1'), said('m1', 'One'));
    keepUntilSaved(chat('deleted'), said('m2', 'Two'));
    nextPage();
    held = ['cluaiz-typed:gone'];
    await restoreTyped();
    assert.equal(kept.size, 2);
    held = []; refuse = 'sessions.messages';
    await restoreTyped();
    assert.ok(kept.has('cluaiz-typed:m1'));
    refuse = '';
    await restoreTyped();
    assert.deepEqual([rows.get('c1')!.length, kept.size, headers.has('deleted')], [1, 0, false]);
});

test('a confirmed save, a delete of the message or of its chat forgets it', () => {
    for (const id of ['a', 'b', 'c']) keepUntilSaved(chat(`chat-${id}`), said(id, id));
    markSaved('chat-a', 'a'); markDeleting('chat-b', ['b']); dropTypedOf('chat-c');
    assert.equal(kept.size, 0);
});

test('without a chat yet the words go into the next message box, for the person who wrote them', async () => {
    useProfileAccess.setState({ identity: { user: { id: 'u1' } } as any });
    keepBeforeChat('Not sent')();
    assert.equal(kept.size, 0, 'the chat was made');
    keepBeforeChat('Lost words');
    nextPage();
    useProfileAccess.setState({ identity: { user: { id: 'u2' } } as any });
    await restoreTyped();
    assert.equal(useUnsentMessages.getState().messages.length, 0);
    useProfileAccess.setState({ identity: { user: { id: 'u1' } } as any });
    assert.deepEqual([useUnsentMessages.getState().messages.map(one => one.text), kept.size], [['Lost words'], 0]);
});

test('files that are too large for the storage are left out, the words are kept', () => {
    keepUntilSaved(chat('c1'), said('m1', 'See this', { attachments: [{ data: 'x'.repeat(9000) }] }));
    assert.deepEqual(JSON.parse(kept.get('cluaiz-typed:m1')!).message, { id: 'm1', sender: 'user', text: 'See this', date: 1, time: '' });
});
