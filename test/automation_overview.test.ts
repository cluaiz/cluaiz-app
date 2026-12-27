import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blocked, failingToday, todayCounts, upcoming } from '../src/features/automation/home/overview';
import { matchesStatus } from '../src/features/automation/home/homeText';
import { engineAsk } from '../src/features/automation/runs/runFilters';

// Bundle like automation_run_pages.test.ts (see test/README.md).
const now = new Date(2026, 11, 27, 15, 0).getTime();
const at = (hour: number, day = 27) => new Date(2026, 11, day, hour).toISOString();
const run = (automation: string, status: string, created_at: string) => ({ run_id: `${automation}${created_at}`, automation, status, created_at }) as any;
const flow = (name: string, more: object = {}) => ({ name, project: '', path: name, format: 'yaml', enabled: true, triggers: [], problems: [], ...more }) as any;

test('an automation needs the person when its last finished run today failed, not when it worked again since', () => {
    const runs = [run('a', 'failed', at(9)), run('a', 'succeeded', at(8)), run('b', 'succeeded', at(10)), run('b', 'failed', at(9)), run('c', 'failed', at(23, 26)),
        run('d', 'running', at(14)), run('d', 'failed', at(11)), run('d', 'failed', at(7)), run('e', 'cancelled', at(12)), run('e', 'failed', at(6))];
    const list = failingToday(runs, one => one.automation, now);
    assert.deepEqual(list.map(one => [one.key, one.failed]), [['e', 1], ['d', 2], ['a', 1]]);
    assert.deepEqual(list.find(one => one.key === 'a')!.strip.map(one => one.status), ['succeeded', 'failed'], 'the oldest first');
    const twoPlaces = failingToday([run('same', 'failed', at(9)), run('same', 'succeeded', at(10))], one => one.status, now);
    assert.equal(twoPlaces.length, 1, 'the same name in two places is two automations');
});

test('a number of today and the list it opens begin at the same time', () => {
    const runs = [run('a', 'failed', at(0)), run('a', 'failed', at(23, 26)), run('a', 'succeeded', at(3))];
    assert.deepEqual(todayCounts(runs, now), { failed: 1, worked: 1 });
    assert.equal(engineAsk({ time: '1d' }, now).since, at(0));
});

test('next by schedule: only automations that are on, the next first', () => {
    const when = (next_at: string, status = 'active') => ({ triggers: [{ id: 't', kind: 'schedule', status, next_at }] });
    assert.deepEqual(upcoming([flow('late', when(at(20))), flow('off', { ...when(at(16)), enabled: false }), flow('soon', when(at(17))), flow('asks', when(at(16), 'waiting_for_permission')), flow('none')]).map(one => one.flow.name), ['soon', 'late']);
});

test('automations that cannot start say why, and only a permission offers the review', () => {
    const list = blocked([flow('ok'), flow('broken', { problems: [{ severity: 'error', code: '', path: '', message: 'No such tool' }] }), flow('asks', { triggers: [{ id: 't', kind: 'file', status: 'waiting_for_permission', message: 'It reads C:/x' }] }), flow('warned', { problems: [{ severity: 'warning', code: '', path: '', message: 'x' }] })]);
    assert.deepEqual(list.map(one => [one.flow.name, one.reason, one.needsYes]), [['broken', 'No such tool', false], ['asks', 'Waiting for your permission: It reads C:/x', true]]);
    assert.deepEqual([...list.map(one => one.flow), flow('ok')].map(one => matchesStatus(one, 'problems')), [true, true, false], 'the list behind "See all" holds them');
});
