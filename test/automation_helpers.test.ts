import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatTitle, filterHelpers, findChats, helperName, helpersFrom } from '../src/features/automation/helpers/helpers';
import { helperAgentsApi } from '../src/api/engine/agents/agents.api';

// Bundle like automation_run_pages.test.ts (see test/README.md).
const chat = (id: string, title: string | null, project_id: string | null, updated: string) => ({ id, title, project_id, updated, kind: 'chat', last_seq: 1 }) as any;
const agent = (id: string, title: string, updated: string) => ({ id, title, updated, kind: 'agent', parent: id.split('/agents/')[0], last_seq: 1 }) as any;
const SESSIONS = [chat('c1', 'Budget', 'p1', '2026-12-01'), chat('c2', null, null, '2026-12-05'), { ...chat('old', 'No kind', null, '2026-11-01'), kind: null },
    agent('c1/agents/reviewer', 'reviewer', '2026-12-02'), agent('c1/agents/reviewer/agents/reader', 'reader', '2026-12-03'), agent('c2/agents/reviewer', 'reviewer', '2026-12-04'),
    agent('run9/agents/lost', 'lost', '2026-12-06'), { id: 'run9', kind: 'run', title: 'A run', last_seq: 1 } as any];
const names: Record<string, string> = { p1: 'Invoices' }, nameOf = (home: string | null) => home === null ? 'Personal' : names[home] ?? home;
const EVERY = { all: true, home: null };

test('a helper belongs to the chat its conversation is inside of, and lives where that chat lives', () => {
    const { helpers, chats } = helpersFrom(SESSIONS);
    assert.deepEqual(helpers.map(one => [one.chatId, one.path, one.home, one.inside]), [['run9', 'lost', undefined, undefined], ['c2', 'reviewer', null, undefined], ['c1', 'reviewer/reader', 'p1', 'reviewer'], ['c1', 'reviewer', 'p1', undefined]]);
    assert.deepEqual(chats.map(one => one.id), ['c2', 'c1', 'old'], 'a session without a kind is a chat; a run is not');
    assert.equal(chatTitle(helpers[0].chat), 'Not in the chat list');
    assert.equal(chatTitle(helpers[1].chat), 'Chat without a name');
});

test('place and words narrow the list; a helper without a known place shows only with all places', () => {
    const { helpers } = helpersFrom(SESSIONS), ids = (list: typeof helpers) => list.map(one => one.id);
    assert.equal(filterHelpers(helpers, {}, EVERY, nameOf).length, 4);
    assert.deepEqual(ids(filterHelpers(helpers, {}, { all: false, home: null }, nameOf)), ['c2/agents/reviewer']);
    assert.deepEqual(ids(filterHelpers(helpers, { q: 'invoices Reviewer' }, EVERY, nameOf)), ['c1/agents/reviewer/agents/reader', 'c1/agents/reviewer']);
    assert.deepEqual(filterHelpers(helpers, { q: 'zzz' }, EVERY, nameOf), []);
});

test('a chat for a new helper is found by its name and its place', () => {
    const { chats } = helpersFrom(SESSIONS);
    assert.deepEqual(findChats(chats, 'invoices bud', nameOf).map(one => one.id), ['c1']);
    assert.deepEqual(findChats(chats, '', nameOf).map(one => one.id), ['c2', 'c1', 'old']);
});

test('a name becomes what the Engine takes', () => {
    assert.equal(helperName('  Price Finder! '), 'price-finder');
    assert.equal(helperName('Café_2'), 'cafe_2');
    assert.equal(helperName('???'), '');
});

test('the list is one call for every chat; only an Engine without the filter is asked a second time', async () => {
    const real = globalThis.fetch, calls: any[] = [];
    let answer: (params: any) => object = () => ({ result: { sessions: SESSIONS, total: 8 } });
    globalThis.fetch = (async (_url: string, init: RequestInit) => { const body = JSON.parse(String(init.body)); calls.push([body.method, body.params]); return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, ...answer(body.params) }), { headers: { 'content-type': 'application/json' } }); }) as any;
    try {
        assert.equal((await helperAgentsApi.sessions()).total, 8);
        assert.deepEqual(calls, [['sessions.list', { kind: ['agent', 'chat'], limit: 5000 }]]);
        calls.length = 0;
        answer = params => params.kind ? { error: { code: -32602, message: 'unknown field kind' } } : { result: { sessions: SESSIONS, total: 8 } };
        await helperAgentsApi.sessions();
        assert.deepEqual(calls.map(call => call[1].kind), [['agent', 'chat'], undefined]);
        calls.length = 0;
        answer = () => ({ error: { code: -32000, message: 'The disk is full' } });
        await assert.rejects(helperAgentsApi.sessions(), /disk is full/);
        assert.equal(calls.length, 1, 'another failure is not asked again');
    } finally { globalThis.fetch = real; }
});
