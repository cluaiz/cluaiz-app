import { test } from 'node:test';
import assert from 'node:assert/strict';

// The history of automations as the Engine keeps it: sessions without a message (`last_seq` 0), their runs below them.
(globalThis as any).window ??= globalThis;
Object.defineProperty(globalThis, 'location', { configurable: true, value: new URL('http://app.test/') });
(globalThis as any).addEventListener ??= () => undefined;
(globalThis as any).localStorage ??= { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
const asked: unknown[] = [];
let old = false;
const folder = 'folder_workspace', auto = 'auto_225d743c_demo-canvas-slice', at = (hour: number) => `2026-12-28T0${hour}:00:00.000Z`;
const all = [
    { id: auto, kind: 'automation', automation: 'demo-canvas-slice', title: 'demo-canvas-slice', project_id: folder, last_seq: 0, updated: at(1), app: { tags: [] } },
    { id: `${auto}/runs/run_a`, kind: 'run', automation: 'demo-canvas-slice', parent: auto, project_id: folder, last_seq: 0, run: { status: 'failed', finished_at: at(2) } },
    { id: `${auto}/runs/run_b`, kind: 'run', automation: 'demo-canvas-slice', parent: auto, project_id: folder, last_seq: 0, run: { status: 'succeeded', finished_at: at(3) } },
    { id: 'auto_225d743c_new-automation', kind: 'automation', automation: 'new-automation', title: 'new-automation', project_id: folder, last_seq: 0, updated: at(1) },
    { id: 'auto_ffffffff_daily/runs/run_c', kind: 'run', automation: 'daily', parent: 'auto_ffffffff_daily', project_id: 'p1', last_seq: 0, run: { status: 'running', started_at: at(4) } },
    { id: 'kept', kind: 'chat', parent: auto, project_id: folder, last_seq: 4, app: {} },
];
globalThis.fetch = (async (_url: string, init?: { body?: string }) => {
    const call = JSON.parse(init?.body ?? '{}'); asked.push(call.params);
    const body = old && call.params.kind ? { error: { code: -32602, message: 'unknown field kind' } } : { result: { sessions: all, total: all.length } };
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: call.id, ...body }), { headers: { 'content-type': 'application/json' } });
}) as typeof fetch;
const { historiesFrom } = await import('../src/features/automation/chat/histories');
const { chatsOf, historyText, matchesHistory } = await import('../src/features/automation/chat/HistoryRows');
const { homeOfSession, isAgentsChat } = await import('../src/features/automation/chat/agentsChats');
const { autoOf } = await import('../src/features/automation/runs/runFilters');
const { chatRecordsApi } = await import('../src/api/engine/chat/chatHistory.api');

test('one entry for each automation with its last run and the number of runs, newest first', () => {
    assert.deepEqual(historiesFrom(all as any).map(one => [one.name, one.home, one.runs, one.last?.status, historyText(one)]), [
        ['daily', 'p1', 1, 'running', historyText({ runs: 1, last: { status: 'running', at: at(4) } })],
        ['demo-canvas-slice', null, 2, 'succeeded', historyText({ runs: 2, last: { status: 'succeeded', at: at(3) } })],
        ['new-automation', null, 0, undefined, 'Has not run yet'],
    ]);
    assert.deepEqual(historiesFrom([]), []);
});

test('the sessions are asked for by kind, and an Engine without that filter gives them too', async () => {
    for (old of [false, true]) assert.deepEqual((await chatRecordsApi.automations()).map(one => one.id), all.slice(0, 5).map(one => one.id));
    assert.deepEqual(asked, [{ limit: 5000, kind: ['automation', 'run'] }, { limit: 5000, kind: ['automation', 'run'] }, { limit: 5000 }]);
});

test('a chat with an automation as parent stands under it, unless it is archived or has no words', () => {
    const one = historiesFrom(all as any)[1], chat = (id: string, more = {}) => ({ id, parent: auto, messages: [], messageCount: 2, ...more }) as any;
    assert.deepEqual(chatsOf(one, [chat('a'), chat('b', { archived: true }), chat('c', { messageCount: 0 }), chat('d', { parent: 'other' })]).map(kept => kept.id), ['a']);
    assert.ok(isAgentsChat(chat('a')) && !isAgentsChat(chat('d', { parent: 'plain-chat' })));
    assert.ok(matchesHistory(one, ' CANVAS ') && matchesHistory(one, 'personal', 'Personal') && !matchesHistory(one, 'daily'));
});

test('the default workspace is Personal, and the runs of a project that is gone are found by name', () => {
    assert.deepEqual([undefined, null, folder, 'p1'].map(id => homeOfSession(id)), [null, null, null, 'p1']);
    assert.deepEqual([autoOf('personal:x'), autoOf('p1:x'), autoOf('any:x')], [{ home: null, name: 'x' }, { home: 'p1', name: 'x' }, { name: 'x' }]);
});
