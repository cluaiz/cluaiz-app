import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

// The real download and install hooks and the real page of the Store, on the hook runtime of test/helpers/hookReact.
// Only the Engine (`callCep`) and the public list of tools are made up; both are given by the tests.
const root = path.resolve(import.meta.dirname, '..'), outfile = path.join(root, 'node_modules/.cache/cluaiz-tests/store_tasks.mjs');
const madeUp = {
    'src/api/client/cep.ts': 'export const callCep = (...call) => globalThis.engine.call(...call);',
    'src/api/catalogue/tools.ts': 'export const toolCatalogue = { packages: async () => ({ data: globalThis.engine.published, saved: 1 }) };',
};
const stub = { name: 'engine', setup(bundle) {
    // The pages the bundled apps open are not part of this test
    bundle.onResolve({ filter: /features[/](notebook[/]NotebookHub|library|website-widget[/]WebsiteWidgetWorkspace)$/ }, () => ({ path: 'app-page', namespace: 'app-page' }));
    bundle.onLoad({ filter: /.*/, namespace: 'app-page' }, () => ({ contents: 'export default null' }));
    bundle.onLoad({ filter: /src[\\/]api[\\/](client[\\/]cep|catalogue[\\/]tools)\.ts$/ }, ({ path: file, suffix }) => suffix ? undefined
        : { contents: `export * from ${JSON.stringify(file + '?real')};\n${madeUp[path.relative(root, file).replaceAll('\\', '/')]}`, loader: 'ts', resolveDir: path.dirname(file) });
    bundle.onResolve({ filter: /\?real$/ }, ({ path: file }) => ({ path: file.slice(0, -'?real'.length), suffix: '?real' }));
} };
const hooks = path.join(root, 'test/helpers/hookReact'), from = name => `export * from ${JSON.stringify('./src/' + name)};`;
await build({ stdin: { contents: [...['features/extensions/useToolTasks', 'features/extensions/useModelTasks', 'features/extensions/modelDownloadStore', 'features/extensions/ModelPages', 'features/store/StorePage'].map(from), "export * as runtime from 'react';"].join('\n'), resolveDir: root, loader: 'ts' },
    outfile, bundle: true, platform: 'node', format: 'esm', jsx: 'automatic', logLevel: 'error', plugins: [stub], external: ['yaml'], define: { 'import.meta.env': '{}', 'import.meta.glob': 'Object' },
    alias: { '@cluaiz/ui/code': hooks, '@cluaiz/ui': path.join(root, 'packages/ui/src'), react: hooks, 'react-dom': hooks }, loader: { '.webp': 'empty', '.png': 'empty', '.svg': 'text', '.css': 'empty' },
    banner: { js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);" } });

const kept = new Map(), silent = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} };
globalThis.localStorage = { getItem: key => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, String(value)), removeItem: key => void kept.delete(key) };
globalThis.window = Object.assign(globalThis, silent, { location: { search: '', hash: '', pathname: '/app-store', hostname: 'localhost', protocol: 'http:', href: 'http://localhost/app-store' }, history: { state: null, replaceState() {}, pushState() {} } });
globalThis.document = { ...silent, documentElement: { style: {}, classList: { add() {}, remove() {} } }, querySelector: () => null };
globalThis.fetch = async () => { throw new Error('no network in this test'); };
const { useToolTasks, useModelTasks, useModelDownloadStore, ModelNotes, StorePage, runtime } = await import(pathToFileURL(outfile));
const element = (type, props) => ({ type, props });
Object.assign(runtime.default, { jsx: element, jsxs: element, createElement: element });

const until = async (what, says) => { for (let at = 0; at < 300; at++) { if (what()) return; await new Promise(done => setTimeout(done, 10)); } assert.fail(`never happened: ${says}`); };
const nap = (ms = 30) => new Promise(done => setTimeout(done, ms));
const views = [], mount = draw => { const view = runtime.default.mount(draw); views.push(view); return view; };
const find = (node, has) => Array.isArray(node) ? node.flatMap(child => find(child, has)) : !node?.props ? [] : [...(has(node) ? [node] : []), ...find(node.props.children, has)];
const words = node => Array.isArray(node) ? node.map(words).join('') : typeof node === 'string' ? node : node?.props ? words(node.props.children) : '';
const alerts = view => find(view.out, node => node.props.role === 'alert').map(node => words(node)), button = (view, label) => find(view.out, node => node.props.onClick && words(node) === label)[0]?.props;

const tool = id => ({ tool: { id, kind: 'plugin', manifest: '' }, details: { name: id, version: '1.0.0', tags: [], env: [], triggers: [] } }), LAB = 'lab/a:Q4';
/** An Engine with one task at a time. `cancel`: what it says to a cancel; `begin`: when it answers a start */
function engineOf() {
    const engine = { published: [tool('math')], tools: [], online: true, asked: [], task: null, begin: async () => {}, cancel: async () => {} };
    engine.call = async (method, params = {}) => {
        engine.asked.push(method);
        if (!engine.online) throw new Error('Engine offline (http://127.0.0.1:1)');
        if (method === 'models.list') return [];
        if (method === 'tools.list') return engine.tools;
        if (method === 'providers.list') return { providers: [] };
        if (method === 'models.download' || method === 'tools.install') { await engine.begin(); engine.task = { task_id: 't', method, status: 'working', progress: { done: 42, total: 100 } }; return { task: engine.task }; }
        if (method === 'tasks.get') return { ...engine.task };
        if (method === 'tasks.cancel') { await engine.cancel(); return engine.task = { ...engine.task, status: 'cancelled' }; }
        if (method === 'tasks.result') { if (engine.failure) throw new Error(engine.failure); return engine.result; }
        return {};
    };
    return engine;
}
const count = method => engine.asked.filter(name => name === method).length;
beforeEach(() => { kept.clear(); globalThis.engine = engineOf(); useModelDownloadStore.setState({ download: null, paused: {}, pausedScope: '' }); });
afterEach(() => { for (const view of views.splice(0)) view.unmount(); });

const toolTasks = async () => { const view = mount(useToolTasks); await until(() => view.out.inventoryReady && view.out.packages.length, 'the tools are read'); return view; };
const modelTasks = async () => { const view = mount(useModelTasks); await until(() => view.out.inventoryReady, 'the models are read'); return view; };
const paused = () => useModelDownloadStore.getState().paused;

test('a failed install says why until it is dismissed, and what the Engine did install is shown', async () => {
    const view = await toolTasks();
    engine.failure = "plugin 'math' is installed, but these tools it needs could not be installed: ocr";
    void view.out.install(view.out.packages[0]);
    await until(() => engine.task, 'the install runs');
    engine.tools = [{ id: 'math', name: 'math', category: 'plugin', version: '1.0.0', enabled: true, description: '', functions: [] }];
    engine.task = { ...engine.task, status: 'failed' };
    await until(() => view.out.installed.length === 1, 'the package is shown as installed');
    assert.equal(view.out.installError, `Install problem with math: ${engine.failure}`);
    assert.equal(view.out.canInstall(view.out.packages[0]), true, 'it can be tried again');
    view.out.dismissError(); await nap();
    assert.equal(view.out.installError, '');
});

test('a refused cancel of an install says why, and the install is still followed', async () => {
    const view = await toolTasks(), item = view.out.packages[0];
    void view.out.install(item);
    await until(() => view.out.installing(item), 'the install is shown');
    engine.cancel = async () => { throw new Error('not allowed'); };
    view.out.installing(item).cancel();
    await until(() => view.out.installError, 'the reason is shown');
    assert.equal(view.out.installError, 'The install could not be cancelled: not allowed');
    assert.ok(view.out.installing(item), 'it still runs');
    engine.result = { id: 'math', category: 'plugin', enabled: true };
    engine.task = { ...engine.task, status: 'completed' };
    await until(() => !view.out.installing(item), 'the install ends');
    await until(() => view.out.installError === '', 'the old reason is gone');
});

test('a refused pause leaves the download running and says why; a finished download takes that away', async () => {
    const view = await modelTasks();
    void view.out.start(LAB);
    await until(() => view.out.percent === 42, 'the download runs');
    engine.cancel = async () => { throw new Error('Engine did not answer (http://127.0.0.1:1/v1/cep)'); };
    await view.out.pause(); await nap();
    assert.deepEqual([view.out.downloading, paused(), view.out.installError], [LAB, {}, 'The download could not be paused: Engine did not answer']);
    engine.result = { model: LAB, status: 'success', downloaded: true, path: 'a.gguf' };
    engine.task = { ...engine.task, status: 'completed' };
    await until(() => !view.out.downloading, 'the download ends'); await nap();
    assert.equal(view.out.installError, '');
});

test('a refused cancel deletes nothing', async () => {
    const view = await modelTasks();
    void view.out.start(LAB);
    await until(() => view.out.percent === 42, 'the download runs');
    engine.cancel = async () => { throw new Error('not allowed'); };
    const before = engine.asked.length;
    await view.out.cancel(); await nap();
    assert.deepEqual([...new Set(engine.asked.slice(before))].filter(name => !name.startsWith('tasks.')), []);
    assert.deepEqual([view.out.downloading, view.out.installError], [LAB, 'The download could not be cancelled: not allowed']);
});

test('a pause that the Engine did keeps the percent', async () => {
    const view = await modelTasks();
    void view.out.start(LAB);
    await until(() => view.out.percent === 42, 'the download runs');
    await view.out.pause(); await nap();
    assert.deepEqual([view.out.downloading, paused(), view.out.installError], ['', { [LAB]: 42 }, '']);
});

test('a pause pressed before the Engine named the task is done when it does', async () => {
    const view = await modelTasks();
    let begin;
    engine.begin = () => new Promise(done => { begin = done; });
    void view.out.start(LAB);
    await until(() => view.out.downloading && begin, 'the start is on its way');
    const pausing = view.out.pause();
    await nap();
    assert.deepEqual([view.out.downloading, paused()], [LAB, {}], 'not paused before the Engine did it');
    begin(); await pausing; await nap();
    assert.deepEqual([engine.task.status, view.out.downloading, paused()], ['cancelled', '', { [LAB]: null }]);
});

test('a pause pressed before a start that fails leaves only the failure', async () => {
    const view = await modelTasks();
    let refuse;
    engine.begin = () => new Promise((_, fail) => { refuse = fail; });
    void view.out.start(LAB);
    await until(() => view.out.downloading && refuse, 'the start is on its way');
    const pausing = view.out.pause();
    await nap(); refuse(new Error('disk is full')); await pausing;
    await until(() => view.out.installError, 'the failure is shown');
    assert.deepEqual([view.out.installError, view.out.downloading, paused()], ['Download failed: disk is full', '', {}]);
});

test('the page says a failed download and a failed install once, whatever it shows, and nothing below repeats it', async () => {
    engine.begin = async () => { throw new Error('disk is full'); };
    for (const search of ['', '?q=math', '?store=Models', '?store=Skills&view=installed', '?store=Installed', '?store=Models&family=Alpha', '?store=Plugins&package=math']) {
        location.search = search;
        const view = mount(StorePage), data = () => view.out.props.value.data;
        await until(() => data().tools.inventoryReady && data().models.inventoryReady && data().tools.packages.length, 'the page is ready');
        void data().models.start(LAB); void data().tools.install(data().tools.packages[0]);
        await until(() => data().models.installError && data().tools.installError, 'both failed');
        const shown = () => alerts(view).filter(text => /disk is full/.test(text));
        assert.deepEqual(shown(), ['Download failed: disk is fullDismiss', 'Install problem with math: disk is fullDismiss'], search);
        assert.equal(ModelNotes({ tasks: data().models }), null, 'the pages below do not say it again');
        button(view, 'Dismiss').onClick(); await nap();
        assert.deepEqual(shown(), ['Install problem with math: disk is fullDismiss'], search);
        view.unmount();
    }
});

test('Retry reads the models, the tools and the providers again', async () => {
    location.search = '?store=Installed';
    engine.online = false;
    const view = mount(StorePage), data = () => view.out.props.value.data;
    await until(() => data().models.engineError && data().tools.engineError && data().providersError, 'the Engine is away');
    engine.online = true;
    const before = ['models.list', 'tools.list', 'providers.list'].map(count);
    button(view, 'Retry Engine connection').onClick();
    await until(() => data().known.model && data().known.tool && data().known.provider, 'all of them are known');
    assert.deepEqual(['models.list', 'tools.list', 'providers.list'].map(count), before.map(number => number + 1));
    assert.deepEqual([data().models.engineError, data().tools.engineError, data().providersError], ['', '', null]);
    assert.equal(data().tools.canInstall(data().tools.packages[0]), true);
});
