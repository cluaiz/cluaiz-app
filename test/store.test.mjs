import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

// The real modules of the Store, bundled twice: as a development build and as a released one
const root = path.resolve(import.meta.dirname, '..'), out = path.join(root, 'node_modules/.cache/cluaiz-tests/store');
await fs.mkdir(out, { recursive: true });
const kept = new Map();
globalThis.localStorage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, String(value)), removeItem: key => void kept.delete(key) };
/** The pages the bundled apps open are not part of this test */
const withoutAppPages = { name: 'without-app-pages', setup(bundle) {
    bundle.onResolve({ filter: /features[/](notebook[/]NotebookHub|library|website-widget[/]WebsiteWidgetWorkspace)$/ }, () => ({ path: 'app-page', namespace: 'app-page' }));
    bundle.onLoad({ filter: /.*/, namespace: 'app-page' }, () => ({ contents: 'export default null' }));
} };
async function store(dev) {
    const outfile = path.join(out, dev ? 'dev.mjs' : 'release.mjs');
    const part = name => `export * from ${JSON.stringify('./src/features/store/' + name)};`;
    await build({ stdin: { contents: ['storePlace', 'storeSearch', 'storeSections', 'sources', 'sources/samples'].map(part).join('\n'), resolveDir: root, loader: 'ts' }, outfile,
        bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', logLevel: 'error', plugins: [withoutAppPages], loader: { '.webp': 'empty', '.png': 'empty', '.svg': 'empty', '.css': 'empty' },
        define: { 'import.meta.env.DEV': String(dev), 'import.meta.env': '{}' },
        banner: { js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);" } });
    return import(pathToFileURL(outfile));
}
const released = await store(false), developing = await store(true);
const { featuredItems, filterItems, facetValues, forPurpose, homeSections, isDetail, matchScore, newerVersion, PURPOSES, railPlace, readStore, readStorePlace, searchStore,
    sortItems, storeUrl, storeUrlFromOld, STORE_SOURCES, CATEGORIES, HOME_SECTIONS, KIND_ORDER } = released;

const item = (kind, id, more = {}) => ({ key: `${kind}:${id}`, kind, id, name: id, maker: '', summary: '', tags: [], icon: {}, state: 'available', place: {}, ...more });
const names = items => items.map(entry => entry.name);
const model = (id, family, more = {}) => ({ id, family, familyId: family, name: id, provider: 'Maker', repo: `lab/${id}`, description: '', tasks: ['chat'], support: 'supported', note: '',
    variants: [{ id: 'q4', format: 'gguf', bytes: 2 * 1024 ** 3 }], logo: '', familyDescription: '', architecture: '', parameters: '2B', context: '', created: '2026-10-01', downloads: 5, discovery: 'ready', ...more });
const list = data => ({ reply: data && { data }, busy: false, error: '', refresh() {} });
/** What the page gives the sources, with nothing in it unless a test says so */
const data = (more = {}) => ({ catalogue: list([]), cloud: list([]), models: { installed: [] }, tools: { packages: [], catalogue: list([]) }, imported: { records: [], error: '', read() {} },
    providers: [], providersError: '', hardware: null, download: null, paused: {}, install: null, ...more });

test('every kind of old Models & Tools address lands on its place in the Store', () => {
    for (const [old, now] of [
        ['', '/app-store?store=Models'],
        ['?section=models&family=Qwen', '/app-store?store=Models&family=Qwen'],
        ['?section=models&family=Qwen&model=qwen-27b&pick=q4', '/app-store?store=Models&family=Qwen&model=qwen-27b&pick=q4'],
        ['?section=models&family=Qwen&type=vision&format=gguf', '/app-store?store=Models&family=Qwen&type=vision&format=gguf'],
        ['?section=models&list=installed', '/app-store?store=Installed'],
        ['?section=models&place=cloud', '/app-store?store=Cloud'],
        ['?section=models&place=cloud&provider=openai&model=gpt', '/app-store?store=Cloud&model=gpt&provider=openai'],
        ['?section=mcp&package=documents', '/app-store?store=Connectors&package=documents'],
        ['?section=skills&list=installed', '/app-store?store=Installed'],
        ['?section=extensions', '/app-store'],
    ]) assert.equal(storeUrlFromOld(old), now, old);
});

test('an address and a place say the same, and the rail button leaves an open item', () => {
    const place = { store: 'Skills', q: 'deep research', package: 'deep-research' };
    assert.deepEqual(readStorePlace(storeUrl(place).split('?')[1]), place);
    assert.equal(readStorePlace('?store=Nothing').store, 'Discover');
    assert.equal(isDetail(place), true);
    assert.equal(isDetail({ store: 'Skills', q: 'x', purpose: 'code', show: 'installed' }), false);
    assert.deepEqual(railPlace('/app-store', '?store=Models&family=Qwen'), { store: 'Models' });
    assert.deepEqual(railPlace('/app-store', '?store=Models'), {});
    assert.deepEqual(railPlace('/library', '?family=Qwen'), {});
});

test('search asks for every word, puts a name first, and groups by kind without empty groups', () => {
    const items = [item('plugin', 'fetcher', { summary: 'Reads a git page' }), item('skill', 'git-review', { tags: ['code'] }), item('skill', 'Git'), item('model', 'chatty')];
    const groups = searchStore(items, ' GIT ', KIND_ORDER);
    assert.deepEqual(groups.map(group => [group.kind, names(group.items)]), [['skill', ['Git', 'git-review']], ['plugin', ['fetcher']]]);
    assert.deepEqual(names(searchStore(items, 'git code', KIND_ORDER)[0].items), ['git-review']);
    assert.deepEqual(searchStore(items, 'git missing', KIND_ORDER), []);
    assert.equal(matchScore(items[0], '   '), 0);
});

test('order and filters: running, then updates, then what fits, samples last', () => {
    const items = [item('app', 'sample', { state: 'sample', fit: { score: 99 } }), item('app', 'plain'), item('app', 'fits', { fit: { score: 9 } }), item('app', 'old', { state: 'update' }), item('app', 'runs', { activity: 'Downloading' })];
    assert.deepEqual(names(sortItems(items, 'suggested')), ['runs', 'old', 'fits', 'plain', 'sample']);
    assert.deepEqual(names(filterItems(items, { state: 'installed' })), ['old']);
    assert.ok(!names(filterItems(items, { state: 'installed' })).includes('sample'));
    const tagged = [item('skill', 'a', { facets: { topic: ['web', 'code'] } }), item('skill', 'b', { facets: { topic: ['code'] } })];
    assert.deepEqual(facetValues(tagged, 'topic'), ['code', 'web']);
    assert.deepEqual(names(filterItems(tagged, { topic: 'web', state: '' })), ['a']);
});

test('an update is a higher version only', () => {
    assert.deepEqual([['1.10.0', '1.9.0'], ['v2', '1.9'], ['1.0', '1.0.0'], ['1.0.0', '1.2.0'], ['latest', '1.0.0'], ['1.1.0', undefined]].map(pair => newerVersion(...pair)), [true, true, false, false, false, false]);
});

test('rows of the front page, the featured area and purposes come from the items alone', () => {
    assert.deepEqual(homeSections([], new Set()), []);
    assert.deepEqual(homeSections([], new Set(['models'])).map(row => [row.section.id, row.loading]), [['models', true]]);
    const items = [item('skill', 'one', { tags: ['web'] }), item('skill', 'two', { state: 'update' })];
    assert.deepEqual(homeSections(items, new Set()).map(row => row.section.id), ['updates', 'skills']);
    const extra = { id: 'new', title: 'New row', limit: 1, pick: all => all.filter(entry => entry.kind === 'skill') };
    assert.deepEqual(names(homeSections(items, new Set(), [...HOME_SECTIONS, extra]).at(-1).items), ['one']);
    assert.deepEqual(featuredItems(items).map(entry => entry.item.name), ['one']);
    assert.deepEqual(names(forPurpose(items, PURPOSES.find(purpose => purpose.id === 'web'))), ['one']);
    for (const kind of KIND_ORDER) assert.ok(CATEGORIES.some(category => category.lists.some(entry => entry.kind === kind)), `${kind} has no category`);
});

test('a new source is in the Store without a change to the page', () => {
    const shelf = readStore(data(), [...STORE_SOURCES, { id: 'own', read: () => ({ items: [item('plugin', 'mine')], loading: true, error: 'Not all of it' }) }]);
    assert.ok(names(shelf.items).includes('mine'));
    assert.ok(shelf.loading.has('own'));
    assert.deepEqual(shelf.problems.map(problem => [problem.id, problem.text]), [['own', 'Not all of it']]);
});

test('real items show what the lists and the Engine say: installed, downloading, an update', () => {
    const tool = (id, published, installed) => ({ id, name: id, tool: { kind: 'plugin', manifest: '' }, details: { version: published, description: '', tags: [] }, installed: installed && { id, version: installed, enabled: true, category: 'plugin' } });
    const { items } = readStore(data({ catalogue: list([model('a-2b', 'Alpha'), model('a-8b', 'Alpha'), model('b-1b', 'Beta')]), models: { installed: [{ id: 'x', huggingface_repo: 'lab/a-2b' }] },
        download: { target: 'lab/b-1b', percent: 42 }, tools: { catalogue: list([]), packages: [tool('math', '1.1.0', '1.0.0'), tool('ocr', '1.0.0')] } }));
    const by = key => items.find(entry => entry.key === key);
    assert.deepEqual([by('family:Alpha').state, by('family:Alpha').stateLabel, by('family:Alpha').fact], ['installed', '1 installed', '2 models']);
    assert.deepEqual([by('model:a-2b').state, by('model:a-8b').state], ['installed', 'available']);
    assert.equal(by('family:Beta').activity, 'Downloading 42%');
    assert.deepEqual([by('plugin:math').state, by('plugin:ocr').state], ['update', 'available']);
    assert.equal(new Set(items.map(entry => entry.key)).size, items.length, 'keys are unique');
});

test('samples are in development builds only, marked, without numbers, and cannot be opened or installed', async () => {
    assert.deepEqual(released.SAMPLE_ITEMS, []);
    assert.ok(!readStore(data()).items.some(entry => entry.state === 'sample'));
    assert.ok(developing.SAMPLE_ITEMS.length > 0);
    for (const entry of developing.SAMPLE_ITEMS) {
        assert.equal(entry.state, 'sample');
        assert.match(entry.name, /^Sample: /);
        assert.deepEqual([entry.maker, entry.fact, entry.popularity, entry.launch, entry.place.package], ['', undefined, undefined, undefined, undefined]);
    }
});
