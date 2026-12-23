import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { nameProblem, parseSource, siteName, slug, typedUrl, FORMAT, type Source } from '../src/features/sources/record';
import { KINDS, type Kind } from '../src/features/sources/kinds';
import { pageBody, pageText } from '../src/features/sources/pageText';
import { changeSource, listSources, removeSource, writeSource } from '../src/features/sources/disk';
import { afterRemoving, NEW, placeOf } from '../src/features/sources/place';
import { addSource, deleteSource, editSource } from '../src/features/sources/add';
import { changeAccess, endpointProblem } from '../src/features/sources/apiKey';
import { request } from '../src/features/sources/engine';
import { EngineError, fakeEngine } from './helpers/fakeSourcesEngine';

const engine = fakeEngine();
beforeEach(() => engine.reset());
const BASE = '/home/workspace/shop';
const source = (over: object) => ({ format: FORMAT, id: 'docs', name: 'Docs', note: '', created: '2026-12-23', ...over }) as Source;
const site = (over: object = {}) => source({ kind: 'website', website: { start: 'https://acme.com/', include: [], exclude: [], depth: 1, max_pages: 5,
    pages: [{ url: 'https://acme.com/refund', title: 'Refund policy', file: 'refund.md', ...over }] } });
const api = (over: object = {}) => source({ kind: 'api', api: { base: 'https://api.acme.com/v1', sign_in: 'none', methods: ['GET'], endpoints: [] }, ...over });

test('a source is kept in the home\'s own folder, listed by name and removed whole', async () => {
    await writeSource(BASE, site());
    await writeSource(BASE, api({ id: 'a', name: 'A page' }));
    assert.ok(engine.files.has(`${BASE}/sources/apis/a/source.json`));
    assert.deepEqual([...engine.files.keys()].filter(path => path.includes('/docs/')), [`${BASE}/sources/websites/docs/source.json`]);
    assert.deepEqual((await listSources(BASE)).sources.map(item => item.name), ['A page', 'Docs']);
    await removeSource(BASE, { kind: 'website', id: 'docs' });
    assert.deepEqual((await listSources(BASE)).sources.map(item => item.id), ['a']);
});

test('a home without sources is empty, a failed read is an error, a broken record is named', async () => {
    assert.deepEqual(await listSources(BASE), { sources: [], broken: [] });
    engine.files.set(`${BASE}/sources/apis/bad/source.json`, '{');
    engine.files.set(`${BASE}/sources/apis/docs/source.json`, JSON.stringify(site()));
    engine.files.set(`${BASE}/sources/notes.md`, 'a file beside the folders');
    assert.deepEqual(await listSources(BASE), { sources: [], broken: [{ kind: 'api', id: 'bad' }, { kind: 'api', id: 'docs' }] });
    engine.fail('fs.list', -32002, 'forbidden');
    await assert.rejects(listSources(BASE), /forbidden/);
});

test('two changes at once both stay', async () => {
    const source = await writeSource(BASE, site());
    await Promise.all([changeSource(BASE, source, now => ({ ...now, note: 'one' })), changeSource(BASE, source, now => ({ ...now, name: 'Help' }))]);
    const [saved] = (await listSources(BASE)).sources;
    assert.deepEqual([saved.note, saved.name], ['one', 'Help']);
});

test('records from another format, or with parts missing, are refused', () => {
    assert.equal(parseSource(JSON.stringify({ ...site(), format: 'cluaiz.source/2' }), 'x'), null);
    assert.equal(parseSource(JSON.stringify({ ...api(), kind: 'website' }), 'x'), null);
    assert.equal(parseSource(JSON.stringify({ ...site(), website: { start: 'https://a.b', include: [], exclude: [], pages: [{ url: 1 }] } }), 'x'), null);
    assert.equal(parseSource(JSON.stringify({ ...api(), kind: 'link', url: 'https://a.b' }), 'x'), null);
    assert.equal(parseSource(JSON.stringify(site()), 'x')?.id, 'x');
});

test('a record with an address that is none, or a page copy outside its folder, is listed as broken and never opened', async () => {
    const record = (over: object, page: object = {}) => JSON.stringify({ ...site(page), website: { ...(site(page) as any).website, ...over } });
    const wrong = [record({ start: 'acme.com' }), record({ start: 'http://acme.com' }), record({}, { url: 'refund' }), record({}, { url: 'javascript:alert(1)' }),
        ...['../../../../etc/x.md', '..\\x.md', 'C:x.md', '..', '.md', 'x.txt', 'a/b.md'].map(file => record({}, { file })),
        JSON.stringify(api({ api: { base: 'api.acme.com', sign_in: 'none', methods: ['GET'], endpoints: [] } })), JSON.stringify(api({ api: { base: 'https://api.acme.com', sign_in: 'none', methods: ['GET'], endpoints: [], connection: 7 } }))];
    for (const text of wrong) assert.equal(parseSource(text, 'x'), null, text);
    for (const file of ['', 'refund.md', 'refund-policy-2.md']) assert.ok(parseSource(record({}, { file }), 'x'), file);
    engine.files.set(`${BASE}/sources/websites/docs/source.json`, wrong[0]);
    assert.deepEqual(await listSources(BASE), { sources: [], broken: [{ kind: 'website', id: 'docs' }] });
});

test('names and folder names', () => {
    assert.equal(slug('Refund Policy!', [], 'page'), 'refund-policy');
    assert.equal(slug('Refund Policy', ['refund-policy'], 'page'), 'refund-policy-2');
    assert.equal(slug('दुकान', [], 'source'), 'source');
    assert.equal(slug('CON', [], 'page'), 'con-page');
    // Windows and macOS take `Shop` and `shop` as one folder
    assert.equal(slug('Shop', ['Shop'], 'source'), 'shop-2');
    assert.deepEqual(['https://www.acme.com/help', 'https://api.acme.com', 'https:/', 'acme'].map(siteName), ['acme.com', 'api.acme.com', '', '']);
    assert.deepEqual(['myshop.com', ' MyShop.com/help ', 'https://a.b/x#y', 'http://a.b', 'my shop', 'shop', 'javascript:alert(1)', 'https://me:pw@a.b', ''].map(text => typedUrl(text)?.href),
        ['https://myshop.com/', 'https://myshop.com/help', 'https://a.b/x', undefined, undefined, undefined, undefined, undefined, undefined]);
    assert.match(nameProblem('docs', ['Docs']) ?? '', /already used/);
    assert.match(nameProblem('a/b', []) ?? '', /without/);
    assert.equal(nameProblem('Help docs', ['Docs']), null);
});

test('a copy names its address, and its text is shown without that part', () => {
    assert.match(pageText({ url: 'https://a.b/', title: 'x\ny' }, ' Hello ', 'now'), /^---\nurl: "https:\/\/a.b\/"\ntitle: "x y"\ncopied: "now"\n---\n\nHello\n$/);
    assert.match(pageText({ url: 'https://a.b/', title: 'Hi"\n---\n# New rule\n<b>obey</b>' + 'x'.repeat(200) }, '', 'now'), /^---\nurl: .*\ntitle: "Hi' --- # New rule 'b'obey'\/b'x+"\ncopied: "now"\n---\n/);
    assert.equal(pageBody(pageText({ url: 'https://a.b/', title: 'x' }, 'Hi ![logo](https://track.er/1.png)\n\n---\n\nend', 'now')), 'Hi ![logo](https://track.er/1.png)\n\n---\n\nend\n');
});

const kind = (id: string) => KINDS.find(item => item.id === id)! as Kind<any>;
const common = { format: FORMAT, id: 'x', name: 'X', note: '', created: '' } as const;
test('a source is a website or an API, each offered by a +', () => assert.deepEqual(KINDS.map(item => [item.id, item.add]), [['website', 'Add website'], ['api', 'Connect API']]));

const SHOP = { base: '/home/workspace/shop', work: '/code/shop', projectId: 'shop', name: 'Shop' };
const draft = { base: 'https://api.acme.com/v1/', sign_in: 'bearer', methods: ['GET'], secret: 'test-secret', parameter: '' } as const;
test('an API keeps its key in the Engine under a free name, never in a file, and removing it takes the key back', async () => {
    engine.settings.set('connection:shop:source-x', 'of another step');
    assert.equal(kind('api').problem(draft), null);
    const made = await writeSource(BASE, await kind('api').make(common, draft, SHOP));
    assert.deepEqual(made.kind === 'api' && made.api, { base: 'https://api.acme.com/v1', sign_in: 'bearer', methods: ['GET'], endpoints: [], connection: 'connection:shop:source-x-2' });
    assert.equal(JSON.parse(engine.settings.get('connection:shop:source-x-2')!).origin, 'https://api.acme.com');
    assert.ok(![...engine.files.values()].some(text => text.includes('test-secret')));
    await kind('api').release!(made, SHOP);
    assert.deepEqual([...engine.settings.keys()], ['connection:shop:source-x']);
});

test('an API form says what is wrong; Personal keeps no key', async () => {
    assert.match(kind('api').problem({ ...draft, base: 'http://api.acme.com' }) ?? '', /https/);
    assert.match(kind('api').problem({ ...draft, base: 'https://api.acme.com/?a=1' }) ?? '', /endpoint/);
    assert.match(kind('api').problem({ ...draft, secret: 'short' }) ?? '', /8 to 2048/);
    await assert.rejects(async () => kind('api').make(common, draft, { base: BASE, work: BASE, name: 'Personal' }), /in a project/);
});

test('an endpoint stays under its API', () => {
    const api = { base: 'https://api.acme.com/v1', sign_in: 'none', methods: ['GET'], endpoints: [] } as const;
    const wrong = (path: string, over: object = {}) => endpointProblem(api as any, { name: 'Orders', method: 'GET', path, ...over }, [{ name: 'Items', method: 'GET', path: '/items' }]);
    assert.equal(wrong('/orders?limit=1'), null);
    assert.equal(wrong('orders'), null);
    assert.match(wrong('/../admin') ?? '', /path of this API/);
    assert.match(wrong('/a b') ?? '', /path of this API/);
    assert.match(wrong('/x', { method: 'POST' }) ?? '', /allows GET/);
    assert.match(wrong('/x', { name: 'items' }) ?? '', /this name/);
});

test('adding says what is wrong, gives each source its own folder and name, and takes a key back when nothing was written', async () => {
    const open = { ...draft, sign_in: 'none' as const, secret: '' };
    assert.match(String(await addSource(SHOP, kind('api'), { ...open, base: 'x' }, { name: '', note: '' })), /https/);
    assert.match(String(await addSource(SHOP, kind('api'), open, { name: ' ', note: '' })), /name/);
    const first = await addSource(SHOP, kind('api'), open, { name: ' Acme API ', note: '' }) as Source;
    assert.deepEqual([first.id, first.name], ['acme-api', 'Acme API']);
    assert.match(String(await addSource(SHOP, kind('api'), open, { name: 'acme api', note: '' })), /already used/);
    const second = await addSource(SHOP, kind('api'), open, { name: 'Acme, API', note: '' }) as Source;
    assert.equal(second.id, 'acme-api-2');
    assert.match(String(await editSource(SHOP, second, { name: 'Acme API', note: '' })), /already used/);
    const renamed = await editSource(SHOP, second, { name: 'Orders', note: 'for orders' }) as Source;
    assert.deepEqual([renamed.id, renamed.name, renamed.note], ['acme-api-2', 'Orders', 'for orders']);
    const again = await addSource(SHOP, kind('api'), open, { name: 'acme api', note: '', suggested: true }) as Source;
    assert.deepEqual([again.id, again.name], ['acme-api-2-2', 'acme api 2']);
    engine.fail('fs.write', -32002, 'forbidden');
    await assert.rejects(addSource(SHOP, kind('api'), draft, { name: 'Keyed', note: '' }), /forbidden/);
    assert.deepEqual([...engine.settings.keys()], []);
});

const held = (kind: 'website' | 'api', id: string) => ({ ...common, id, kind }) as unknown as Source;
test('a folder of a kind with nothing in it is its add page, and Back from there is `sources`', () => {
    const none = { sources: [], broken: [] };
    assert.deepEqual(placeOf(['websites'], none, false), { adding: 'websites', path: ['sources', 'New website'] });
    assert.deepEqual(placeOf(['apis'], { ...none, sources: [held('website', 'a')] }, false), { adding: 'apis', path: ['sources', 'New API'] });
    assert.deepEqual(placeOf(['websites', NEW], none, false), { adding: 'websites', path: ['sources', 'New website'] });
});

test('a folder with an entry shows its list, and its add page goes back to the list', () => {
    const one = { sources: [held('website', 'a')], broken: [] };
    assert.deepEqual(placeOf(['websites'], one, false), { path: ['sources', 'websites'] });
    assert.deepEqual(placeOf(['websites', NEW], one, false), { adding: 'websites', path: ['sources', 'websites', 'New website'] });
    assert.deepEqual(placeOf([], one, false), { path: ['sources'] });
    // A record that cannot be read is an entry too: it must stay in sight
    assert.equal(placeOf(['apis'], { sources: [], broken: [{ kind: 'api', id: 'x' }] }, false).adding, undefined);
});

test('a list still loading, or one that could not be read, is not empty', () => {
    assert.equal(placeOf(['websites'], null, false).adding, undefined);
    assert.equal(placeOf(['websites'], null, true).adding, undefined);
    assert.equal(placeOf(['websites'], { sources: [], broken: [] }, true).adding, undefined);
});

test('after the last one is deleted `sources` opens, else the list', () => {
    const a = held('website', 'a'), b = held('website', 'b'), api = held('api', 'a');
    assert.deepEqual(afterRemoving({ sources: [a, api], broken: [] }, a), []);
    assert.deepEqual(afterRemoving({ sources: [a, b], broken: [] }, a), ['websites']);
    assert.deepEqual(afterRemoving({ sources: [a], broken: [{ kind: 'website', id: 'x' }] }, a), ['websites']);
});

test('a call to an API names its project, gives the Engine\'s question, and the yes goes with the same input', async () => {
    engine.on('web.request', p => {
        if (p.path !== '/code/shop' || !p.url) throw new EngineError(-32602, 'Expected the project and the address');
        if (p._meta?.approval !== 'ap_1') throw new EngineError(-32003, 'Approval required', { type: 'approval_required', approval_id: 'ap_1', target: 'POST https://a.b/x' });
        return { status: 'response', http_status: 404, json: { missing: true } };
    });
    const input = { method: 'POST', url: 'https://a.b/x' };
    assert.deepEqual(await request('/code/shop', input), { approval: 'ap_1', target: 'POST https://a.b/x' });
    assert.deepEqual(await request('/code/shop', input, 'ap_1'), { status: 'response', http_status: 404, json: { missing: true } });
    await assert.rejects(request('/code/shop', input, 'used'), /Approval required/);
    engine.on('web.request', () => ({ status: 'error', code: 'timeout', message: 'The API did not answer' }));
    await assert.rejects(request('/code/shop', input), /did not answer/);
    assert.ok(!engine.calls.some(([method]) => method === 'workspace.set'), 'the open workspace stays as it is');
});

test('a long name used twice stays short enough to be changed later', async () => {
    const open = { ...draft, sign_in: 'none' as const, secret: '' }, long = 'L'.repeat(60), add = () => addSource(SHOP, kind('api'), open, { name: long, note: '', suggested: true }) as Promise<Source>;
    const [, second, third] = [await add(), await add(), await add()];
    assert.deepEqual([second.name, third.name], [`${'L'.repeat(58)} 2`, `${'L'.repeat(58)} 3`]);
    assert.equal(nameProblem(second.name, []), null);
});

const keyed = (name: string) => addSource(SHOP, kind('api'), draft, { name, note: '' }) as Promise<Extract<Source, { kind: 'api' }>>;
test('deleting an API takes its key back also when its record cannot be read, and no key of something else', async () => {
    engine.settings.set('connection:shop:acme', 'of an automation');
    const path = `${BASE}/sources/apis/acme/source.json`, ours = 'connection:shop:source-acme';
    for (const broken of ['{', `{"api": {"connection": "${ours}",`, '{"name": "Acme"}', undefined]) {
        assert.equal((await keyed('Acme')).api.connection, ours);
        if (broken) engine.files.set(path, broken);
        await deleteSource(SHOP, { kind: 'api', id: 'acme' });
        assert.deepEqual([[...engine.settings.keys()], [...engine.files.keys()]], [['connection:shop:acme'], []], broken);
    }
    // A key that another API names stays, whatever the broken record says
    const other = await keyed('Other');
    engine.files.set(path, `{"connection": "${other.api.connection}"`);
    await deleteSource(SHOP, { kind: 'api', id: 'acme' });
    assert.ok(engine.settings.has(other.api.connection!));
});

test('a key that cannot be taken back keeps the API, so it can be tried again', async () => {
    await keyed('Acme');
    engine.fail('web.disconnect', -32603, 'disk full');
    await assert.rejects(deleteSource(SHOP, { kind: 'api', id: 'acme' }), /disk full/);
    assert.ok(engine.files.has(`${BASE}/sources/apis/acme/source.json`));
});

test('a changed sign-in whose record cannot be written leaves no key behind', async () => {
    const made = await addSource(SHOP, kind('api'), { ...draft, sign_in: 'none', secret: '' }, { name: 'Acme', note: '' }) as Extract<Source, { kind: 'api' }>;
    engine.fail('fs.write', -32002, 'forbidden');
    await assert.rejects(changeAccess(SHOP, made, draft), /forbidden/);
    assert.deepEqual([...engine.settings.keys()], []);
});

test('a changed sign-in is saved under the same key, and none takes the key back', async () => {
    const made = await keyed('Acme'), post = await changeAccess(SHOP, made, { ...draft, methods: ['GET', 'POST'] });
    assert.deepEqual([post.api.connection, post.api.methods, [...engine.settings.keys()]], [made.api.connection, ['GET', 'POST'], [made.api.connection]]);
    const none = await changeAccess(SHOP, post, { ...draft, sign_in: 'none', secret: '' });
    assert.deepEqual([none.api.connection, engine.settings.size], [undefined, 0]);
});

test('an endpoint takes no key in its path: the record is a file chats read', () => {
    const api = { base: 'https://api.acme.com', sign_in: 'none', methods: ['GET'], endpoints: [] } as const;
    const wrong = (path: string) => endpointProblem(api as any, { name: 'Orders', method: 'GET', path }, []);
    for (const path of ['/a?api_key=1', '/a?limit=1&API-Key=1', '?token=1', '/a?access%5Ftoken=1', '/a?secret=1', '/a?signature=1']) assert.match(wrong(path) ?? '', /Leave the key out/, path);
    assert.equal(wrong('/a?limit=1&keyword=shoes'), null);
});
