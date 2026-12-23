import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { FORMAT, type SavedPage } from '../src/features/sources/record';
import { findPages, pathsOf, readPage, siteProblem, shortTitle, siteTitle, type SiteDraft } from '../src/features/sources/crawl';
import { changeSource, listSources, removeSource, writeSource } from '../src/features/sources/disk';
import { refreshSite, stopRefresh, useRefresh, type Site } from '../src/features/sources/refresh';
import { EngineError, fakeEngine } from './helpers/fakeSourcesEngine';

const engine = fakeEngine();
beforeEach(() => { engine.reset(); useRefresh.setState({ byFolder: {} }); });
const HOME = { base: '/home/workspace/shop', work: '/code/shop' }, BASE = HOME.base, KEY = `${BASE}/sources/websites/docs`;
const draft = (over: Partial<SiteDraft> = {}): SiteDraft => ({ start: 'https://acme.com/help', sitemap: '', include: '', exclude: '', depth: 1, max_pages: 20, found: null, chosen: [], ...over });
const page = (name: string, over: Partial<SavedPage> = {}): SavedPage => ({ url: `https://acme.com/${name}`, title: name, file: '', ...over });
const site = (pages: SavedPage[]): Site => ({ format: FORMAT, id: 'docs', name: 'Docs', note: '', created: '', kind: 'website', website: { start: 'https://acme.com/help', include: [], exclude: [], depth: 1, max_pages: 20, pages } });
const saved = async () => ((await listSources(BASE)).sources[0] as Site).website.pages;
const web = (answer: (input: any) => unknown) => ['web.crawl', 'web.read'].forEach(method => engine.on(method, answer));

test('a page in the list of its own website does not repeat the name of the website', () => {
    assert.equal(shortTitle('Returns | My Shop', 'My Shop'), 'Returns');
    assert.equal(shortTitle('Red - blue shoes - My Shop', 'my shop'), 'Red - blue shoes');
    assert.equal(shortTitle('My Shop | Returns', 'My Shop'), 'Returns');
    assert.equal(shortTitle('My Shop', 'My Shop'), 'My Shop');
    assert.equal(shortTitle('Red - blue shoes', 'My Shop'), 'Red - blue shoes');
});

test('pages are looked for in batches until the chosen number, with the same settings each time', async () => {
    const sent: any[] = [];
    web(input => { sent.push(input); const from = input.continuation?.at ?? 0;
        return { status: 'partial', pending: 50, continuation: { at: from + input.max_pages }, pages: Array.from({ length: input.max_pages }, (_, i) => ({ status: 'success', url: `https://acme.com/${from + i}`, title: `T${from + i}` })) }; });
    const found = await findPages(HOME.work, draft({ include: '/help\n/docs', max_pages: 20 }), () => undefined, new AbortController().signal);
    assert.deepEqual([found.pages.length, found.more, sent.map(item => item.max_pages)], [20, true, [15, 5]]);
    assert.ok(sent.every(item => item.path === '/code/shop'), 'the project is named by its own folder');
    assert.deepEqual(sent.map(item => item.include_paths), [['/help', '/docs'], ['/help', '/docs']]);
    assert.deepEqual([sent[0].continuation, sent[1].continuation], [undefined, { at: 15 }]);
    assert.ok(!('exclude_paths' in sent[0]));
});

test('a page that failed is named, a website that answers nothing is an error', async () => {
    web(() => ({ status: 'partial', continuation: null, pages: [{ status: 'success', url: 'https://acme.com/', title: ' A\nB ' }, { status: 'error', url: 'https://acme.com/x', message: 'Page request failed' }, { status: 'success', url: 'javascript:x' }] }));
    assert.deepEqual((await findPages(HOME.work, draft(), () => undefined, new AbortController().signal)).pages, [{ url: 'https://acme.com/', title: 'A B' }, { url: 'https://acme.com/x', title: '/x', error: 'Page request failed' }]);
    web(() => ({ status: 'error', message: 'Seed disallowed by robots.txt' }));
    await assert.rejects(findPages(HOME.work, draft(), () => undefined, new AbortController().signal), /does not allow/);
    web(() => ({ status: 'error', message: 'Redirect refused for a single-hop request' }));
    await assert.rejects(findPages(HOME.work, draft(), () => undefined, new AbortController().signal), /address you end on/);
});

test('a website that gives nothing to pick says why', async () => {
    const why = async (answer: object) => { web(() => answer); return findPages(HOME.work, draft(), () => undefined, new AbortController().signal).then(() => 'found', (error: Error) => error.message); };
    const failed = (http_status?: number) => ({ status: 'error', continuation: null, pages: [{ status: 'error', url: 'https://acme.com/help', message: 'Page request failed', ...(http_status && { http_status }) }] });
    assert.match(await why(failed(404)), /no page at this address/);
    assert.match(await why(failed(403)), /does not let/);
    assert.match(await why({ status: 'success', continuation: null, pages: [] }), /No pages were found/);
    assert.match(await why({ status: 'error', message: 'Could not find acme.com: No such host is known. (os error 11001)' }), /not found.*internet/);
});

test('the name of a website comes from its titles', () => {
    const pages = (...titles: string[]) => titles.map((title, at) => ({ url: `https://acme.com/${at}`, title }));
    assert.equal(siteTitle(pages('Returns | My Shop', 'Size guide | My Shop', 'About us'), 'acme.com'), 'My Shop');
    assert.equal(siteTitle(pages('My Shop - Home', 'Returns'), 'acme.com'), 'My Shop');
    assert.equal(siteTitle(pages('A/B tools'), 'acme.com'), 'A B tools');
    assert.equal(siteTitle([{ url: 'https://acme.com/', title: '/' }], 'www.acme.com'), 'acme.com');
    assert.equal(siteTitle([], 'https://www.acme.com/help'), 'acme.com');
});

test('the form says what is wrong', () => {
    assert.equal(siteProblem(draft({ include: '/a, /b' })), null);
    assert.deepEqual(pathsOf('/a, /b\n\n/c'), ['/a', '/b', '/c']);
    assert.match(siteProblem(draft({ start: 'http://a.b' })) ?? '', /https/);
    assert.match(siteProblem(draft({ exclude: 'docs' })) ?? '', /not a path/);
    assert.match(siteProblem(draft({ sitemap: 'https://other.com/sitemap.xml' })) ?? '', /same website/);
    assert.match(siteProblem(draft({ sitemap: 'https://acme.com/sitemap.xml', depth: 0 })) ?? '', /at least one/);
});

test('a page is asked for whole, and the next time with what came back', async () => {
    const sent: any[] = [];
    web(input => { sent.push(input); return { status: 'success', content: 'Hello', refresh: { etag: '1' } }; });
    assert.deepEqual(await readPage(HOME.work, page('a')), { content: 'Hello', refresh: { etag: '1' } });
    await readPage(HOME.work, page('a', { file: 'a.md', refresh: { etag: '1' } }));
    await readPage(HOME.work, page('a', { refresh: { etag: '1' } }));
    assert.deepEqual(sent, [{}, { etag: '1' }, {}].map(refresh => ({ url: 'https://acme.com/a', format: 'markdown', max_chars: 200_000, refresh, path: '/code/shop' })));
});

test('a page with a password field, or one kept out of search engines, starts unticked', async () => {
    web(() => ({ status: 'success', continuation: null, pages: [{ status: 'success', url: 'https://acme.com/', title: 'Home', sign_in: false, noindex: false }, { status: 'success', url: 'https://acme.com/a', title: 'Anmelden', sign_in: true }, { status: 'success', url: 'https://acme.com/b', title: 'Kasse', noindex: true }] }));
    const { pages } = await findPages(HOME.work, draft(), () => undefined, new AbortController().signal);
    assert.deepEqual(pages.map(item => Boolean(item.aside)), [false, true, true]);
});

test('a website that sends to another address goes on from there', async () => {
    const sent: any[] = [];
    web(input => { sent.push(input); return { status: 'partial', url: 'https://www.acme.com/help', continuation: sent.length < 2 ? { at: 1 } : null, pages: [{ status: 'success', url: `https://www.acme.com/${sent.length}`, title: 'x' }] }; });
    const found = await findPages(HOME.work, draft(), () => undefined, new AbortController().signal);
    assert.deepEqual([sent.map(item => item.url), found.more, found.pages.length], [['https://acme.com/help', 'https://www.acme.com/help'], false, 2]);
});

test('a refresh writes copies, keeps an unchanged one and keeps the old copy of a page that fails', async () => {
    const source = await writeSource(BASE, site([page('new'), page('same', { file: 'same.md', refresh: { etag: 's' } }), page('bad', { file: 'bad.md', checked: 'before' })])) as Site;
    engine.files.set(`${KEY}/pages/bad.md`, 'old');
    web(input => input.url.endsWith('new') ? { status: 'success', content: '# New', refresh: { etag: 'n' } } : input.url.endsWith('same') ? { status: 'not_modified' } : { status: 'error', http_status: 404, message: 'Refresh returned HTTP 404' });
    await refreshSite(HOME, source);
    const [added, same, bad] = await saved();
    assert.deepEqual([added.file, added.chars, added.refresh], ['new.md', 5, { etag: 'n' }]);
    assert.match(engine.files.get(`${KEY}/pages/new.md`)!, /^---\nurl: "https:\/\/acme.com\/new"[\s\S]*# New\n$/);
    assert.ok(same.checked && !same.error);
    assert.deepEqual([bad.error, bad.checked, engine.files.get(`${KEY}/pages/bad.md`)], ['The website answered 404', 'before', 'old']);
    assert.deepEqual([useRefresh.getState().byFolder[KEY].running, useRefresh.getState().byFolder[KEY].done], [false, 3]);
});

test('a refresh stops when the website asks to wait, when the Engine cannot read pages and when the user stops it', async () => {
    const source = await writeSource(BASE, site([page('a'), page('b')])) as Site;
    let calls = 0;
    web(() => { calls++; return { status: 'error', http_status: 429, message: 'Refresh returned HTTP 429', retry_after: '30' }; });
    await refreshSite(HOME, source);
    assert.deepEqual([calls, useRefresh.getState().byFolder[KEY].problem], [1, 'The website asks to wait 30 seconds. Refresh again later.']);
    web(() => { throw new EngineError(-32601, 'Method not found'); });
    await refreshSite(HOME, source);
    assert.equal(useRefresh.getState().byFolder[KEY].problem, 'This needs a newer Engine.');
    web(() => { throw new EngineError(-32601, 'No such method: web.read'); });
    await refreshSite(HOME, source);
    assert.equal(useRefresh.getState().byFolder[KEY].problem, 'This needs a newer Engine.');
    calls = 0;
    web(() => { calls++; stopRefresh(KEY); return { status: 'success', content: 'x' }; });
    await refreshSite(HOME, source);
    assert.equal(calls, 1);
});

test('a page removed or noted during a refresh stays so', async () => {
    const source = await writeSource(BASE, site([page('a'), page('b')])) as Site;
    web(async input => {
        if (input.url.endsWith('a')) await changeSource(BASE, source, now => ({ ...now, website: { ...now.website, pages: [{ ...now.website.pages[1], note: 'mine' }] } }));
        return { status: 'success', content: 'x' };
    });
    await refreshSite(HOME, source);
    assert.deepEqual((await saved()).map(item => [item.title, item.note, item.file]), [['b', 'mine', 'b.md']]);
    assert.ok(!engine.files.has(`${KEY}/pages/a.md`));
});

test('after Stop the refresh stays on until its page is done, so a second one cannot run beside it', async () => {
    const source = await writeSource(BASE, site([page('a'), page('b')])) as Site;
    let calls = 0;
    web(async () => { calls++; stopRefresh(KEY); void refreshSite(HOME, source); await new Promise(done => setTimeout(done, 5)); return { status: 'success', content: 'x' }; });
    await refreshSite(HOME, source);
    assert.deepEqual([calls, useRefresh.getState().byFolder[KEY].running], [1, false]);
    web(() => { calls++; return { status: 'success', content: 'x' }; });
    await refreshSite(HOME, source);
    assert.equal(calls, 3);
});

test('a website removed during its refresh does not come back', async () => {
    const source = await writeSource(BASE, site([page('a'), page('b')])) as Site;
    web(async () => { await removeSource(BASE, { kind: 'website', id: 'docs' }); return { status: 'success', content: 'x' }; });
    await refreshSite(HOME, source);
    assert.deepEqual([...engine.files.keys()], []);
});
