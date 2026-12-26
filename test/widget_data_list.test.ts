import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ListQuery, PageAnswer, PageRequest } from '../src/features/website-widget/data/page.ts';
import { queryKey } from '../src/features/website-widget/data/page.ts';
import { PagedList, compareTop } from '../src/features/website-widget/data/pagedList.ts';
import { NotSupported } from '../src/features/website-widget/data/source.ts';

interface Row { id: string; version: number; unread: number; hit?: string }
const ask = (search = '', view = 'all'): ListQuery => ({ view, filters: [], search, sort: null });
const rows = (from: number, count: number): Row[] => Array.from({ length: count }, (_, i) => ({ id: `r${from + i}`, version: 1, unread: 2 }));
const settle = () => new Promise(done => setTimeout(done, 5));
interface Asked { request: ListQuery & PageRequest; signal: AbortSignal; answer(page: Partial<PageAnswer<Row>>): void; fail(error: Error): void }

/** A list whose answers the test gives by hand, in any order */
function byHand(options: { carry?: (newer: Row, read: Row) => Row; searchWaitMs?: number } = {}) {
    const asked: Asked[] = [];
    const list = new PagedList<Row>({ query: ask(), limit: 10, idOf: row => row.id, ...options, read: (request, signal) => new Promise((done, fail) => {
        asked.push({ request, signal, answer: page => done({ rows: [], nextCursor: null, total: null, ...page }), fail });
    }) });
    return { list, asked };
}
/** A list on a plain array; `server` can be changed by the test */
function onArray(count: number) {
    const server = { rows: rows(0, count), reads: 0, fail: false };
    const list = new PagedList<Row>({ query: ask(), limit: 10, idOf: row => row.id, read: async request => {
        server.reads++;
        if (server.fail) throw new Error('No connection');
        const from = Number(request.cursor ?? 0), end = from + request.limit;
        return { rows: server.rows.slice(from, end), nextCursor: end < server.rows.length ? String(end) : null, total: server.rows.length };
    } });
    return { list, server };
}
const ids = (list: PagedList<Row>, from = 0, to = list.state().count) => Array.from({ length: to - from }, (_, i) => list.row(from + i)?.id);

test('an answer to an older question never replaces a newer one', async () => {
    const { list, asked } = byHand();
    list.start();
    list.ask(ask('', 'unread'));
    assert.equal(asked[0].signal.aborted, true);
    asked[1].answer({ rows: rows(50, 1) });
    await settle();
    asked[0].answer({ rows: rows(0, 3) });
    await settle();
    assert.deepEqual(ids(list), ['r50']);
});

test('typing asks once, after the wait, and the old rows stay until the answer is asked for', async () => {
    const { list, asked } = byHand({ searchWaitMs: 30 });
    list.start();
    asked[0].answer({ rows: rows(0, 2) });
    await settle();
    for (const text of ['r', 'ri', 'riy']) list.ask(ask(text), true);
    assert.equal(asked.length, 1);
    assert.equal(list.state().waiting, true);
    assert.equal(list.state().count, 2);
    await new Promise(done => setTimeout(done, 60));
    assert.deepEqual(asked.map(one => one.request.search), ['', 'riy']);
});

test('typing back to the shown question asks nothing', async () => {
    const { list, asked } = byHand({ searchWaitMs: 10 });
    list.start();
    asked[0].answer({ rows: rows(0, 2) });
    await settle();
    list.ask(ask('r'), true);
    list.ask(ask(''), true);
    await new Promise(done => setTimeout(done, 30));
    assert.equal(asked.length, 1);
    assert.equal(list.state().waiting, false);
});

test('far pages are dropped and come back, and the list keeps its length', async () => {
    const { list, server } = onArray(300);
    list.start();
    await settle();
    for (let at = 0; at < 290; at += 10) { list.want(at, at + 9); await settle(); }
    assert.equal(list.state().count, 300);
    assert.equal(list.state().ended, true);
    assert.ok(list.held <= 80, `${list.held} rows held`);
    assert.equal(list.row(0), undefined);
    const before = server.reads;
    list.want(0, 9);
    await settle();
    assert.equal(list.row(0)?.id, 'r0');
    assert.ok(server.reads > before);
    assert.equal(list.state().count, 300);
});

test('a page that left the screen before its answer is given up', async () => {
    const { list, server } = onArray(300);
    list.start();
    await settle();
    for (let at = 0; at < 200; at += 10) { list.want(at, at + 9); await settle(); }
    const reads = server.reads;
    list.want(0, 9); list.want(190, 199);
    await settle();
    assert.ok(server.reads > reads);
    assert.equal(list.row(0), undefined);
    assert.equal(list.row(190)?.id, 'r190');
});

test('a row that moved between two pages is shown once', async () => {
    const { list, asked } = byHand();
    list.start();
    asked[0].answer({ rows: rows(0, 3), nextCursor: 'a' });
    await settle();
    list.want(0, 2);
    asked[1].answer({ rows: rows(2, 3) });
    await settle();
    assert.deepEqual(ids(list), ['r0', 'r1', 'r2', 'r3', 'r4']);
});

test('new rows are counted and do not move the list; the button brings them in', async () => {
    const { list, server } = onArray(30);
    list.start();
    await settle();
    server.rows.unshift(...rows(100, 3));
    await list.check();
    assert.equal(list.state().fresh, 3);
    assert.equal(list.state().freshIsLeast, false);
    assert.equal(list.row(0)?.id, 'r0');
    list.showNew();
    assert.equal(list.row(0)?.id, 'r100');
    assert.equal(list.state().fresh, 0);
});

test('a check brings the number that match up to date; a server that does not count changes nothing', async () => {
    const { list, server } = onArray(30);
    list.start();
    await settle();
    server.rows = server.rows.slice(2);
    await list.check();
    assert.equal(list.state().total, 28);
    const other = byHand();
    other.list.start();
    other.asked[0].answer({ rows: rows(0, 2), total: 2 });
    await settle();
    const checked = other.list.check();
    other.asked[1].answer({ rows: rows(0, 2), total: null });
    await checked;
    assert.equal(other.list.state().total, 2);
});

test('more news than a page says "at least", and news during a check is not lost', async () => {
    const { list, server } = onArray(30);
    list.start();
    await settle();
    server.rows.unshift(...rows(100, 12));
    const reads = server.reads;
    await Promise.all([list.check(), list.check(), list.check()]);
    await settle();
    assert.equal(server.reads, reads + 2);
    assert.equal(list.state().fresh, 10);
    assert.equal(list.state().freshIsLeast, true);
});

test('known rows in another order are told as a change, not as new rows', () => {
    assert.deepEqual(compareTop(['c', 'a', 'b'], ['a', 'b', 'c']), { fresh: [], moved: true });
    assert.deepEqual(compareTop(['b', 'c', 'd'], ['a', 'b', 'c']), { fresh: [], moved: false });
    assert.deepEqual(compareTop(['x', 'a', 'y', 'b'], ['a', 'b']), { fresh: ['x', 'y'], moved: false });
    assert.deepEqual(compareTop(['x'], []), { fresh: ['x'], moved: false });
});

test('a failed first page is an error, a failed later page keeps the rows, and both can be tried again', async () => {
    const { list, server } = onArray(30);
    server.fail = true;
    list.start();
    await settle();
    assert.equal(list.state().phase, 'error');
    server.fail = false;
    list.retry();
    await settle();
    server.fail = true;
    list.want(0, 9);
    await settle();
    assert.equal(list.state().phase, 'ready');
    assert.equal(list.state().count, 10);
    assert.match(list.state().pageError!.message, /No connection/);
    const reads = server.reads;
    list.want(0, 9);
    await settle();
    assert.equal(server.reads, reads, 'scrolling must not repeat a failed page again and again');
    server.fail = false;
    list.retry();
    await settle();
    assert.equal(list.state().count, 20);
    assert.equal(list.state().pageError, undefined);
});

test('a server without the method is "unsupported" and never an empty list', async () => {
    const { list, asked } = byHand();
    list.start();
    asked[0].fail(new NotSupported('widgets.conversations', 'limit'));
    await settle();
    assert.equal(list.state().phase, 'unsupported');
    assert.match(list.state().error!.message, /does not support "limit"/);
});

test('a change shows at once and an error takes only that change back', async () => {
    const { list } = onArray(3);
    list.start();
    await settle();
    let refuse!: (error: Error) => void;
    const change = list.change(id => id === 'r1', row => ({ ...row, unread: 0 }), () => new Promise((_, fail) => { refuse = fail; }));
    assert.equal(list.row(1)?.unread, 0);
    list.put({ id: 'r1', version: 2, unread: 5 });
    assert.equal(list.row(1)?.unread, 0);
    refuse(new Error('No right'));
    await assert.rejects(change, /No right/);
    assert.equal(list.row(1)?.unread, 5, 'what arrived in between is still there');
});

test('rows the server refused go back, the others keep the change', async () => {
    const { list } = onArray(3);
    list.start();
    await settle();
    await list.change(() => true, row => ({ ...row, unread: 0 }), async () => ({ updated: 2, failed: [{ id: 'r1', reason: 'locked' }] }));
    assert.deepEqual([0, 1, 2].map(at => list.row(at)?.unread), [0, 2, 0]);
});

test('a late update cannot bring back an unread number', async () => {
    const { list } = onArray(3);
    list.start();
    await settle();
    list.put({ id: 'r0', version: 4, unread: 0 });
    list.put({ id: 'r0', version: 3, unread: 7 });
    assert.equal(list.row(0)?.unread, 0);
    // Confirmed by the server, and the copy from before the change arrives once more
    await list.change(id => id === 'r1', row => ({ ...row, unread: 0 }), async () => ({ updated: 1, failed: [] }));
    list.put({ id: 'r1', version: 1, unread: 2 });
    assert.equal(list.row(1)?.unread, 0);
    list.put({ id: 'r1', version: 3, unread: 1 });
    assert.equal(list.row(1)?.unread, 1, 'a real new message counts');
});

test('a message that arrives while a change is on its way wins over the confirmed change', async () => {
    const { list } = onArray(1);
    list.start();
    await settle();
    await list.change(() => true, row => ({ ...row, unread: 0 }), async () => { list.put({ id: 'r0', version: 9, unread: 1 }); return { updated: 1, failed: [] }; });
    assert.equal(list.row(0)?.unread, 1);
});

test('an archived row leaves at once, comes back on an error, and stays away when it was done', async () => {
    const { list, server } = onArray(3);
    list.start();
    await settle();
    await assert.rejects(list.change(id => id === 'r1', () => null, async () => { assert.deepEqual(ids(list), ['r0', 'r2']); throw new Error('x'); }));
    assert.deepEqual(ids(list), ['r0', 'r1', 'r2']);
    await list.change(id => id === 'r1', () => null, async () => ({ updated: 1, failed: [] }));
    assert.deepEqual(ids(list), ['r0', 'r2']);
    await list.check();
    assert.deepEqual(ids(list), ['r0', 'r2'], 'an old copy of the first page does not bring it back');
    server.rows[1] = { ...server.rows[1], version: 5 };
    await list.check();
    assert.deepEqual(ids(list), ['r0', 'r1', 'r2'], 'a newer copy does');
});

test('what belongs to the search stays when a newer copy of the row comes', async () => {
    const { list, asked } = byHand({ carry: (newer, read) => ({ ...newer, hit: read.hit }) });
    list.start();
    asked[0].answer({ rows: [{ id: 'a', version: 1, unread: 1, hit: 'plan' }] });
    await settle();
    list.put({ id: 'a', version: 2, unread: 3 });
    assert.deepEqual(list.row(0), { id: 'a', version: 2, unread: 3, hit: 'plan' });
});

test('stop ends every reading', async () => {
    const { list, asked } = byHand();
    list.start();
    list.stop();
    asked[0].answer({ rows: rows(0, 2) });
    await settle();
    assert.equal(list.state().phase, 'loading');
});

test('the order of filters does not make another question', () => {
    const a = { field: 'tags', op: 'in' as const, values: ['VIP'] }, b = { field: 'phone', op: 'filled' as const, value: true };
    assert.equal(queryKey({ ...ask(), filters: [a, b] }), queryKey({ ...ask(' '), filters: [b, a] }));
    assert.notEqual(queryKey({ ...ask(), filters: [a] }), queryKey({ ...ask(), filters: [b] }));
});

test('a deleted row leaves, a late answer does not bring it back, and a later one does', async () => {
    const { list, asked } = byHand();
    list.start();
    asked[0].answer({ rows: rows(0, 3), total: 3 });
    await settle();
    void list.check();
    list.drop(['r1']);
    assert.deepEqual(ids(list), ['r0', 'r2']);
    // This question went out before the row was deleted
    asked[1].answer({ rows: rows(0, 3), total: 3 });
    await settle();
    list.put({ id: 'r1', version: 9, unread: 0 });
    assert.deepEqual(ids(list), ['r0', 'r2']);
    // The server has it after all; what is there is never hidden
    list.start();
    asked[2].answer({ rows: rows(0, 3), total: 3 });
    await settle();
    assert.deepEqual([ids(list), list.row(1)?.version], [['r0', 'r1', 'r2'], 1]);
});

test('when every row that was read leaves the list, the rows behind them are read, or it ends', async () => {
    const { list, server } = onArray(25), gone = new Set(rows(0, 10).map(row => row.id));
    list.start();
    await settle();
    assert.equal(list.state().count, 10);
    await list.change(id => gone.has(id), () => null, async () => { server.rows = server.rows.slice(10); return { updated: 10, failed: [] }; });
    await settle();
    assert.deepEqual([ids(list)[0], list.state().count, list.state().total], ['r10', 10, 15]);
    server.rows = [];
    list.drop(rows(10, 10).map(row => row.id));
    await settle();
    assert.deepEqual([list.state().phase, list.state().count, list.state().ended], ['ready', 0, true], 'no row is waited for');
});

test('a page with nothing to draw is passed, and refused rows stay', async () => {
    const { list, server } = onArray(30);
    list.start();
    await settle();
    // The server still sends rows 0 to 19, which the list knows as gone, so its second page has none to draw either
    const result = await list.change(id => Number(id.slice(1)) < 20, () => null, async () => ({ updated: 8, failed: [{ id: 'r3', reason: 'busy' }, { id: 'r4', reason: 'busy' }] }));
    assert.equal(result.failed.length, 2);
    assert.deepEqual(ids(list), ['r3', 'r4']);
    list.drop(rows(10, 10).map(row => row.id));
    list.want(0, 1);
    server.reads = 0;
    await settle();
    await settle();
    assert.ok(list.state().count >= 2 && !list.state().pageError);
    list.want(0, list.state().count);
    await settle();
    assert.ok(ids(list).includes('r25'), 'the third page is reached');
});
