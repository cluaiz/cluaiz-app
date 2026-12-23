import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { soleAction } from '../src/features/notebook/disk/DiskFolder';
import { AgentsFolder } from '../src/features/notebook/agents/AgentsFolder';
import { homeTiles } from '../src/features/notebook/homeTiles';
import { countInside, countSources, removeSource, writeSource } from '../src/features/sources/disk';
import { sourcesTile } from '../src/features/sources/look';
import { FORMAT, type Source } from '../src/features/sources/record';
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
