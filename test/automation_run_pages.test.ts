import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { useFlows } from '../src/features/automation/useFlows';
import { useFlowRuns } from '../src/features/automation/studio/useFlowRuns';
import { readRuns } from '../src/features/automation/runPages';
import { flowsApi, flowsIn } from '../src/api/engine/automation';
import { useAgentsHome } from '../src/store/workspace/useAgentsHome';

// Bundle with --alias:react=./test/helpers/hookReact (the hooks run with their effects and state, no DOM).
// A stand-in for the Engine's automations.runs: newest first, 20 a page, `next` the last run of the page; a cursor whose
// run is gone starts again from the newest page, as the Engine does.
const mount = (runtime as any).mount as <T>(hook: () => T) => { out: T; unmount(): void };
const tick = (ms = 10) => new Promise(resolve => setTimeout(resolve, ms));
const api = flowsApi as any;
let engine: any[] = [];
let olderDelay = 0;
let reads = 0;
let failRuns = false;
const run = (home: string, n: number, status = 'succeeded') => ({ run_id: `${home}${n}`, automation: 'w', status, created_at: 'x', home });
const runs = (home: string, newest: number) => Array.from({ length: newest }, (_, i) => run(home, newest - i));
api.list = async () => [];
api.runsPage = async (_ref: unknown, after?: string, _signal?: unknown, project?: string | null, limit = 20) => {
    reads++;
    if (failRuns) throw new Error('read failed');
    const home = project === undefined ? useAgentsHome.getState().home : project;
    let list = engine.filter(item => item.home === home);
    if (after) { const at = list.findIndex(item => item.run_id === after); list = list.slice(at + 1); }
    const page = { runs: list.slice(0, limit).map(item => ({ ...item })), next: list.length > limit ? list[limit - 1].run_id : null };
    if (after) await tick(olderDelay);
    return page;
};
const ids = (list: { run_id: string }[] | null) => (list ?? []).map(item => item.run_id);
/** Runs of `home` older than the newest shown and not shown: a gap */
const gap = (list: { run_id: string }[] | null, home: string) => {
    const shown = ids(list), oldest = Math.min(...shown.map(id => +id.slice(1)));
    return engine.filter(item => item.home === home && +item.run_id.slice(1) >= oldest && !shown.includes(item.run_id)).map(item => item.run_id);
};

test('a home change while older runs load shows only the new home', async () => {
    olderDelay = 60; engine = [...runs('A', 45), ...runs('B', 30)];
    useAgentsHome.setState({ home: 'A' });
    const view = mount(() => useFlows());
    await tick(30);
    void view.out.moreRuns!();
    await tick(5);
    useAgentsHome.setState({ home: 'B' });
    await tick(150);
    assert.deepEqual(ids(view.out.runs).filter(id => id.startsWith('A')), []);
    assert.equal(ids(view.out.runs).length, 20);
    await view.out.moreRuns!();
    await tick(90);
    assert.deepEqual(gap(view.out.runs, 'B'), []);
    assert.equal(ids(view.out.runs).length, 30);
    view.unmount();
});

test('a refresh after more than a page of new runs, or during a load of older runs, leaves no gap', async () => {
    olderDelay = 0; engine = runs('A', 45);
    useAgentsHome.setState({ home: 'A' });
    let view = mount(() => useFlows());
    await tick(30);
    await view.out.moreRuns!();
    await tick(30);
    engine = runs('A', 75);
    await view.out.refresh();
    await tick(20);
    assert.deepEqual(gap(view.out.runs, 'A'), []);
    assert.ok(view.out.moreRuns);
    view.unmount();

    engine = runs('A', 45);
    view = mount(() => useFlows());
    await tick(30);
    olderDelay = 60;
    const older = view.out.moreRuns!();
    engine = runs('A', 48);
    await view.out.refresh();
    await older;
    await tick(30);
    assert.deepEqual(gap(view.out.runs, 'A'), []);
    view.unmount();
});

test('a run on an older page updates when it ends, polling stops, and removed runs leave the list', async () => {
    olderDelay = 0; engine = runs('A', 45);
    engine[25].status = 'running';
    useAgentsHome.setState({ home: 'A' });
    const view = mount(() => useFlows());
    await tick(30);
    await view.out.moreRuns!();
    await tick(20);
    engine[25].status = 'succeeded';
    await tick(2_500);
    assert.equal(view.out.runs!.find(item => item.run_id === 'A20')?.status, 'succeeded');
    reads = 0;
    await tick(4_500);
    assert.equal(reads, 0);
    engine = engine.filter(item => +item.run_id.slice(1) > 40);
    await view.out.refresh();
    await tick(20);
    assert.deepEqual(ids(view.out.runs), ['A45', 'A44', 'A43', 'A42', 'A41']);
    view.unmount();
});

test('an automation change while its older runs load shows only the new automation', async () => {
    olderDelay = 60; engine = [...runs('A', 45)];
    const editor = flowsIn('A');
    let name = 'w';
    const view = mount(() => useFlowRuns(name, editor));
    await tick(30);
    void view.out.more!();
    await tick(5);
    engine = [...engine, ...runs('Z', 3)].map(item => item.home === 'Z' ? { ...item, home: 'A', automation: 'other', run_id: `X${item.run_id}` } : item);
    const byName = api.runsPage;
    api.runsPage = async (ref: { name?: string }, ...rest: unknown[]) => {
        const page = await byName(ref, ...rest);
        return { ...page, runs: page.runs.filter((item: any) => item.automation === (ref?.name ?? item.automation)) };
    };
    name = 'other';
    (view as any).render();
    await tick(150);
    assert.deepEqual(ids(view.out.runs).filter(id => !id.startsWith('X')), []);
    api.runsPage = byName;
    view.unmount();
});

test('a cursor whose run was removed does not read the newest page again and again', async () => {
    const all = runs('A', 45);
    let calls = 0;
    const read = async (after?: string) => {
        calls++;
        // The cursor's run is gone: the Engine starts again from the newest page
        const list = after && after !== 'A26' ? all.slice(all.findIndex(item => item.run_id === after) + 1) : all;
        return { runs: list.slice(0, 20), next: list.length > 20 ? list[19].run_id : null };
    };
    const page = await readRuns(read, 100);
    assert.equal(calls, 2);
    assert.equal(page.runs.length, 20);
    assert.equal(page.next, 'A26');
});

test('an empty page with a next cursor (an older Engine filtering Personal runs) is read on, not taken as the end', async () => {
    const pages: Record<string, any> = {
        start: { runs: [], next: 'o20' },
        o20: { runs: [], next: 'o40' },
        o40: { runs: [run('A', 3), run('A', 2), run('A', 1)], next: null },
    };
    const page = await readRuns(async after => pages[after ?? 'start'], 20);
    assert.deepEqual(ids(page.runs), ['A3', 'A2', 'A1']);
    assert.equal(page.next, null);
});

test('a cursor whose run was removed while a new run arrived keeps the list in order and the cursor where it was', async () => {
    const first = runs('A', 45).slice(0, 20), again = runs('A', 46).slice(0, 20);
    const page = await readRuns(async after => after ? { runs: again, next: 'A27' } : { runs: first, next: 'A26' }, 60);
    assert.deepEqual(ids(page.runs).slice(-2), ['A27', 'A26']);
    assert.equal(page.runs.length, 20);
    assert.equal(page.next, 'A26');
});

test('ten pages of runs with one still going are read in one call per refresh', async () => {
    olderDelay = 0; engine = runs('A', 400);
    engine[0].status = 'running';
    useAgentsHome.setState({ home: 'A' });
    const view = mount(() => useFlows());
    await tick(30);
    for (let click = 0; click < 9; click++) { await view.out.moreRuns!(); await tick(10); }
    assert.equal(view.out.runs!.length, 200);
    reads = 0;
    await view.out.refresh();
    assert.equal(reads, 1);
    view.unmount();
});

test('a failed Show older runs adds one page on the next click, not two', async () => {
    olderDelay = 0; engine = runs('A', 300);
    useAgentsHome.setState({ home: 'A' });
    const view = mount(() => useFlows());
    await tick(30);
    failRuns = true;
    await view.out.moreRuns!();
    await tick(10);
    failRuns = false;
    await view.out.moreRuns!();
    await tick(20);
    assert.equal(view.out.runs!.length, 40);
    view.unmount();
});
