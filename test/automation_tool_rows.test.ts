import { test } from 'node:test';
import assert from 'node:assert/strict';

(globalThis as any).window ??= globalThis;
(globalThis as any).addEventListener ??= () => undefined;
Object.defineProperty(globalThis, 'location', { configurable: true, value: new URL('http://app.test/') });
(globalThis as any).localStorage ??= { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
const { automationOf, withAutomations } = await import('../src/features/automation/chat/toolRows');
const call = (name: string, more = {}) => ({ id: name, name, status: 'completed', ...more }) as any;

test('a call names the automation it ran or saved', () => {
    assert.deepEqual(automationOf(call('automation_weekly-report')), { name: 'weekly-report', did: 'ran' });
    assert.deepEqual(automationOf(call('automation_a_b', { status: 'failed' })), { name: 'a_b', did: 'ran' }, 'a failed run is a run');
    assert.deepEqual(automationOf(call('save_automation', { result: '{"saved":true,"name":"daily"}' })), { name: 'daily', did: 'saved' });
    for (const path of ['C:\\x\\.agents\\automations\\daily.yaml', '/x/.agents/automations/daily.yml', '/x/.agents/automations/daily.json'])
        assert.deepEqual(automationOf(call('write_file', { arguments: JSON.stringify({ path }) })), { name: 'daily', did: 'saved' });
});

test('any other call, a refused save and a cut name give none', () => {
    for (const other of [call('web_search'), call('automation_'), call(`automation_${'x'.repeat(53)}`), call('save_automation', { result: '{"done":false}' }), call('save_automation', { result: 'broken' }),
        call('save_automation', { status: 'running' }), call('write_file', { arguments: '{"path":"/x/notes/daily.yaml"}' }), call('write_file'), call('read_file', { arguments: '{"path":"/x/.agents/automations/a.yaml"}' })])
        assert.equal(automationOf(other), null, other.name);
});

test('only rows of automations get a title and a link, and a list without them stays the same object', () => {
    const plain = [call('web_search')];
    assert.equal(withAutomations(plain), plain);
    assert.equal(withAutomations(undefined), undefined);
    const rows = withAutomations([call('web_search'), call('automation_daily')])!;
    assert.deepEqual(rows.map(row => [row.title, row.link?.label]), [[undefined, undefined], ['Automation: daily', 'Open in Agents']]);
});
