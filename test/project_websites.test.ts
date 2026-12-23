import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMAT, type SavedPage } from '../src/features/sources/record';
import { findPages, pathsOf, readPage, siteProblem, type SiteDraft } from '../src/features/sources/crawl';
import { changeSource, listSources, removeSource, writeSource } from '../src/features/sources/disk';
import { refreshSite, stopRefresh, useRefresh, type Site } from '../src/features/sources/refresh';
import { EngineError, fakeEngine } from './helpers/fakeSourcesEngine';

const engine = fakeEngine();
beforeEach(() => { engine.reset(); useRefresh.setState({ byFolder: {} }); });
const BASE = '/home/workspace/shop', KEY = `${BASE}/sources/websites/docs`;
const draft = (over: Partial<SiteDraft> = {}): SiteDraft => ({ start: 'https://acme.com/help', sitemap: '', include: '', exclude: '', depth: 1, max_pages: 20, found: null, chosen: [], ...over });
const page = (name: string, over: Partial<SavedPage> = {}): SavedPage => ({ url: `https://acme.com/${name}`, title: name, file: '', ...over });
const site = (pages: SavedPage[]): Site => ({ format: FORMAT, id: 'docs', name: 'Docs', note: '', created: '', kind: 'website', website: { start: 'https://acme.com/help', include: [], exclude: [], depth: 1, max_pages: 20, pages } });
const saved = async () => ((await listSources(BASE)).sources[0] as Site).website.pages;
const web = (answer: (input: any) => unknown) => engine.on('tools.call', p => answer(p.input));

test('pages are looked for in batches until the chosen number, with the same settings each time', async () => {
    const sent: any[] = [];
    web(input => { sent.push(input); const from = input.continuation?.at ?? 0;
        return { status: 'partial', pending: 50, continuation: { at: from + input.max_pages }, pages: Array.from({ length: input.max_pages }, (_, i) => ({ status: 'success', url: `https://acme.com/${from + i}`, title: `T${from + i}` })) }; });
    const found = await findPages(draft({ include: '/help\n/docs', max_pages: 20 }), () => undefined, new AbortController().signal);
    assert.deepEqual([found.pages.length, found.more, sent.map(item => item.max_pages)], [20, true, [15, 5]]);
    assert.deepEqual(sent.map(item => item.include_paths), [['/help', '/docs'], ['/help', '/docs']]);
    assert.deepEqual([sent[0].continuation, sent[1].continuation], [undefined, { at: 15 }]);
    assert.ok(!('exclude_paths' in sent[0]));
});

test('a page that failed is named, a website that answers nothing is an error', async () => {
    web(() => ({ status: 'partial', pending: 0, pages: [{ status: 'success', url: 'https://acme.com/', title: ' A\nB ' }, { status: 'error', url: 'https://acme.com/x', message: 'Page request failed' }, { status: 'success', url: 'javascript:x' }] }));
    assert.deepEqual((await findPages(draft(), () => undefined, new AbortController().signal)).pages, [{ url: 'https://acme.com/', title: 'A B' }, { url: 'https://acme.com/x', title: '/x', error: 'Page request failed' }]);
    web(() => ({ status: 'error', message: 'Seed disallowed by robots.txt' }));
    await assert.rejects(findPages(draft(), () => undefined, new AbortController().signal), /does not allow/);
    web(() => ({ status: 'error', message: 'Redirect refused for a single-hop request' }));
    await assert.rejects(findPages(draft(), () => undefined, new AbortController().signal), /address you end on/);
});

test('the form says what is wrong', () => {
    assert.equal(siteProblem(draft({ include: '/a, /b' })), null);
    assert.deepEqual(pathsOf('/a, /b\n\n/c'), ['/a', '/b', '/c']);
    assert.match(siteProblem(draft({ start: 'http://a.b' })) ?? '', /https/);
    assert.match(siteProblem(draft({ exclude: 'docs' })) ?? '', /not a path/);
    assert.match(siteProblem(draft({ sitemap: 'https://other.com/sitemap.xml' })) ?? '', /same website/);
    assert.match(siteProblem(draft({ sitemap: 'https://acme.com/sitemap.xml', depth: 0 })) ?? '', /at least one/);
});

test('a page too long for Markdown is read as text, and the next time only as text with what came back', async () => {
    const sent: any[] = [];
    web(input => { sent.push(input); return input.format === 'markdown' ? { status: 'error', message: 'Refresh exceeds the output limit' } : { status: 'success', content: 'Hello', refresh: { etag: '1' } }; });
    assert.deepEqual(await readPage(page('a')), { content: 'Hello', format: 'text', refresh: { etag: '1' } });
    await readPage(page('a', { file: 'a.md', format: 'text', refresh: { etag: '1' } }));
    assert.deepEqual(sent.map(item => [item.format, item.refresh]), [['markdown', {}], ['text', {}], ['text', { etag: '1' }]]);
});

test('a refresh writes copies, keeps an unchanged one and keeps the old copy of a page that fails', async () => {
    const source = await writeSource(BASE, site([page('new'), page('same', { file: 'same.md', format: 'markdown', refresh: { etag: 's' } }), page('bad', { file: 'bad.md', checked: 'before' })])) as Site;
    engine.files.set(`${KEY}/pages/bad.md`, 'old');
    web(input => input.url.endsWith('new') ? { status: 'success', content: '# New', refresh: { etag: 'n' } } : input.url.endsWith('same') ? { status: 'not_modified' } : { status: 'error', http_status: 404, message: 'Refresh returned HTTP 404' });
    await refreshSite(BASE, source);
    const [added, same, bad] = await saved();
    assert.deepEqual([added.file, added.chars, added.refresh], ['new.md', 5, { etag: 'n' }]);
    assert.match(engine.files.get(`${KEY}/pages/new.md`)!, /^---\nurl: "https:\/\/acme.com\/new"[\s\S]*# New\n$/);
    assert.ok(same.checked && !same.error);
    assert.deepEqual([bad.error, bad.checked, engine.files.get(`${KEY}/pages/bad.md`)], ['The website answered 404', 'before', 'old']);
    assert.deepEqual([useRefresh.getState().byFolder[KEY].running, useRefresh.getState().byFolder[KEY].done], [false, 3]);
});

test('a refresh stops when the website asks to wait, when the tool is missing and when the user stops it', async () => {
    const source = await writeSource(BASE, site([page('a'), page('b')])) as Site;
    let calls = 0;
    web(() => { calls++; return { status: 'error', http_status: 429, message: 'Refresh returned HTTP 429', retry_after: '30' }; });
    await refreshSite(BASE, source);
    assert.deepEqual([calls, useRefresh.getState().byFolder[KEY].problem], [1, 'The website asks to wait 30 seconds. Refresh again later.']);
    web(() => { throw new EngineError(-32004, 'not installed'); });
    await refreshSite(BASE, source);
    assert.equal(useRefresh.getState().byFolder[KEY].problem, 'Install Web Search in Toolkit, then try again.');
    calls = 0;
    web(() => { calls++; stopRefresh(KEY); return { status: 'success', content: 'x' }; });
    await refreshSite(BASE, source);
    assert.equal(calls, 1);
});

test('a page removed or noted during a refresh stays so', async () => {
    const source = await writeSource(BASE, site([page('a'), page('b')])) as Site;
    web(async input => {
        if (input.url.endsWith('a')) await changeSource(BASE, source, now => ({ ...now, website: { ...now.website, pages: [{ ...now.website.pages[1], note: 'mine' }] } }));
        return { status: 'success', content: 'x' };
    });
    await refreshSite(BASE, source);
    assert.deepEqual((await saved()).map(item => [item.title, item.note, item.file]), [['b', 'mine', 'b.md']]);
    assert.ok(!engine.files.has(`${KEY}/pages/a.md`));
});

test('after Stop the refresh stays on until its page is done, so a second one cannot run beside it', async () => {
    const source = await writeSource(BASE, site([page('a'), page('b')])) as Site;
    let calls = 0;
    web(async () => { calls++; stopRefresh(KEY); void refreshSite(BASE, source); await new Promise(done => setTimeout(done, 5)); return { status: 'success', content: 'x' }; });
    await refreshSite(BASE, source);
    assert.deepEqual([calls, useRefresh.getState().byFolder[KEY].running], [1, false]);
    web(() => { calls++; return { status: 'success', content: 'x' }; });
    await refreshSite(BASE, source);
    assert.equal(calls, 3);
});

test('a website removed during its refresh does not come back', async () => {
    const source = await writeSource(BASE, site([page('a'), page('b')])) as Site;
    web(async () => { await removeSource(BASE, { kind: 'website', id: 'docs' }); return { status: 'success', content: 'x' }; });
    await refreshSite(BASE, source);
    assert.deepEqual([...engine.files.keys()], []);
});
