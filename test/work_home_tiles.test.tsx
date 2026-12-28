import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { hintOf, soleAction } from '../src/features/notebook/disk/DiskFolder';
import { AgentsFolder } from '../src/features/notebook/agents/AgentsFolder';
import { inAgentsFolder, routeIn } from '../src/features/notebook/agentsFolder';
import { addSourceMenu } from '../src/features/sources/addSourceMenu';
import { readWorkRoute } from '../src/features/notebook/workNavigation';
import { homeTiles } from '../src/features/notebook/homeTiles';
import { artifactsLook } from '../src/features/library/homeArtifacts';
import { countInside, countSources, removeSource, writeSource } from '../src/features/sources/disk';
import { sourcesTile } from '../src/features/sources/look';
import { FORMAT, type Source } from '../src/features/sources/record';
import { FakeArtifacts } from './helpers/fakeArtifacts';
import { fakeEngine } from './helpers/fakeSourcesEngine';

const element = (type: unknown, props: object) => ({ type, props });
// The hook runtime draws nothing: what a page would draw is read from its elements
Object.assign((runtime as any).default, { jsx: element, jsxs: element });
const engine = fakeEngine();
beforeEach(() => engine.reset());
const BASE = '/home/workspace/shop';
const homes = [['Shop', BASE, 'shop'], ['Personal', '/home/workspace', undefined]] as const;

test('the .agents page of a project and of Personal never lists sources; the top level of both does, beside .agents', () => {
    for (const [name, base, projectId] of homes) {
        const route = { viewId: 'personal', projectId, trail: [] };
        const page = AgentsFolder({ base, homeName: name, route, projectId, sizesFrom: base }) as any;
        assert.deepEqual(page.props.fixed.map((part: any) => part.name), ['AGENTS.md', 'rules', 'skills', 'memory', 'automations']);
        assert.equal(page.props.root, `${base}/.agents`);
        const tiles = homeTiles(base, name, route);
        assert.deepEqual(tiles.map(tile => tile.name), ['.agents', 'sources']);
        assert.equal(tiles[1].path, `${base}/sources`);
    }
});

test('artifacts stands first, only with an Engine that keeps them, and is the folder the Engine writes', async () => {
    const kept = new FakeArtifacts(), listed: any[] = [];
    kept.items = [['a', 'shop'], ['b', 'shop'], ['c', 'other'], ['d', null], ['e', 'shop', 'gone']].map(([id, project_id, deleted = null]) =>
        ({ id, title: id, named: false, type: 'page', project_id, starred: false, pinned: false, deleted, created: '', versions: [{ number: 1, created: '', size: 1, extension: 'html', session_id: 'c', message_id: null, key: id }] })) as any;
    engine.on('artifacts.list', params => { listed.push(params); return kept.reply('artifacts.list', params); });
    for (const [name, base, projectId] of homes) {
        const route = { viewId: 'all', projectId, trail: [] };
        for (const offered of [null, false]) assert.deepEqual(homeTiles(base, name, route, undefined, offered).map(tile => tile.name), ['.agents', 'sources']);
        const tiles = homeTiles(base, name, route, undefined, true);
        assert.deepEqual(tiles.map(tile => tile.name), ['artifacts', '.agents', 'sources']);
        assert.equal(tiles[0].path, `${base}/artifacts`);
        assert.deepEqual(await tiles[0].inside!(), [projectId ? '2 items' : '1 item']);
    }
    assert.deepEqual(listed, [{ limit: 1, project_id: 'shop' }, { limit: 1, personal: true }]);
    assert.deepEqual(homeTiles(BASE, 'x', { viewId: 'all', projectId: 'p', trail: [] }, '/code/.agents', true), []);
});

test('the address of the Artifacts of a home keeps the home and the open item', () => {
    for (const [search, projectId] of [['?workProject=shop&workArea=artifacts&workFolder=a_1', 'shop'], ['?workView=personal&workArea=artifacts&workFolder=a_1', undefined]] as const) {
        const { area, trail, invalidPath, ...route } = readWorkRoute(search);
        assert.deepEqual([area, trail, invalidPath, route.projectId], ['artifacts', ['a_1'], false, projectId]);
    }
    assert.equal(routeIn('/x/.agents', { viewId: 'all', projectId: 'p', area: 'artifacts', trail: ['a_1'] }).area, undefined);
});

test('.agents says how many parts its page lists, also before anything is on disk', async () => {
    const says = homeTiles(BASE, 'Shop', { viewId: 'all', projectId: 'shop', trail: [] })[0].inside!;
    assert.deepEqual(await says(), ['1 file', '4 folders']);
    for (const file of ['AGENTS.md', 'rules/a.md', 'project.json', 'notes.md', 'plans/x.md']) engine.files.set(`${BASE}/.agents/${file}`, 'x');
    assert.deepEqual(await says(), ['2 files', '5 folders']);
});

test('a project whose own folder is named .agents, or lies inside such a folder, shows only what is on disk: no tiles, no Add source, no sources page', () => {
    const route = { viewId: 'all', projectId: 'p', trail: [] as string[] }, asked = { ...route, area: 'sources' as const, trail: ['websites'] };
    for (const folder of ['C:\\Users\\me\\code\\.agents', '/home/me/.agents/', 'C:/x/.Agents', '/x/.agents/skills', 'C:\\x\\.agents\\skills\\a']) {
        assert.equal(inAgentsFolder(folder), true);
        assert.deepEqual(homeTiles(BASE, 'Any title', route, folder), []);
        assert.deepEqual(addSourceMenu(route, undefined, folder), []);
        assert.deepEqual(routeIn(folder, asked), route);
        assert.equal(routeIn(folder, { ...route, area: 'chats' }).area, 'chats');
    }
    // The names in its path decide, not the title, and only a whole name
    for (const folder of ['C:\\code\\shop', '/home/me/my.agents', '/home/me/.agents-old', '/home/me/my.agents/shop', undefined]) {
        assert.equal(inAgentsFolder(folder), false);
        assert.deepEqual(homeTiles(BASE, '.agents', route, folder).map(tile => tile.name), ['.agents', 'sources']);
        assert.equal(addSourceMenu(route, undefined, folder)[0].label, 'Add source');
        assert.equal(routeIn(folder, asked), asked);
    }
});

test('inside the .agents folder a linked project has on disk, the + offers no source', () => {
    const route = { viewId: 'all', projectId: 'p', trail: ['.agents', 'skills'] };
    assert.deepEqual(addSourceMenu(route, undefined, '/code/shop'), []);
    assert.equal(addSourceMenu({ ...route, trail: ['docs'] }, undefined, '/code/shop').length, 1);
});

const site = (id: string): Source => ({ format: FORMAT, id, name: id, note: '', created: '', kind: 'website', website: { start: 'https://acme.com/', include: [], exclude: [], depth: 1, max_pages: 5,
    pages: [{ url: 'https://acme.com/a', title: 'A', file: 'a.md' }, { url: 'https://acme.com/b', title: 'B', file: '' }] } });
const api: Source = { format: FORMAT, id: 'acme', name: 'Acme', note: '', created: '', kind: 'api', api: { base: 'https://api.acme.com', sign_in: 'none', methods: ['GET'], endpoints: [] } };

test('sources says how many websites and APIs it holds, now, before the first one and after each change', async () => {
    const says = sourcesTile(BASE, () => undefined).inside!;
    assert.deepEqual(await says(), ['0 websites', '0 APIs']);
    await writeSource(BASE, site('docs'));
    assert.deepEqual(await says(), ['1 website', '0 APIs']);
    await writeSource(BASE, site('help')); await writeSource(BASE, api);
    engine.files.set(`${BASE}/sources/websites/bad/source.json`, '{');
    assert.deepEqual([await says(), await countSources(BASE, 'website'), await countSources(BASE, 'api')], [['3 websites', '1 API'], ['3 websites'], ['1 API']]);
    await removeSource(BASE, { kind: 'api', id: 'acme' });
    assert.deepEqual(await says(), ['3 websites', '0 APIs']);
    assert.deepEqual([countInside(site('docs')), countInside(api)], [['1 page'], ['0 endpoints']]);
});

test('a + with one action has no menu; with a choice inside, or more actions, it has', () => {
    const add = { value: 'a', label: 'Add website', onSelect: () => undefined };
    assert.equal(soleAction([add]), add);
    assert.equal(soleAction([{ ...add, items: [add, add] }]), undefined);
    assert.equal(soleAction([add, add]), undefined);
    assert.equal(soleAction([]), undefined);
});

test('our sources tile says what it is only when the project has a folder of that name too', () => {
    const [agents, sources] = homeTiles(BASE, 'Shop', { viewId: 'all', projectId: 'shop', trail: [] }, '/code/shop');
    const entry = (name: string, path: string) => ({ name, path, isFolder: true, length: 0, modified: '' });
    const ours = entry('sources', sources.path!), theirs = entry('Sources', '/code/shop/Sources'), docs = entry('docs', '/code/shop/docs');
    assert.equal(hintOf(sources, ours, [ours, docs, theirs]), 'Websites, APIs');
    assert.equal(hintOf(sources, ours, [ours, docs]), undefined);
    assert.equal(hintOf(undefined, theirs, [ours, theirs]), undefined);
    assert.equal(hintOf(agents, entry('.agents', '/a'), [ours, theirs]), undefined);
});

test('beside a chat only the folder the Engine writes looks as artifacts, and it is not renamed or deleted there', () => {
    let opened = 0;
    const look = artifactsLook(BASE, 'shop', () => { opened++; }), folder = (path: string, isFolder = true) => ({ path, name: 'artifacts', isFolder }) as any;
    assert.equal(look(folder(`${BASE}/notes/artifacts`)), undefined);
    assert.equal(look(folder(`${BASE}/artifacts`, false)), undefined);
    const own = look(folder(`${BASE.replaceAll('/', '\\')}\\artifacts`))!;
    assert.deepEqual(own.menu!.map((entry: any) => entry.label), ['Open Artifacts']);
    (own.menu![0] as any).onSelect();
    assert.equal(opened, 1);
});
