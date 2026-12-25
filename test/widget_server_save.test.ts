import assert from 'node:assert/strict';
import test from 'node:test';
import { embedAddresses, onlyThisComputer, readAddress, readWebsite } from '../src/features/website-widget/server/addresses.ts';
import { WidgetServer } from '../src/features/website-widget/server/widgetServer.ts';
import { saveWords } from '../src/features/website-widget/server/saveWords.ts';
import { problemOf, problemWords, refusalText } from '../src/features/website-widget/shared/serverProblem.ts';
import type { CepCall } from '../src/features/website-widget/data/cepSource.ts';
import type { Fields } from '../src/features/website-widget/server/widgetConfig.ts';

const refuse = (code: number, message: string, data?: unknown) => Object.assign(new Error(message), { code, data, status: 200 });
interface Row extends Fields { id: string; project_id: string; version?: number; config: Fields; pictures?: string[]; updated_at: number }

/** Answers as cluaiz-widget/docs/server-methods.md says. `old`: the server from before versions, pictures and the look. */
function fakeServer(rows: Row[] = [], old = false) {
    const calls: { method: string; params: Fields }[] = [];
    let clock = 100;
    const call = async (method: string, params: Fields = {}) => {
        calls.push({ method, params });
        if (method === 'widgets.list') return structuredClone({ widgets: rows });
        if (method === 'widgets.overview') return { conversations: { all: 0 }, leads: { all: 0 } };
        const { config, version, pictures } = params as { config: Fields; version?: number; pictures?: Record<string, string> };
        if (old) for (const name of ['version', 'pictures']) if (name in params) throw refuse(-32602, `invalid params: unknown field \`${name}\`, expected \`org_id\` or \`config\``);
        const found = rows.find(row => row.id === config.id);
        if (version !== undefined && version !== (found?.version ?? 0)) throw refuse(-32005, 'changed', { type: 'widget_changed' });
        const { design, behavior, ...known } = config, kept = old ? known : { ...known, design, behavior };
        const row: Row = { id: String(config.id), project_id: String(config.project_id), config: kept, updated_at: clock++, ...(!old && { version: (found?.version ?? 0) + 1, pictures: [...(found?.pictures ?? []), ...Object.keys(pictures ?? {})] }) };
        if (found) Object.assign(found, row); else rows.push(row);
        return structuredClone({ widget: row });
    };
    return { call: call as unknown as CepCall, calls, rows };
}
const config = (id: string, name = 'A'): Fields => ({ id, project_id: 'p1', identity: { name }, design: { schema: 1 } });
const ask = (id: string, name?: string, pictures: string[] = []) => ({ config: config(id, name), pictures, readPictures: async (names: string[]) => Object.fromEntries(names.map(one => [one, 'data:image/png;base64,AA=='])) });
const row = (id: string, project_id = 'p1', version = 1): Row => ({ id, project_id, version, config: config(id), pictures: [], updated_at: 1 });

test('a server without a widget: the first save makes it, with version 0, and the next one names the version', async () => {
    const fake = fakeServer(), server = new WidgetServer(fake.call);
    await server.open({});
    assert.equal(server.state().phase, 'empty');
    assert.equal(await server.hasRecords(), false);
    assert.ok(await server.save(ask('w-1')));
    assert.equal(server.state().phase, 'ready');
    await server.save(ask('w-1', 'B'));
    assert.deepEqual(fake.calls.filter(one => one.method === 'widgets.upsert').map(one => one.params.version), [0, 1]);
    assert.equal(server.state().widget?.version, 2);
});

test('two windows: the older edit is refused, nothing is lost, and either version can be kept', async () => {
    const fake = fakeServer([row('w-1')]), one = new WidgetServer(fake.call), two = new WidgetServer(fake.call);
    await one.open({}); await two.open({});
    await one.save(ask('w-1', 'First'));
    assert.equal(await two.save(ask('w-1', 'Second')), null);
    assert.deepEqual(fake.rows[0].config.identity, { name: 'First' });
    assert.deepEqual(two.state().newer?.config.identity, { name: 'First' });
    two.takeNewer();
    assert.ok(await two.save(ask('w-1', 'Second')));
    assert.deepEqual(fake.rows[0].config.identity, { name: 'Second' });
    assert.equal(two.state().newer, null);
});

test('a widget that was deleted meanwhile is said, and the next save makes it again with its id', async () => {
    for (const old of [false, true]) {
        const fake = fakeServer([], old), server = new WidgetServer(fake.call);
        await server.open({});
        await server.save(ask('w-1'));
        fake.rows.length = 0;
        assert.equal(await server.save(ask('w-1', 'Mine')), null);
        assert.deepEqual([server.state().phase, server.state().widget, server.state().newer], ['empty', null, null]);
        assert.match(refusalText(server.state().saveError), /deleted this widget/);
        assert.ok(await server.save(ask('w-1', 'Mine')));
        assert.deepEqual(fake.rows.map(one => [one.id, one.config.identity]), [['w-1', { name: 'Mine' }]]);
    }
});

test('an older server: saves without the new parameters, and a changed time stops an old edit', async () => {
    const fake = fakeServer([], true), one = new WidgetServer(fake.call), two = new WidgetServer(fake.call);
    await one.open({});
    assert.ok(await one.save(ask('w-1', 'A', ['assets/a.png'])));
    assert.equal(one.state().widget?.config.design, undefined);
    await two.open({});
    assert.ok(await one.save(ask('w-1', 'B', ['assets/a.png'])), 'pictures are not sent to a server that takes none');
    assert.equal(await two.save(ask('w-1', 'C')), null);
    assert.deepEqual(two.state().newer?.config.identity, { name: 'B' });
});

test('only pictures that the server does not have are read and sent', async () => {
    const fake = fakeServer([{ ...row('w-1'), pictures: ['assets/a.png'] }]), server = new WidgetServer(fake.call);
    await server.open({});
    await server.save(ask('w-1', 'A', ['assets/a.png', 'assets/b.png']));
    assert.deepEqual(Object.keys(fake.calls.at(-1)!.params.pictures as Fields), ['assets/b.png']);
    await server.save(ask('w-1', 'A', ['assets/a.png', 'assets/b.png']));
    assert.equal('pictures' in fake.calls.at(-1)!.params, false);
});

test('which widget: the known one, else the one of the project, else the only one, else the user chooses', async () => {
    const pick = async (rows: Row[], known: { id?: string; projectId?: string }) => { const server = new WidgetServer(fakeServer(rows).call); await server.open(known); return server.state().widget?.id ?? null; };
    const rows = [row('a', 'p1'), row('b', 'p2')];
    assert.deepEqual([await pick(rows, { id: 'b', projectId: 'p1' }), await pick(rows, { projectId: 'p1' }), await pick([row('a')], { projectId: 'x' }), await pick(rows, {}), await pick([row('a'), row('c')], { projectId: 'p1' })], ['b', 'a', 'a', null, null]);
});

test('a second save during a save is not sent, and a refusal ends the saving', async () => {
    const fake = fakeServer([row('w-1')]), server = new WidgetServer(fake.call);
    await server.open({});
    const both = await Promise.all([server.save(ask('w-1', 'A')), server.save(ask('w-1', 'B'))]);
    assert.deepEqual(both.map(Boolean), [true, false]);
    const broken = new WidgetServer((async (method: string) => { if (method === 'widgets.list') return { widgets: [row('w-1')] }; throw refuse(-32602, 'identity.name must not be empty'); }) as CepCall);
    await broken.open({});
    assert.equal(await broken.save(ask('w-1')), null);
    assert.equal(broken.state().saving, false);
    assert.equal(refusalText(broken.state().saveError), 'The name must not be empty');
});

test('each problem of the server has its own words', async () => {
    const seen = async (error: unknown) => { const server = new WidgetServer((async () => { throw error; }) as CepCall); await server.open({}); return problemOf(server.state().error); };
    assert.equal(await seen(Object.assign(new Error('x'), { status: 0 })), 'silent');
    assert.equal(await seen(refuse(-32601, 'Method not found')), 'older');
    assert.equal(await seen(refuse(-32002, 'no')), 'no-right');
    assert.equal(await seen(Object.assign(new Error('x'), { status: 401 })), 'no-right');
    assert.equal(await seen(refuse(-32603, 'store')), 'failed');
    const titles = (['silent', 'older', 'no-right', 'no-widget', 'failed'] as const).map(one => problemWords(one, 'Chats').title);
    assert.equal(new Set(titles).size, 5);
    assert.match(refusalText(refuse(-32002, 'x', { needs: 'project_owner' })), /owner of the server/);
    assert.equal(refusalText(refuse(-32602, 'faqs[1].answer must not be empty; quick_replies[0] must be at most 80 characters')), 'Common question 2 must not be empty; Quick reply 1 must be at most 80 characters');
});

test('the line about saving: loading, not on the server, not saved yet, saving, saved, not saved', () => {
    const base = { phase: 'ready' as const, widgets: [], widget: { id: 'a', project_id: 'p', config: {}, updated_at: 1 }, saving: false, newer: null };
    const text = (state: Partial<Parameters<typeof saveWords>[1]>, same = false) => saveWords('saved', { ...base, ...state }, same).text;
    assert.deepEqual([text({ phase: 'checking' }), text({ phase: 'empty', widget: null }), text({}), text({ saving: true }), text({}, true), text({ saveError: new Error('x') }, true), text({ newer: base.widget }, true)],
        ['Loading…', 'Not on the server', 'Not saved yet', 'Saving…', 'Saved', 'Not saved', 'Changed elsewhere']);
    assert.equal(saveWords('error', { ...base }, true).text, 'Draft not kept');
});

test('addresses: what is typed becomes the exact origin, and what cannot work is refused with a reason', () => {
    const origins = { 'shop.example': 'https://shop.example', ' HTTPS://Shop.Example:443/a?b#c ': 'https://shop.example', 'localhost:3000': 'http://localhost:3000', '127.0.0.1:5173/x': 'http://127.0.0.1:5173', 'http://192.168.1.4:8080': 'http://192.168.1.4:8080', 'https://दुकान.example': 'https://xn--o2bg1g3b.example' };
    for (const [typed, origin] of Object.entries(origins)) if (typed.includes('दुकान')) assert.match(readAddress(typed).origin ?? '', /^https:\/\/xn--/); else assert.equal(readAddress(typed).origin, origin, typed);
    for (const typed of ['', '  ', 'shop', '*.example.com', 'https://*.example.com', 'ftp://a.example', 'javascript:alert(1)', 'https://user:pw@a.example', 'a b.example', 'https://my_shop.example', 'http://']) assert.ok(readAddress(typed).problem, typed);
    const list = ['https://a.example'];
    assert.match(readWebsite('a.example', list, 'https://s.example').problem ?? '', /already/);
    assert.match(readWebsite('https://s.example/x', list, 'https://s.example').problem ?? '', /your server/);
    assert.match(readWebsite('b.example', Array.from({ length: 49 }, (_, at) => `https://${at}.example`), '').problem ?? '', /at most 49/);
    assert.deepEqual([onlyThisComputer('http://127.0.0.1:8099'), onlyThisComputer('https://a.example'), onlyThisComputer('http://[::1]:1')], [true, false, true]);
    assert.deepEqual(embedAddresses('https://s.example', 'w-1'), { script: 'https://s.example/v1/widget/embed.js', server: 'https://s.example', frame: 'https://s.example/v1/widget/w-1/frame/' });
});
