import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';

// Bundle with --alias:react=./test/helpers/hookReact (see test/README.md). The Engine is a stand-in behind fetch.
const kept: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (key: string) => kept[key] ?? null, setItem: (key: string, value: string) => { kept[key] = value; } };
const asked: string[] = [];
const flow = (name: string) => ({ name, project: '~', path: `x/${name}`, format: 'yaml', hash: `h-${name}`, enabled: true });
const many = (letter: string, count: number) => Array.from({ length: count }, (_, i) => flow(`${letter}${i}`));
let listed: Record<string, unknown[]> = {};
globalThis.fetch = (async (_url: string, init?: { body?: string }) => {
    const call = JSON.parse(init?.body ?? '{}'), of = call.params ?? {};
    const answer = (result: unknown) => new Response(JSON.stringify({ jsonrpc: '2.0', id: call.id, result }), { headers: { 'content-type': 'application/json' } });
    if (call.method === 'automations.list') return answer({ automations: listed[of.project ?? 'personal'] ?? [] });
    if (call.method !== 'automations.get') return answer({ runs: [], next: null });
    asked.push(`${of.project ?? 'personal'}/${of.name}`);
    await new Promise(done => setTimeout(done, 5));
    return answer({ automation: flow(of.name), format: 'yaml', text: `name: ${of.name}\nmeta: { folder: " Clients / ${of.name[0]} " }\n` });
}) as typeof fetch;
const { groupFlows, keepOpen, openAtFirst, placesWithout, readOpen, SMALL } = await import('../src/features/automation/workflows/flowGroups');
const { useFlowFolders } = await import('../src/features/automation/folders/flowFolders');
const { flowId, useFlows } = await import('../src/features/automation/useFlows');
const { callerOf } = await import('../src/features/automation/runs/runFilters');

const mount = (runtime as any).mount as <T>(hook: () => T) => { out: T; unmount(): void };
const places = [null, 'a', 'z'].map(home => ({ home, name: home ?? 'Personal', folders: [`C:/${home}`] }));
/** The automations as the App lists them, which is how each one knows its place */
async function listOf(lists: Record<string, unknown[]>) {
    listed = lists;
    const view = mount(() => useFlows({ all: true, places }));
    await new Promise(done => setTimeout(done, 60));
    const flows = view.out.flows!; view.unmount();
    return (id: string) => id ? flows.find(item => flowId(item) === id)! : flows as any;
}
const names = (home: string | null) => home === null ? 'Personal' : { z: 'Zoo', a: 'Alpha' }[home] ?? home;

test('groups: Personal, then projects by name, each with its folders and then what is in none', async () => {
    const of = await listOf({ z: [flow('one')], personal: [flow('b'), flow('a')], a: [flow('two'), flow('three')] });
    const list = groupFlows(of('') as any, { 'a/two': 'Work', '/b': 'Reports', 'a/three': 'Archive' }, names);
    assert.deepEqual(list.map(place => [place.name, place.count, place.folders.map(folder => `${folder.name} ${folder.count}`), place.flows.map(item => item.name)]),
        [['Personal', 2, ['Reports 1'], ['a']], ['Alpha', 2, ['Archive 1', 'Work 1'], []], ['Zoo', 1, [], ['one']]]);
    assert.equal(new Set(list.flatMap(place => [place.key, ...place.folders.map(folder => folder.key)])).size, 6);
    assert.deepEqual(list.map(place => openAtFirst(place, SMALL + 1)), [true, false, false], 'many: only Personal');
    assert.ok(list.every(place => openAtFirst(place, SMALL)) && list[1].folders.every(folder => openAtFirst(folder, SMALL)), 'few: all open');
    const all = [...places, { home: 'e', name: 'Empty', folders: [] }, { home: 'slow', name: 'Not read', folders: [] }], read = new Set([null, 'a', 'z', 'e']);
    assert.deepEqual(placesWithout(of('') as any, all, read).map(place => place.name), ['Empty'], 'a project whose list is not read is not called empty');
    assert.deepEqual([placesWithout([], all, read).length, placesWithout([], all, read, ' EMP ').length, placesWithout([], all, new Set([null])).length], [3, 1, 0]);
    keepOpen({ [list[1].key]: true });
    assert.deepEqual(readOpen(), { [list[1].key]: true });
    kept.cluaiz_flow_groups_v1 = 'broken';
    assert.deepEqual(readOpen(), {});
});

test('folders: those of the open places are read first, read ones show while others wait, and none is read twice', async () => {
    const flows = (await listOf({ a: many('a', 30), z: many('z', 4) }))('') as any;
    const first = { current: new Set(['z']) } as any;
    const view = mount(() => useFlowFolders(flows, true, first));
    await new Promise(done => setTimeout(done, 1));
    assert.equal(view.out.unread.size, 34);
    await new Promise(done => setTimeout(done, 20));
    assert.deepEqual(asked.slice(0, 4).sort(), ['z/z0', 'z/z1', 'z/z2', 'z/z3']);
    await new Promise(done => setTimeout(done, 700));
    assert.equal(view.out.unread.size, 0);
    assert.equal(view.out.folders[flowId(flows[0])], 'Clients/a');
    assert.equal(asked.length, 34);
    view.unmount();
    const copy = [...flows], again = mount(() => useFlowFolders(copy, true, first));
    await new Promise(done => setTimeout(done, 50));
    assert.deepEqual([again.out.unread.size, asked.length], [0, 34]);
    again.unmount();
});

test('the chat that started a run is taken from the run only', () => {
    assert.equal(callerOf({ kind: 'tool', caller: { kind: 'chat', chat_id: 'c1' } })?.chatId, 'c1');
    for (const trigger of [undefined, { kind: 'tool' }, { kind: 'tool', caller: { kind: 'mcp' } }, { kind: 'schedule' }]) assert.equal(callerOf(trigger)?.chatId, undefined);
});
