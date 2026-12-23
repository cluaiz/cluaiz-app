import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from 'react';
import { useFindPages } from '../src/features/sources/useFindPages';
import { FORMAT, type SavedPage } from '../src/features/sources/record';
import { findPages, furtherSite, pathsOf, readPage, siteProblem, shortTitle, siteTitle, type SiteDraft } from '../src/features/sources/crawl';
import { changeSource, listSources, readSource, removeSource, writeSource } from '../src/features/sources/disk';
import { refreshSite, removePage, stopRefresh, unread, useRefresh, type Site } from '../src/features/sources/refresh';
import { EngineError, fakeEngine } from './helpers/fakeSourcesEngine';

const engine = fakeEngine();
beforeEach(() => { engine.reset(); useRefresh.setState({ byFolder: {} }); });
const HOME = { base: '/home/workspace/shop', work: '/code/shop' }, BASE = HOME.base, KEY = `${BASE}/sources/websites/docs`;
const draft = (over: Partial<SiteDraft> = {}): SiteDraft => ({ start: 'https://acme.com/help', sitemap: '', include: '', exclude: '', depth: 1, max_pages: 20, found: null, chosen: [], ...over });
const page = (name: string, over: Partial<SavedPage> = {}): SavedPage => ({ url: `https://acme.com/${name}`, title: name, file: '', ...over });
const site = (pages: SavedPage[]): Site => ({ format: FORMAT, id: 'docs', name: 'Docs', note: '', created: '', kind: 'website', website: { start: 'https://acme.com/help', include: [], exclude: [], depth: 1, max_pages: 20, pages } });
const saved = async () => ((await listSources(BASE)).sources[0] as Site).website.pages;
/** `web.read` as the Engine does it: a `refresh` goes only with the address, format and length it came from */
const web = (answer: (input: any) => unknown) => {
    engine.on('web.crawl', answer);
    engine.on('web.read', input => {
        const { refresh } = input;
        if (refresh && Object.keys(refresh).length && (refresh.url !== input.url || JSON.stringify(refresh.view) !== VIEW || Object.keys(refresh).some(key => !['url', 'view', 'etag', 'last_modified'].includes(key))))
            throw new EngineError(-32602, 'Use the refresh object of this exact address, format and max_chars');
        return answer(input);
    });
};
const VIEW = '["markdown",200000]', kept = (name: string, etag = '"1"') => ({ url: `https://acme.com/${name}`, view: ['markdown', 200_000], etag });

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
    web(input => { sent.push(input); return { status: 'success', content: 'Hello', refresh: kept('a') }; });
    assert.deepEqual(await readPage(HOME.work, page('a')), { content: 'Hello', refresh: kept('a') });
    await readPage(HOME.work, page('a', { file: 'a.md', refresh: kept('a') }));
    await readPage(HOME.work, page('a', { refresh: kept('a') }));
    assert.deepEqual(sent, [{}, kept('a'), {}].map(refresh => ({ url: 'https://acme.com/a', format: 'markdown', max_chars: 200_000, refresh, path: '/code/shop' })));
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
    const source = await writeSource(BASE, site([page('new'), page('same', { file: 'same.md', refresh: kept('same') }), page('bad', { file: 'bad.md', checked: 'before' })])) as Site;
    engine.files.set(`${KEY}/pages/bad.md`, 'old');
    web(input => input.url.endsWith('new') ? { status: 'success', content: '# New', refresh: kept('new') } : input.url.endsWith('same') ? { status: 'not_modified' } : { status: 'error', http_status: 404, message: 'Refresh returned HTTP 404' });
    await refreshSite(HOME, source);
    const [added, same, bad] = await saved();
    assert.deepEqual([added.file, added.chars, added.refresh], ['new.md', 5, kept('new')]);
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

test('a page that leads to another address is read whole each time, and the pages after it are refreshed too', async () => {
    const asked: any[] = [];
    web(input => { asked.push([input.url.slice(-1), Object.keys(input.refresh).length > 0]); const url = input.url.endsWith('/a') ? 'https://acme.com/new-a' : input.url;
        return { status: 'success', content: 'x', url, refresh: { url, view: ['markdown', 200_000], etag: '"1"' } }; });
    let source = await writeSource(BASE, site([page('a'), page('b')])) as Site;
    for (let time = 0; time < 3; time++) { await refreshSite(HOME, source); source = await readSource(BASE, source) as Site; }
    assert.deepEqual(asked, [['a', false], ['b', false], ['a', false], ['b', true], ['a', false], ['b', true]]);
    assert.deepEqual([source.website.pages.map(item => item.error), useRefresh.getState().byFolder[KEY].problem], [[undefined, undefined], undefined]);
});

test('a page the Engine refuses says so, the others are refreshed, and the next time it is read whole', async () => {
    const source = await writeSource(BASE, site([page('a', { file: 'a.md', refresh: { ...kept('a'), etag: 'wrong' } }), page('b')])) as Site;
    web(input => { if (input.refresh.etag === 'wrong') throw new EngineError(-32602, 'Invalid refresh etag'); return { status: 'success', content: 'x' }; });
    await refreshSite(HOME, source);
    const [a, b] = await saved();
    assert.deepEqual([a.error, a.file, a.refresh, b.file, useRefresh.getState().byFolder[KEY].problem], ['The page could not be read. Refresh to try again.', 'a.md', undefined, 'b.md', undefined]);
    await refreshSite(HOME, await readSource(BASE, source) as Site);
    assert.deepEqual((await saved()).map(item => item.error), [undefined, undefined]);
});

const nap = (ms: number) => new Promise(done => setTimeout(done, ms));
const onDisk = () => [...engine.files.keys()].map(path => path.slice(KEY.length + 1)).sort();
test('a website deleted at any moment of its refresh leaves nothing on disk', async () => {
    for (let ms = 0; ms < 40; ms++) {
        engine.reset(); useRefresh.setState({ byFolder: {} });
        web(() => ({ status: 'success', content: 'x' }));
        const source = await writeSource(BASE, site([page('a'), page('b')])) as Site, run = refreshSite(HOME, source);
        await nap(ms); await removeSource(BASE, source); await run;
        assert.deepEqual(onDisk(), [], `deleted after ${ms} ms`);
    }
});

test('the same website added again while a page of the deleted one is still read copies its own pages', async () => {
    let first = true;
    web(async input => { if (first) { first = false; await nap(120); return { status: 'success', content: 'of the deleted one' }; } return { status: 'success', content: `of ${input.url}` }; });
    const old = await writeSource(BASE, site([page('a'), page('b')])) as Site, run = refreshSite(HOME, old);
    await nap(20); await removeSource(BASE, old);
    const again = await writeSource(BASE, site([page('a'), page('b'), page('c')])) as Site;
    await refreshSite(HOME, again);
    assert.deepEqual([useRefresh.getState().byFolder[KEY].done, useRefresh.getState().byFolder[KEY].running], [3, false]);
    await run;
    assert.deepEqual(onDisk(), ['pages/a.md', 'pages/b.md', 'pages/c.md', 'source.json']);
    assert.match(engine.files.get(`${KEY}/pages/a.md`)!, /of https:\/\/acme.com\/a\n$/);
    assert.deepEqual([(await saved()).map(item => item.file), engine.calls.filter(([method]) => method === 'web.read').length, useRefresh.getState().byFolder[KEY].problem], [['a.md', 'b.md', 'c.md'], 4, undefined]);
});

test('pages added during a refresh are copied by it', async () => {
    web(async () => { await nap(20); return { status: 'success', content: 'x' }; });
    const source = await writeSource(BASE, site([page('a'), page('b')])) as Site, run = refreshSite(HOME, source);
    await nap(10);
    const more = await changeSource(BASE, source, now => ({ ...now, website: { ...now.website, pages: [...now.website.pages, page('c')] } }));
    await refreshSite(HOME, more, unread(more));
    await run;
    assert.deepEqual([(await saved()).map(item => item.file), useRefresh.getState().byFolder[KEY].total], [['a.md', 'b.md', 'c.md'], 3]);
});

test('pages added while a refresh is stopping are copied, and those it left out as they are after a stop', async () => {
    const read: string[] = [];
    web(async input => { read.push(input.url.slice(-1)); await nap(20); return { status: 'success', content: 'x' }; });
    const source = await writeSource(BASE, site([page('a'), page('b')])) as Site, run = refreshSite(HOME, source);
    await nap(10); stopRefresh(KEY);
    const more = await changeSource(BASE, source, now => ({ ...now, website: { ...now.website, pages: [...now.website.pages, page('c')] } }));
    assert.deepEqual([useRefresh.getState().byFolder[KEY].stopping, useRefresh.getState().byFolder[KEY].running], [true, true]);
    await refreshSite(HOME, more, unread(more));
    await run;
    assert.deepEqual((await saved()).map(item => item.file), ['a.md', 'b.md', 'c.md']);
    const { done, total, running, stopping } = useRefresh.getState().byFolder[KEY];
    assert.deepEqual([read, done, total, running, stopping], [['a', 'b', 'c'], 3, 3, false, false]);
});

test('pages added while a whole refresh is stopping are copied, and the pages left to refresh are not read', async () => {
    const read: string[] = [];
    web(async input => { read.push(input.url.slice(-1)); await nap(20); return { status: 'success', content: 'x' }; });
    const source = await writeSource(BASE, site([page('a', { file: 'a.md' }), page('b', { file: 'b.md' })])) as Site, run = refreshSite(HOME, source);
    await nap(10); stopRefresh(KEY);
    const more = await changeSource(BASE, source, now => ({ ...now, website: { ...now.website, pages: [...now.website.pages, page('c')] } }));
    await refreshSite(HOME, more, unread(more));
    await run;
    assert.deepEqual([read, (await saved()).map(item => item.file), useRefresh.getState().byFolder[KEY].total], [['a', 'c'], ['a.md', 'b.md', 'c.md'], 2]);
});

/** Runs a refresh of `pages`; while `during` is read the first time, `again` is removed and added again with Find more pages, after a Stop when `stopped`. A page with a copy is answered as unchanged */
async function addedAgain(pages: SavedPage[], during: string, again: string, stopped = false) {
    const read: string[] = [];
    let source = await writeSource(BASE, site(pages)) as Site, done = false;
    for (const item of pages) if (item.file) engine.files.set(`${KEY}/pages/${item.file}`, 'old');
    web(async input => {
        const name = input.url.split('/').pop(), known = Boolean(input.refresh.etag);
        read.push(known ? `${name} changed?` : name);
        if (name === during && !done) {
            done = true;
            if (stopped) stopRefresh(KEY);
            await removePage(BASE, source, page(again));
            const more = await changeSource(BASE, source, now => ({ ...now, website: { ...now.website, pages: [...now.website.pages, page(again)] } }));
            await refreshSite(HOME, more, unread(more));
        }
        return known ? { status: 'not_modified' } : { status: 'success', content: 'x', refresh: kept(name) };
    });
    await refreshSite(HOME, source);
    source = await readSource(BASE, source) as Site;
    const { done: count, total, running } = useRefresh.getState().byFolder[KEY];
    assert.deepEqual([source.website.pages.filter(item => !item.file || !engine.files.has(`${KEY}/pages/${item.file}`)).map(item => item.title), count === total, running], [[], true, false], `${again} during ${during}`);
    return read;
}
const fresh = () => ['a', 'b', 'c'].map(name => page(name)), copied = () => ['a', 'b', 'c'].map(name => page(name, { file: `${name}.md`, refresh: kept(name) }));

// Each while `b` is read, and `c` still waits. "a changed?": asked with what came back last time, not read whole
for (const [name, pages, during, again, stopped, reads] of [
    ['read already', fresh(), 'b', 'a', false, ['a', 'b', 'c', 'a']],
    ['being read', fresh(), 'b', 'b', false, ['a', 'b', 'c']],
    ['still waiting', fresh(), 'b', 'c', false, ['a', 'b', 'c']],
    ['read already, had a copy', copied(), 'b', 'a', false, ['a changed?', 'b changed?', 'c changed?', 'a']],
    ['being read, had a copy: "unchanged" is of no use without it', copied(), 'b', 'b', false, ['a changed?', 'b changed?', 'b', 'c changed?']],
    ['still waiting, had a copy', copied(), 'b', 'c', false, ['a changed?', 'b changed?', 'c']],
    ['read already, after Stop', copied(), 'b', 'a', true, ['a changed?', 'b changed?', 'a']],
    ['being read, after Stop', copied(), 'b', 'b', true, ['a changed?', 'b changed?', 'b']],
    ['still waiting, after Stop: `b` stays as it is', copied(), 'a', 'c', true, ['a changed?', 'c']],
] as const) test(`a page removed and added again during a refresh is copied by it: ${name}`, async () => assert.deepEqual(await addedAgain(pages, during, again, stopped), reads));

test('a path that is no address is named, not thrown', () => {
    for (const path of ['/\\', '/\\[', '/\\a', '//', '/a\\b', '/[ x'])
        for (const field of ['include', 'exclude'] as const) assert.equal(siteProblem(draft({ [field]: path })), `"${path}" is not a path. Write it like /docs`);
    assert.equal(siteProblem(draft({ exclude: '/[a]' })), null);
});

test('a search with such a path says what is wrong and asks nothing', async () => {
    const page = (runtime as any).mount(() => useFindPages(HOME.work, () => undefined));
    await page.out.find(draft({ exclude: '/\\' }));
    await nap(1);
    assert.deepEqual([page.out.busy, page.out.error, engine.calls.length], [false, '"/\\" is not a path. Write it like /docs', 0]);
    page.unmount();
});

test('a removed page takes its copy along, also when the copy is gone already', async () => {
    const source = await writeSource(BASE, site([page('a', { file: 'a.md' }), page('b', { file: 'b.md' })])) as Site;
    engine.files.set(`${KEY}/pages/a.md`, 'x');
    await removePage(BASE, source, page('a')); await removePage(BASE, source, page('b'));
    assert.deepEqual([onDisk(), (await saved()).length], [['source.json'], 0]);
});

test('Find more pages looks further than the last time, within what the Engine allows', () => {
    const further = (depth: number, max_pages: number, have: number) => { const next = furtherSite({ ...site(Array.from({ length: have }, (_, at) => page(String(at)))).website, depth, max_pages, exclude: ['/blog'] }); return [next.depth, next.max_pages, next.exclude]; };
    assert.deepEqual(further(1, 20, 5), [10, 50, '/blog']);
    assert.deepEqual(further(0, 20, 1), [1, 50, '/blog']);
    assert.deepEqual(further(10, 50, 50), [10, 100, '/blog']);
    assert.deepEqual(further(10, 100, 100), [10, 100, '/blog']);
});
