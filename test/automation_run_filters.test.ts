import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoOf, coverage, engineAsk, filterRuns, inApp, periodOf, periodParam } from '../src/features/automation/runs/runFilters';
import { daySummary, dayBeside, filterLines, linesOf, originOf, utcDaysOf } from '../src/features/automation/runs/activity';
import { shortWhen } from '../src/features/automation/RunStatusBadge';

// Bundle like automation_run_pages.test.ts (see test/README.md).
const now = new Date(2026, 11, 27, 15, 0).getTime();
const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).toISOString();
const run = (id: string, day: number, more: object = {}) => ({ run_id: id, automation: 'daily-report', status: 'succeeded', created_at: at(day), ...more }) as any;
const runs = [run('5', 27), run('4', 26, { status: 'failed', error: { step: 'fetch', message: 'The server answered 503' }, trigger: { kind: 'schedule' } }), run('3', 20, { automation: 'invoice-check', trigger: { kind: 'tool' } }), run('2', 10)];
const ids = (list: { run_id: string }[]) => list.map(item => item.run_id).join('');
const place = () => 'Shop data';

test('a time in the address reads back as it was written, and nonsense is any time', () => {
    for (const text of ['7d', '1d', '2026-12', '2026-12-01_2026-12-05']) assert.equal(periodParam(periodOf(text)), text);
    for (const text of [undefined, '', '0d', '2026-13', 'x', '2026-99-99_2026-99-99']) assert.equal(periodParam(periodOf(text)), undefined);
});

test('the Engine gets what it can do; words, the trigger and a last day stay with the App and read 200 at a time', () => {
    assert.deepEqual(engineAsk({}, now), { page: 20 });
    assert.deepEqual(engineAsk({ status: 'running', auto: 'p1:daily-report', time: '1d' }, now), { name: 'daily-report', home: 'p1', status: ['queued', 'running'], since: new Date(2026, 11, 27).toISOString(), page: 20 });
    assert.equal(engineAsk({ auto: 'personal:x' }, now).home, null);
    assert.equal(engineAsk({ status: 'nonsense' }, now).status, undefined);
    assert.equal(autoOf('no-place'), null);
    assert.deepEqual(engineAsk({ time: '2026-11' }, now), { since: new Date(2026, 10, 1).toISOString(), page: 200 });
    assert.deepEqual([inApp({ q: ' ' }, now), inApp({ q: 'a' }, now), inApp({ trigger: 'file' }, now), inApp({ time: '7d' }, now), inApp({ time: '2026-11' }, now)], [false, true, true, false, true]);
});

test('the App filters by words in name, place, step and error, by trigger, and by the last day', () => {
    assert.equal(ids(filterRuns(runs, {}, now, place)), '5432');
    assert.equal(ids(filterRuns(runs, { q: '503 FETCH' }, now, place)), '4');
    assert.equal(ids(filterRuns(runs, { q: 'shop invoice' }, now, place)), '3');
    assert.equal(ids(filterRuns(runs, { trigger: 'tool' }, now, place)), '3');
    assert.equal(ids(filterRuns(runs, { trigger: 'manual' }, now, place)), '52', 'a run without a trigger was started by hand');
    assert.equal(ids(filterRuns(runs, { time: '2026-12-01_2026-12-20' }, now, place)), '32', 'the last day belongs to it');
});

test('a filter over the runs read so far never looks like one over all of them', () => {
    assert.equal(coverage(12, 200, true, true), '12 of the newest 200 runs match. Older runs are not searched yet.');
    assert.equal(coverage(1, 45, false, true), '1 of 45 runs match');
    assert.equal(coverage(20, 20, true, false), 'The newest 20 runs');
    assert.equal(coverage(1, 1, false, false), '1 run');
});

test('a day of this computer is read from the UTC days that hold it, newest first', () => {
    const days = utcDaysOf('2026-12-27');
    assert.ok(days.length === (new Date(2026, 11, 27).getTimezoneOffset() === 0 ? 1 : 2), days.join());
    const line = (day: number, hour: number) => ({ ts: at(day, hour), kind: 'tool_call' });
    assert.deepEqual(linesOf('2026-12-27', [line(26, 23), line(27, 0), line(27, 23), line(28, 0)]).map(item => new Date(item.ts).getHours()), [23, 0]);
    assert.equal(dayBeside('2026-12-01', -1), '2026-11-30');
    assert.equal(dayBeside('2026-12-31', 1), '2027-01-01');
});

test('activity: a line finds its place through its chat, and place, kind and words narrow it', () => {
    const chats = new Map([['c1', { id: 'c1', title: 'Budget', project_id: 'p1', last_seq: 1 }], ['c2', { id: 'c2', title: 'Trip', last_seq: 1 }]]);
    const lines = [{ ts: at(27), kind: 'model_call', session: 'c1', model: 'qwen3' }, { ts: at(27), kind: 'tool_call', session: 'c2/agents/reviewer', tool: 'read_file' },
        { ts: at(27), kind: 'automation_run', automation: 'daily', project: 'p1', status: 'failed' }, { ts: at(27), kind: 'automation_run', automation: 'mine' }, { ts: at(27), kind: 'tool_call', session: 'gone', tool: 'read_file' }];
    assert.deepEqual(lines.map(line => originOf(line, chats).home), ['p1', null, 'p1', null, undefined]);
    assert.equal(filterLines(lines, { home: 'p1' }, chats).length, 2);
    assert.equal(filterLines(lines, { home: null }, chats).length, 2, 'a line whose chat is gone is not called Personal');
    assert.equal(filterLines(lines, { what: 'tool_call', q: 'trip' }, chats).length, 1);
    assert.equal(filterLines(lines, { q: 'failed' }, chats).length, 1);
    assert.equal(daySummary(lines), 'Used a tool 2 · Ran an automation 2 · Asked a model 1');
});

test('the time of a row: minutes, today, then the day', () => {
    assert.equal(shortWhen(new Date(now - 20_000).toISOString(), now), 'Just now');
    assert.equal(shortWhen(new Date(now - 5 * 60_000).toISOString(), now), '5 min ago');
    assert.match(shortWhen(at(27, 9), now), /^Today, /);
    assert.doesNotMatch(shortWhen(at(20), now), /2026/);
    assert.match(shortWhen(new Date(2025, 4, 3).toISOString(), now), /2025/);
});
