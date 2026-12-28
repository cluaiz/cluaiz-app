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
    await build({ stdin: { contents: ['storePlace', 'storeSearch', 'storeSections', 'sources', 'sources/samples', 'storeActions', 'StoreFilters', 'useStoreData'].map(part).join('\n'), resolveDir: root, loader: 'ts' }, outfile,
        bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', logLevel: 'error', plugins: [withoutAppPages], loader: { '.webp': 'empty', '.png': 'empty', '.svg': 'empty', '.css': 'empty' },
        define: { 'import.meta.env.DEV': String(dev), 'import.meta.env': '{}' },
        banner: { js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);" } });
    return import(pathToFileURL(outfile));
}
const released = await store(false), developing = await store(true);
const { picksOf, keptPicks, recommended, filterItems, facetValues, forPurpose, homeSections, isDetail, matchScore, newerVersion, PURPOSES, railPlace, readStore, readStorePlace, searchStore,
    sortItems, isInstalled, toggleValue, relatedItems, usefulFilters, actionOf, isKnown, storeUrl, storeUrlFromOld, STORE_SOURCES, CATEGORIES, HOME_SECTIONS, KIND_ORDER } = released;

const item = (kind, id, more = {}) => ({ key: `${kind}:${id}`, kind, id, name: id, maker: '', summary: '', tags: [], icon: {}, state: 'available', place: {}, ...more });
const names = items => items.map(entry => entry.name);
const model = (id, family, more = {}) => ({ id, family, familyId: family, name: id, provider: 'Maker', repo: `lab/${id}`, description: '', tasks: ['chat'], support: 'supported', note: '',
    variants: [{ id: 'q4', format: 'gguf', quant: 'Q4', files: [], bytes: 2 * 1024 ** 3 }], logo: '', familyDescription: '', architecture: '', parameters: '2B', context: '', created: '2026-10-01', downloads: 5, discovery: 'ready', ...more });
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
        ['?section=models&list=installed', '/app-store?store=Models&view=installed'],
        ['?section=models&place=cloud', '/app-store?store=Models&place=cloud'],
        ['?section=models&place=cloud&provider=openai&model=gpt', '/app-store?store=Models&place=cloud&model=gpt&provider=openai'],
        ['?section=mcp&package=documents', '/app-store?store=Connectors&package=documents'],
        ['?section=skills&list=installed', '/app-store?store=Skills&view=installed'],
        ['?section=extensions', '/app-store'],
    ]) assert.equal(storeUrlFromOld(old), now, old);
});

test('an address and a place say the same, and the rail button leaves an open item', () => {
    const place = { store: 'Skills', q: 'deep research', package: 'deep-research' };
    assert.deepEqual(readStorePlace(storeUrl(place).split('?')[1]), place);
    assert.equal(readStorePlace('?store=Nothing').store, 'Discover');
    assert.deepEqual(readStorePlace('?store=Cloud&provider=openai'), { store: 'Models', place: 'cloud', provider: 'openai' }, 'the Cloud tab of before');
    assert.equal(isDetail(place), true);
    assert.equal(isDetail({ store: 'Skills', q: 'x', purpose: 'code', show: 'installed' }), false);
    assert.deepEqual(railPlace('/app-store', '?store=Models&family=Qwen'), { store: 'Models', place: undefined, view: undefined });
    assert.equal(storeUrl(railPlace('/app-store', '?store=Models&place=cloud&provider=openai')), '/app-store?store=Models&place=cloud');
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
    assert.deepEqual(names(items.filter(isInstalled)), ['old']);
    const tagged = [item('skill', 'a', { facets: { topic: ['web', 'code'] } }), item('skill', 'b', { facets: { topic: ['code'] } })];
    assert.deepEqual(facetValues(tagged, 'topic'), [{ value: 'code', count: 2 }, { value: 'web', count: 1 }]);
    assert.deepEqual(names(filterItems(tagged, { topic: ['web'], maker: [] })), ['a']);
    assert.deepEqual(names(filterItems(tagged, toggleValue({ topic: ['web'] }, 'topic', 'code'))), ['a', 'b'], 'two values of one filter widen the list');
    assert.deepEqual(toggleValue({ topic: ['web'] }, 'topic', 'web'), { topic: [] });
});

test('an update is a higher version only', () => {
    assert.deepEqual([['1.10.0', '1.9.0'], ['v2', '1.9'], ['1.0', '1.0.0'], ['1.0.0', '1.2.0'], ['latest', '1.0.0'], ['1.1.0', undefined]].map(pair => newerVersion(...pair)), [true, true, false, false, false, false]);
});

test('rows of the front page, the featured area and purposes come from the items alone', () => {
    assert.deepEqual(homeSections([], new Set()), []);
    assert.deepEqual(homeSections([], new Set(['models'])).map(row => [row.section.id, row.loading]), [['models', true]]);
    const items = [item('skill', 'one', { tags: ['web'] }), item('skill', 'two', { state: 'update' })];
    assert.deepEqual(homeSections(items, new Set()).map(row => row.section.id), ['skills']);
    const extra = { id: 'new', title: 'New row', limit: 1, look: 'cards', go: {}, pick: all => all.filter(entry => entry.kind === 'skill') };
    assert.deepEqual(names(homeSections(items, new Set(), [...HOME_SECTIONS, extra]).at(-1).items), ['one']);
    assert.deepEqual(names(forPurpose(items, PURPOSES.find(purpose => purpose.id === 'web'))), ['one']);
    for (const kind of KIND_ORDER) assert.ok(CATEGORIES.some(category => category.shelves.some(shelf => shelf.lists.some(entry => entry.kind === kind))), `${kind} has no category`);
});

test('the grid of the front page: what fits, what goes with the installed tools, and what a person has only when nothing is new', () => {
    const fits = (id, score, more) => item('family', id, { abilities: ['Chat'], fit: { score, label: 'Fits this computer' }, ...more });
    const items = [item('app', 'cluaiz.website-widget', { state: 'installed' }), item('app', 'sample', { state: 'sample' }), fits('small', 5), fits('best', 9), fits('mine', 99, { entries: [{}], state: 'installed' }), fits('huge', 50, { fit: { score: 50, label: 'Larger than the memory' } }),
        item('skill', 'deep-research', { tags: ['web'] }), item('skill', 'review', { tags: ['git'] }), item('plugin', 'git-log', { tags: ['git'], state: 'installed' }), item('connector', 'popular', { popularity: 900 }), item('connector', 'documents'), item('connector', 'no-page', { place: undefined })];
    const shown = kind => picksOf(items, kind).map(pick => pick.item.name);
    assert.deepEqual([shown('app'), shown('family'), shown('skill'), shown('connector')], [['cluaiz.website-widget'], ['best', 'small'], ['review', 'deep-research'], ['documents', 'popular']]);
    assert.deepEqual(picksOf(items, 'skill').map(pick => pick.because), ['git-log', undefined]);
    assert.equal(picksOf(items, 'connector')[0].line, 'Answers from PDF, Word and Excel files');
    assert.deepEqual(shown('plugin'), ['git-log'], 'nothing new of this kind');
    const seen = { preview: { images: [{ url: 'https://example.com/a.png', text: 'A' }] } };
    assert.deepEqual(names(picksOf([...items, item('connector', 'pictured', seen), item('skill', 'pictured', seen)], 'connector').map(pick => pick.item)), ['documents', 'pictured', 'popular'], 'a picture of its own decides after the picks');
    assert.equal(picksOf([...items, item('skill', 'pictured', seen)], 'skill')[0].item.name, 'review', 'what goes with the installed tools comes first');
    assert.equal(picksOf([1, 2, 3, 4, 5, 6].map(id => item('skill', `s${id}`)), 'skill').length, 4);
    assert.deepEqual(HOME_SECTIONS.map(section => section.id), ['models', 'skills', 'plugins', 'connectors', 'cloud', 'apps']);
});

test('a card that was empty fills when its list arrives; one that is filled keeps its order', () => {
    const ids = picks => picks.map(pick => pick.item.key), one = item('skill', 'one'), two = item('skill', 'two');
    assert.deepEqual(keptPicks([], [], 'skill', false), []);
    const first = keptPicks([], [one], 'skill', false);
    assert.deepEqual(ids(first), ['skill:one'], 'the list came after the page had stopped loading');
    const both = keptPicks(first, [two, one], 'skill', false), turned = [...both].reverse();
    assert.equal(both.length, 2);
    assert.deepEqual(ids(keptPicks(turned, [one, two], 'skill', false)), ids(turned));
    const mine = keptPicks(turned, [{ ...one, state: 'installed' }, two], 'skill', false);
    assert.deepEqual([ids(mine), mine.find(pick => pick.item.key === one.key).item.state], [ids(turned), 'installed']);
    assert.deepEqual(ids(keptPicks(both, [one], 'skill', false)), ['skill:one']);
});

test('a new source is in the Store without a change to the page', () => {
    const shelf = readStore(data(), [...STORE_SOURCES, { id: 'own', read: () => ({ items: [item('plugin', 'mine')], loading: true, error: 'Not all of it' }) }]);
    assert.ok(names(shelf.items).includes('mine'));
    assert.ok(shelf.loading.has('own'));
    assert.deepEqual(shelf.problems.map(problem => [problem.id, problem.text]), [['own', 'Not all of it']]);
});

test('real items show what the lists and the Engine say: installed, downloading, an update', () => {
    const tool = (id, published, installed) => ({ id, name: id, tool: { kind: 'plugin', manifest: '' }, details: { version: published, description: '', tags: [], env: [] }, installed: installed && { id, version: installed, enabled: true, category: 'plugin' } });
    const { items } = readStore(data({ catalogue: list([model('a-2b', 'Alpha'), model('a-8b', 'Alpha'), model('b-1b', 'Beta')]), models: { installed: [{ id: 'x', huggingface_repo: 'lab/a-2b' }] },
        download: { target: 'lab/b-1b', percent: 42 }, tools: { catalogue: list([]), packages: [tool('math', '1.1.0', '1.0.0'), tool('ocr', '1.0.0')] } }));
    const by = key => items.find(entry => entry.key === key);
    assert.deepEqual([by('family:Alpha').state, by('family:Alpha').stateLabel, by('family:Alpha').fact], ['installed', '1 installed', '2 models']);
    assert.deepEqual([by('model:a-2b').state, by('model:a-8b').state], ['installed', 'available']);
    assert.equal(by('family:Beta').activity, 'Downloading 42%');
    assert.deepEqual([by('plugin:math').state, by('plugin:ocr').state], ['update', 'available']);
    assert.deepEqual([by('plugin:math').fact, by('plugin:ocr').fact], ['v1.0.0 to v1.1.0', 'v1.0.0'], 'an update says both versions');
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

test('the tabs: cloud is a place inside Models, apps stand last, and every tab has the same parts', () => {
    assert.deepEqual(CATEGORIES.map(category => category.tab), ['Models', 'Plugins', 'Skills', 'Connectors', 'Apps']);
    assert.deepEqual(CATEGORIES[0].shelves.map(shelf => [shelf.label, shelf.installed.label]), [['Local', 'Installed'], ['Cloud', 'Connected']]);
    assert.equal(HOME_SECTIONS.at(-1).id, 'apps');
    for (const shelf of CATEGORIES.flatMap(category => category.shelves)) assert.ok(shelf.filters.length && shelf.sorts.length && shelf.installed.title && shelf.installed.text, shelf.label);
});

test('what is built into Cluaiz is not an app of the Store', () => {
    const apps = readStore(data()).items.filter(entry => entry.kind === 'app');
    assert.deepEqual(apps.map(entry => entry.id), ['cluaiz.website-widget']);
});

test('a filter that would narrow nothing is not offered, and rare topics are left out', () => {
    const shelf = { filters: [{ id: 'maker', label: 'Maker' }, { id: 'topic', label: 'Topic', min: 2 }] };
    const tool = (id, maker, topic) => item('skill', id, { facets: { maker: [maker], topic } });
    assert.deepEqual(usefulFilters(shelf, [tool('a', 'One', ['x']), tool('b', 'One', ['y'])], {}), []);
    const both = usefulFilters(shelf, [tool('a', 'One', ['x', 'y']), tool('b', 'Two', ['x', 'y', 'rare'])], {});
    assert.deepEqual(both.map(filter => [filter.id, filter.values.map(entry => entry.value)]), [['maker', ['One', 'Two']], ['topic', ['x', 'y']]]);
});

test('the recommendation fits, can chat and is not here yet; related items share a tag', () => {
    const family = (id, score, more = {}) => item('family', id, { fit: { score, label: 'Fits this computer' }, abilities: ['Chat'], ...more });
    assert.equal(recommended([family('small', 3), family('best', 9), family('mine', 10, { entries: [{}] }), family('vectors', 11, { abilities: ['Embedding'] })]).id, 'best');
    assert.equal(recommended([]), undefined);
    const to = item('skill', 'pdf-report', { tags: ['PDF', 'web'] });
    assert.deepEqual(names(relatedItems([to, item('plugin', 'one', { tags: ['web'] }), item('connector', 'two', { tags: ['pdf', 'web'] }), item('plugin', 'none', { tags: ['clock'] }), item('app', 'fake', { tags: ['web'], state: 'sample' })], [to])), ['two', 'one']);
});

test('the main button of each kind follows its state and uses the page\'s own work', () => {
    const calls = [], tasks = { installed: [], inventoryReady: true, canStart: true, install: (model, variant) => calls.push([model.id, variant.id]), start: target => calls.push(['start', target]), pause: () => calls.push('pause'), cancel() {} };
    const label = (entry, more = {}) => actionOf(entry, data({ models: tasks, ...more }), place => calls.push(place))?.label;
    assert.equal(label(item('app', 'demo', { state: 'sample', launch() {} })), undefined);
    assert.equal(label(item('app', 'widget', { state: 'installed', launch() {} })), 'Open');
    assert.deepEqual([label(item('provider', 'p')), label(item('provider', 'p', { state: 'installed' }))], ['Connect', 'Manage']);
    const catalogue = list([model('vectors', 'Mix', { tasks: ['feature-extraction'], downloads: 900 }), model('talker', 'Mix', { tasks: ['text-generation'] })]), mix = item('family', 'Mix', { abilities: ['Chat', 'Embedding'] });
    const download = actionOf(mix, data({ models: tasks, catalogue }), () => {});
    assert.deepEqual([download.label, download.detail], ['Download', 'talker · 2.0 GiB'], 'a family downloads a model to chat with');
    download.run(); assert.deepEqual(calls.at(-1), ['talker', 'q4']);
    const running = actionOf(mix, data({ models: tasks, catalogue, download: { target: 'lab/talker', percent: 42 } }), () => {});
    assert.equal(running.busy.percent, 42); running.busy.pause(); assert.equal(calls.at(-1), 'pause');
    assert.equal(label(mix, { catalogue, paused: { 'lab/talker': 30 } }), 'Resume 30%');
    assert.equal(label(item('model', 'talker', { state: 'installed', abilities: ['Chat'], entries: [{ id: 'x', huggingface_repo: 'lab/talker' }] }), { catalogue }), 'Chat');
    assert.equal(label(item('model', 'vectors', { state: 'installed', abilities: ['Embedding'], entries: [{ id: 'y', huggingface_repo: 'lab/vectors' }] }), { catalogue }), 'Manage', 'an embedding model has no chat');
    const math = { id: 'math', name: 'math', tool: { kind: 'plugin', manifest: '' }, details: {} }, tools = { packages: [math], installing: () => undefined, canInstall: () => true, install: () => calls.push('install') };
    assert.deepEqual(['available', 'update', 'installed'].map(state => label(item('plugin', 'math', { state }), { tools })), ['Install', 'Update', 'Manage']);
    assert.equal(actionOf(item('plugin', 'math'), data({ tools: { ...tools, installing: () => ({ step: 1, label: 'Fetching' }) } }), () => {}).busy.label, 'Fetching');
});

test('a family without a model to chat with never downloads the model that is installed', () => {
    const calls = [], vector = (id, downloads) => model(id, 'Vectors', { tasks: ['feature-extraction'], downloads, variants: [{ id: 'q4', format: 'gguf', quant: 'Q4', file: `${id}.gguf`, files: [], bytes: 1024 ** 3 }] });
    const tasks = { installed: [{ id: 'mine', huggingface_repo: 'lab/first', format: 'gguf', files: [{ is_primary: true, name: 'first.gguf' }] }], inventoryReady: true, canStart: true, install: chosen => calls.push(chosen.id) };
    const button = models => { const all = data({ models: tasks, catalogue: list(models) }); return actionOf(readStore(all).items.find(entry => entry.key === 'family:Vectors'), all, place => calls.push(place.family)); };
    const alone = button([vector('first', 9)]);
    assert.equal(alone.label, 'Manage'); alone.run(); assert.equal(calls.at(-1), 'Vectors', 'it opens the family');
    const other = button([vector('first', 9), vector('second', 1)]);
    assert.deepEqual([other.label, other.detail], ['Download', 'second · 1.0 GiB']); other.run(); assert.equal(calls.at(-1), 'second');
});

test('a package whose details did not load claims nothing about the internet', () => {
    const tool = (id, details) => ({ id, name: id, tool: { kind: 'plugin', manifest: '' }, details }), known = { tags: [], env: [], triggers: [] };
    const { items } = readStore(data({ tools: { catalogue: list([]), packages: [tool('unread'), tool('offline', { ...known, network: null }), tool('online', { ...known, network: { info: '', hosts: [] } })] } }));
    const by = id => items.find(entry => entry.key === `plugin:${id}`);
    assert.deepEqual(['unread', 'offline', 'online'].map(id => by(id).facets.runs), [[], ['No internet asked for'], ['Uses the internet']]);
    assert.equal(by('unread').uses, undefined);
});

test('a number of installed items is shown only when they are counted', () => {
    const known = { model: true, tool: false, provider: true, app: true };
    assert.deepEqual([isKnown({ known }), isKnown({ known }, 'model'), isKnown({ known }, 'skill'), isKnown({ known }, 'provider')], [false, true, false, true]);
    assert.equal(isKnown({ known: { ...known, tool: true } }), true);
});
