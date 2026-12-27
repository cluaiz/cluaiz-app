import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askOf, askText, asksIn, refusalOf, waitingWithout } from '../src/features/automation/approvals/asks';
import { namesConnection } from '../src/features/automation/connections/useConnectionUse';
import { placesFrom } from '../src/features/automation/places/places';

// Bundle like automation_run_pages.test.ts (see test/README.md). The texts are the ones the Engine writes (agents/src/plugins/http.rs,
// automation/host/src/engine.rs and http.rs, automation/core/src/run/waiting.rs).
const item = (method: string, principal: string, target: string) => ({ id: principal + method, method, principal, target, status: 'pending', created_at: '', expires_at: '' }) as any;
const places = placesFrom([{ id: 'shop', name: 'Shop', folder: 'C:\\Work\\Shop', work_dir: 'C:\\Work\\Shop' } as any], ['C:\\Home']);
const run = (run_id: string, more: object = {}) => ({ run_id, automation: 'invoice', status: 'waiting', project: 'C:\\Work\\Shop', created_at: '2026-12-27T10:00:00Z', ...more }) as any;
const approval = { waiting_for: { kind: 'approval', step: 'ask', question: 'Send it?' } };

test('a request says what it will do', () => {
    assert.deepEqual(askText(item('plugin:http-request', 'automation:shop:r1', 'POST https://api.example.com/v1/tickets via connection:shop:help-desk id=4 (412 bytes, request 0123456789abcdef)')),
        { title: 'Send data to api.example.com', text: 'It uses your saved connection “help-desk”. It sends 412 bytes.' });
    assert.deepEqual(askText(item('plugin:http-request', 'automation:shop:r1', 'DELETE https://api.example.com/v1/tickets/4 (0 bytes, request 0123456789abcdef)')), { title: 'Delete something at api.example.com', text: 'It uses no saved connection.' });
    assert.deepEqual(askText(item('automations.run', 'automation:invoice', 'invoice (r1): Send it (now)? — 14 mails')), { title: 'Send it (now)?', text: '14 mails' });
    assert.equal(askText(item('automations.run', 'automation:invoice', 'invoice (r1): Send it?')).title, 'Send it?');
    assert.equal(askText(item('mcp:postgres-write', 'automation:shop:r1', 'UPDATE x')).title, 'Change data in a database');
    assert.equal(askText(item('mcp:new.thing', 'automation:shop:r1', 'x')).title, 'Use mcp:new.thing');
});

test('a request finds its run, automation and place, also from a folder with a colon in it', () => {
    const live = [run('r1', approval), run('r2', { status: 'running' })];
    const step = askOf(item('automations.run', 'automation:invoice', 'invoice (r1): Send it?'), live, places);
    assert.deepEqual([step.run?.run_id, step.automation, step.home], ['r1', 'invoice', 'shop']);
    const http = askOf(item('plugin:http-request', 'automation:shop:r2', 'GET https://a.b/'), live, places);
    assert.deepEqual([http.run?.run_id, http.home], ['r2', 'shop']);
    assert.equal(askOf(item('plugin:http-request', 'automation:C:\\Home:r9', 'GET https://a.b/'), [], places).home, null);
    const unknown = askOf(item('plugin:http-request', 'automation:D:\\gone:r9', 'GET https://a.b/'), [], places);
    assert.equal(unknown.home, undefined);
    assert.equal(asksIn([step, http, unknown], false, null).length, 1, 'one whose place is not known is not hidden');
    assert.equal(asksIn([step, http, unknown], false, 'shop').length, 3);
    assert.equal(asksIn([step, http, unknown], true, null).length, 3);
});

test('a run at an approval step is counted once, by its request; without a request it is still listed', () => {
    const live = [run('r1', approval), run('r3', approval), run('r4', { waiting_for: { kind: 'event' } })];
    const asks = [askOf(item('automations.run', 'automation:invoice', 'invoice (r1): Send it?'), live, places)];
    assert.deepEqual(waitingWithout(live, asks).map(one => one.run_id), ['r3']);
});

test('history: denied, no answer in time, and calls that do not say which; other failures are no requests', () => {
    const failed = (error: object) => run('r1', { status: 'failed', finished_at: '2026-12-27T11:00:00Z', error });
    assert.deepEqual(refusalOf(failed({ kind: 'approval_rejected', message: 'not approved (owner): Delete 3 orders?', details: { approved: false, by: 'owner', note: 'Not yet', at: '2026-12-27T10:59:00Z' } })),
        { answer: 'denied', question: 'Delete 3 orders?', note: 'Not yet', at: '2026-12-27T10:59:00Z' });
    assert.equal(refusalOf(failed({ kind: 'approval_rejected', message: 'not approved (timeout): Go?' }))!.answer, 'late');
    assert.deepEqual(refusalOf(failed({ kind: 'timeout', message: 'nobody answered in time: Go?' })), { answer: 'late', question: 'Go?', at: '2026-12-27T11:00:00Z' });
    assert.equal(refusalOf(failed({ kind: 'approval_rejected', message: 'The owner did not approve this exact HTTP call' }))!.answer, 'refused');
    assert.equal(refusalOf(failed({ kind: 'timeout', message: 'the step took longer than 60s' })), null);
    assert.equal(refusalOf(failed({ kind: 'tool_error', message: 'x' })), null);
});

test('a connection is found in a file by its whole name', () => {
    const text = 'with: { connection: "connection:shop:billing-api" }';
    assert.equal(namesConnection(text, 'connection:shop:billing-api'), true);
    assert.equal(namesConnection(text, 'connection:shop:billing'), false);
});
