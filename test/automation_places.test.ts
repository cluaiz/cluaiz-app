import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';

// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md). The Engine is a stand-in behind fetch.
const at = { url: 'http://app.test/automation' };
const history: string[] = [];
const page = (globalThis as any).window ??= globalThis;
Object.defineProperty(page, 'location', { configurable: true, get: () => new URL(at.url) });
const move = (how: string) => (_state: unknown, _title: string, to: string) => { history.push(`${how} ${to}`); at.url = new URL(to, at.url).href; };
Object.defineProperty(page, 'history', { configurable: true, value: { state: null, pushState: move('push'), replaceState: move('replace') } });
const { fewAtOnce, folderKey, placeName, placeOfRun, placesFrom } = await import('../src/features/automation/places/places');
const { readPlace, writePlace } = await import('../src/features/automation/automationRoute');
const { flowId, homeOfFlow, useFlows } = await import('../src/features/automation/useFlows');
const { useAgentsHome } = await import('../src/store/workspace/useAgentsHome');

const mount = (runtime as any).mount as <T>(hook: () => T) => { out: T; unmount(): void };
const tick = (ms = 10) => new Promise(resolve => setTimeout(resolve, ms));
const project = (id: string, name: string, work_dir: string) => ({ id, name, kind: 'linked', folder: `C:\\kept\\${id}`, work_dir, created: '', updated: '', revision: 1 }) as any;
const places = placesFrom([project('b', 'Beta', 'C:\\Work\\Beta\\'), project('a', 'Alpha', 'C:\\Work\\Alpha')], ['C:\\Home\\workspace', undefined, 'C:\\Work\\Alpha']);

test('places: Personal first, projects by name, and a run finds its place however its folder is written', () => {
    assert.deepEqual(places.map(place => place.name), ['Personal', 'Alpha', 'Beta']);
    assert.equal(folderKey('\\\\?\\C:\\Work\\Beta\\'), 'c:/work/beta');
    assert.equal(placeOfRun({ project: '//?/c:/work/beta' }, places)?.home, 'b');
    assert.equal(placeOfRun({ project: 'C:\\Home\\workspace' }, places)?.home, null);
    assert.equal(placeOfRun({ project: 'C:/Work/Alpha' }, places)?.home, 'a', 'the folder open in the Engine is the project, not Personal');
    assert.equal(placeOfRun({ project: 'D:/gone/Old shop' }, places), undefined);
    assert.equal(placeName({ project: 'D:\\gone\\Old shop' }, places), 'Old shop');
});

test('fewAtOnce never runs more than asked at the same time and does every item once', async () => {
    let now = 0, most = 0;
    const done: number[] = [];
    await fewAtOnce(Array.from({ length: 23 }, (_, i) => i), 4, async i => { now++; most = Math.max(most, now); await tick(1); now--; done.push(i); });
    assert.equal(most, 4);
    assert.deepEqual(done.sort((x, y) => x - y), Array.from({ length: 23 }, (_, i) => i));
});

test('the address: places, filters, old Activity links and the way back to the list of all', () => {
    const read = (query: string) => { at.url = `http://app.test/automation${query}`; return readPlace(); };
    assert.deepEqual(read(''), { section: 'home', flow: null, home: null, all: true, filters: {} });
    assert.deepEqual(read('?s=activity&home=a'), { section: 'runs', flow: null, home: 'a', all: false, filters: { tab: 'activity' } });
    assert.deepEqual(read('?s=runs&home=personal&status=failed&q=mail'), { section: 'runs', flow: null, home: null, all: false, filters: { status: 'failed', q: 'mail' } });
    assert.equal(read('?flow=x').all, false, 'an older link to an automation is one of Personal');
    assert.deepEqual(read('?s=workflows&flow=x&home=a&from=all'), { section: 'workflows', flow: 'x', home: 'a', all: true, filters: {} });
    for (const place of [read('?s=runs&home=all&status=failed&time=7d'), read('?s=workflows&flow=x&home=a&from=all'), read('?s=approvals&home=personal')]) {
        at.url = 'http://app.test/automation';
        writePlace(place);
        assert.deepEqual(readPlace(), place);
    }
    history.length = 0;
    writePlace({ section: 'runs', flow: null, home: null, all: true, filters: {} });
    writePlace({ section: 'runs', flow: null, home: null, all: true, filters: { status: 'failed' } }, true);
    writePlace({ section: 'runs', flow: null, home: null, all: true, filters: { status: 'failed' } });
    assert.deepEqual(history, ['push /automation?s=runs&home=all', 'replace /automation?s=runs&home=all&status=failed']);
});

const calls: [string, any][] = [];
let broken: string | null = null, open = 0, mostOpen = 0;
const flow = (home: string | undefined, name: string, path = `${home ?? 'personal'}/${name}`) => ({ name, project: '~', path, format: 'yaml', enabled: true, hash: 'h' });
const listed: Record<string, any[]> = { personal: [flow(undefined, 'same'), flow(undefined, 'twice', 'a/twice')], a: [flow('a', 'same'), flow('a', 'twice')], b: [flow('b', 'same')] };
globalThis.fetch = (async (_url: unknown, init: any) => {
    const body = JSON.parse(init.body), p = body.params ?? {};
    calls.push([body.method, p]);
    open++; mostOpen = Math.max(mostOpen, open);
    await tick(3);
    open--;
    const answer = (result: unknown) => new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, ...(result === undefined ? { error: { code: -32000, message: 'disk full' } } : { result }) }), { headers: { 'content-type': 'application/json' } });
    switch (body.method) {
        case 'automations.list': return answer(broken === p.project ? undefined : { automations: listed[p.project ?? 'personal'] ?? [] });
        case 'automations.runs': return answer({ runs: [{ run_id: 'r1', automation: 'same', project: 'C:\\Work\\Beta', status: 'failed', created_at: '2026-12-27T10:00:00Z' }], next: null });
        case 'automations.disable': return answer({ automation: { ...flow(p.project, p.name), enabled: false } });
        case 'automations.delete': return answer({ removed: p.name });
        default: return answer({ run_id: 'r2' });
    }
}) as any;
const sent = (method: string) => calls.filter(([name]) => name === method).map(([, params]) => params);

test('all places: one list and one runs call, each automation keeps its place, an action re-reads only that place', async () => {
    useAgentsHome.setState({ home: null });
    const view = mount(() => useFlows({ all: true, places }));
    await tick(60);
    assert.deepEqual(view.out.flows!.map(flowId), ['/same', 'a/same', 'a/twice', 'b/same'], 'the file that two lists hold is shown once, as the project\'s');
    assert.equal(new Set(view.out.flows!.map(flowId)).size, 4);
    assert.deepEqual(sent('automations.runs'), [{ limit: 20 }], 'every place in one call, with neither project nor personal');
    assert.equal(view.out.readHomes.size, 3);
    const ofB = view.out.flows!.find(item => homeOfFlow(item, null) === 'b')!;
    calls.length = 0;
    await view.out.setEnabled(ofB, false);
    assert.deepEqual(sent('automations.disable'), [{ name: 'same', project: 'b' }]);
    assert.deepEqual(sent('automations.list'), [{ project: 'b' }]);
    calls.length = 0;
    await view.out.remove(view.out.flows![0]);
    assert.deepEqual(sent('automations.delete'), [{ name: 'same' }], 'Personal names no project');
    calls.length = 0;
    await view.out.rerunFrom(view.out.runs![0], 'send');
    assert.deepEqual(sent('automations.rerun_from'), [{ run_id: 'r1', from: 'send' }]);
    assert.deepEqual(sent('automations.list'), [{ project: 'b' }]);
    view.unmount();
});

test('all places: a place that cannot be read is named, the others are shown, and it can be read again', async () => {
    broken = 'a';
    const view = mount(() => useFlows({ all: true, places }));
    await tick(60);
    assert.deepEqual([...view.out.failedPlaces.keys()], ['a']);
    assert.equal(view.out.error, '');
    assert.deepEqual(view.out.flows!.map(flowId), ['/same', '/twice', 'b/same']);
    broken = null;
    await view.out.refreshFlows(['a']);
    await tick(10);
    assert.equal(view.out.failedPlaces.size, 0);
    assert.equal(view.out.flows!.length, 4);
    view.unmount();
});

test('all places: 60 projects are read four lists at a time', async () => {
    const many = placesFrom(Array.from({ length: 60 }, (_, i) => project(`p${i}`, `P${i}`, `C:\\p${i}`)), []);
    mostOpen = 0; calls.length = 0;
    const view = mount(() => useFlows({ all: true, places: many }));
    await tick(400);
    assert.equal(sent('automations.list').length, 61);
    assert.ok(mostOpen <= 5, `${mostOpen} calls at once: four lists and the runs`);
    view.unmount();
});
