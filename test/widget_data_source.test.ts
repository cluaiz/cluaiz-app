import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCepSource, type CepCall } from '../src/features/website-widget/data/cepSource.ts';
import type { ChatView } from '../src/features/website-widget/data/chatRecords.ts';
import type { LeadView } from '../src/features/website-widget/data/leadRecords.ts';
import type { PageRequest } from '../src/features/website-widget/data/page.ts';
import { createSampleSource } from '../src/features/website-widget/data/sampleSource.ts';
import { NotSupported, isNotThere } from '../src/features/website-widget/data/source.ts';
import { previewAsked, sampleShown } from '../src/features/website-widget/data/widgetSource.ts';

const request = <View extends string = ChatView>(more: Partial<PageRequest<View>> = {}): PageRequest<View> => ({ view: 'all' as View, filters: [], search: '', sort: null, cursor: null, limit: 100, ...more });
const leads = (more: Partial<PageRequest<LeadView>> = {}) => request<LeadView>(more);
const refuse = (code: number, message: string): CepCall => async () => { throw Object.assign(new Error(message), { code }); };
const answer = (value: unknown, asked: unknown[] = []): CepCall => async <T>(method: string, params?: object) => { asked.push([method, params]); return value as T; };
const missing = (method: string, parameter?: string) => (error: unknown) => {
    assert.ok(error instanceof NotSupported);
    assert.deepEqual([error.method, error.parameter], [method, parameter]);
    return true;
};

test('a missing method and an unknown parameter say so', async () => {
    await assert.rejects(createCepSource(refuse(-32601, 'Method not found')).leads(leads()), missing('widgets.leads'));
    await assert.rejects(createCepSource(refuse(-32007, 'Not implemented')).report({ from: '', to: '', time_zone: '' }), missing('widgets.report'));
    await assert.rejects(createCepSource(refuse(-32602, 'Invalid params: unknown field `search`, expected `org_id`')).chats(request({ search: 'a' })), missing('widgets.conversations', 'search'));
});

test('other errors stay what they are', async () => {
    await assert.rejects(createCepSource(refuse(-32002, 'Viewers cannot reply')).reply('s', 'a', 'c'), (error: Error & { code?: number }) => error.code === -32002 && !(error instanceof NotSupported));
    await assert.rejects(createCepSource(refuse(-32602, 'Invalid params: limit is too large')).chats(request()), (error: Error) => !(error instanceof NotSupported));
});

test('an older server that answers without a cursor or a version is not taken for a full list', async () => {
    await assert.rejects(createCepSource(answer({ conversations: [] })).chats(request()), missing('widgets.conversations', 'next_cursor'));
    await assert.rejects(createCepSource(answer({ leads: [{ id: 'a' }], next_cursor: null })).leads(leads()), missing('widgets.leads', 'version'));
    await assert.rejects(createCepSource(answer({ next_cursor: null })).leads(leads()), missing('widgets.leads', 'leads'));
});

test('only what was chosen is sent, and an unknown total stays unknown', async () => {
    const asked: unknown[] = [];
    const page = await createCepSource(answer({ conversations: [{ session_id: 's', version: 1 }], next_cursor: 'n', total: null }, asked)).chats(request());
    assert.deepEqual(asked, [['widgets.conversations', { limit: 100 }]]);
    assert.deepEqual([page.rows.length, page.nextCursor, page.total], [1, 'n', null]);
    await createCepSource(answer({ conversations: [], next_cursor: null }, asked)).chats(request({ view: 'mine', search: ' a ', cursor: 'n' }));
    assert.deepEqual(asked[1], ['widgets.conversations', { view: 'mine', search: 'a', cursor: 'n', limit: 100 }]);
});

test('an action that was done is not reported as failed when the answer is thin', async () => {
    assert.equal(await createCepSource(answer({ conversation: { session_id: 's' } })).claim('s'), null);
    const asked: unknown[] = [];
    await createCepSource(answer({}, asked)).reply('s', 'hello', 'one');
    assert.deepEqual(asked[0], ['widgets.reply', { session_id: 's', content: 'hello', client_message_id: 'one' }]);
});

test('sample records need a development build and the word in the address', () => {
    assert.equal(previewAsked('?widget-sample=1', true), true);
    assert.equal(previewAsked('?widget-sample=1', false), false);
    assert.equal(previewAsked('?widget-sample=0', true), false);
    assert.equal(previewAsked('', true), false);
    assert.equal(createCepSource(answer({})).sample, false);
});

test('the sample button tells every open page and starts switched off', () => {
    let told = 0; const stop = sampleShown.subscribe(() => { told += 1; });
    assert.equal(sampleShown.get(), false);
    sampleShown.set(true); assert.equal(sampleShown.get(), true);
    stop(); sampleShown.set(false); assert.equal(told, 1);
});

const sample = createSampleSource();
test('100,000 sample leads: pages follow each other without a gap or a double', async () => {
    const seen = new Set<string>();
    let cursor: string | null = null, total: number | null = 0;
    do {
        const page: Awaited<ReturnType<typeof sample.leads>> = await sample.leads(leads({ cursor, limit: 500 }));
        for (const row of page.rows) seen.add(row.id);
        cursor = page.nextCursor; total = page.total;
    } while (cursor);
    assert.deepEqual([seen.size, total], [100_000, 100_000]);
});

test('filter, search and sort of the sample are real', async () => {
    const flat = await sample.leads(leads({ form_id: 'form-visit', filters: [{ field: 'answers.flat', op: 'in', values: ['2BHK'] }, { field: 'answers.loan', op: 'is', value: true }] }));
    assert.ok(flat.total! > 1000 && flat.rows.every(row => row.answers.some(one => one.value === '2BHK') && row.answers.some(one => one.value === true)));
    const hindi = await sample.chats(request({ search: 'सुनीता' }));
    assert.ok(hindi.total! > 100 && hindi.rows.every(row => row.visitor_name!.includes('सुनीता')));
    const day = await sample.leads(leads({ sort: { field: 'answers.day', dir: 'asc' }, filters: [{ field: 'answers.day', op: 'range', from: '2026-12-27', to: '2026-12-28' }] }));
    const days = day.rows.map(row => String(row.answers.find(one => one.field_id === 'day')!.value));
    assert.deepEqual(days, [...days].sort());
    assert.ok(days.every(one => one >= '2026-12-27' && one <= '2026-12-28'));
    for (const dir of ['asc', 'desc'] as const) {
        const first = await sample.leads(leads({ sort: { field: 'name', dir } }));
        assert.ok(first.rows.every(row => row.name), 'empty names are last');
    }
});

test('a view and its count say the same', async () => {
    const { view } = await sample.chatCounts({ view: 'all', filters: [], search: '' }, ['view']);
    for (const name of ['all', 'unread', 'needs_person', 'archived'] as const) assert.equal((await sample.chats(request({ view: name }))).total, view![name]);
});

test('an abandoned question ends', async () => {
    const stop = new AbortController(), asked = createSampleSource().leads(leads({ search: 'zoya' }), stop.signal);
    stop.abort();
    await assert.rejects(asked, { name: 'AbortError' });
});

test('changes of the sample raise the version, and a second try does not send twice', async () => {
    const source = createSampleSource({ size: 200 });
    const before = await source.chat('chat-1');
    await source.updateChats({ ids: ['chat-1'] }, { pinned: true, read: true, add_tags: ['VIP'] });
    const row = await source.chat('chat-1');
    assert.deepEqual([row.version, row.unread_operator_count, row.tags.includes('VIP'), row.pinned_at !== null], [before.version + 1, 0, true, true]);
    const free = (await source.chats(request({ view: 'ai' }))).rows[0].session_id;
    await assert.rejects(source.reply(free, 'a', 'c1'), /Take over/);
    await source.claim(free);
    await source.reply(free, 'hello', 'c1');
    await source.reply(free, 'hello', 'c1');
    assert.equal((await source.messages(free, {})).messages.filter(message => message.text === 'hello').length, 1);
    const all = await source.updateLeads({ matching: { view: 'all' }, except: ['lead-0'] }, { add_tags: ['x'] });
    assert.equal(all.updated, 199);
    assert.equal((await source.updateLeads({ ids: ['lead-1'] }, { stage: 'lost' }, 1)).failed.length, 1, 'an old version is refused');
});

test('deleting names the chats or the filter with the ones taken off, and says what is left', async () => {
    const asked: [string, object | undefined, number | undefined][] = [];
    const answers: unknown[] = [{ deleted: 2, failed: [{ id: 'c', reason: 'It is being answered.' }] }, { ok: true }, { methods: [{ name: 'widgets.update' }] }, { methods: [{ name: 'widgets.conversations_delete' }] }];
    const source = createCepSource((async (method: string, params?: object, options?: { timeoutMs?: number }) => { asked.push([method, params, options?.timeoutMs]); return answers.shift(); }) as CepCall);
    const target = { matching: { view: 'needs_person', filters: [{ field: 'tags', op: 'in' as const, values: ['VIP'] }], search: 'pune' }, except: ['chat-7'] };
    assert.deepEqual(await source.deleteChats(target), { deleted: 2, failed: [{ id: 'c', reason: 'It is being answered.' }] });
    assert.deepEqual(asked[0].slice(0, 2), ['widgets.conversations_delete', { target }]);
    assert.ok(asked[0][2]! > 60_000, 'many chats take longer than a usual question');
    assert.ok(asked[0][2]! >= 100_000 / 72 * 1000, 'and 100,000 are waited for, at the slowest speed that was measured: 72 a second');
    await assert.rejects(source.deleteChats({ ids: ['a'] }), (error: Error) => !(error instanceof NotSupported), 'an answer that says nothing is no success, and not an older server');
    assert.deepEqual([await source.canDeleteChats(), await source.canDeleteChats()], [false, true]);
});

test('the question for news waits longer than the server holds it', async () => {
    const limits: (number | undefined)[] = [];
    const source = createCepSource((async (_method: string, _params: object, options?: { timeoutMs?: number }) => { limits.push(options?.timeoutMs); return { events: [], cursor: 7, reset: true }; }) as CepCall);
    assert.deepEqual(await source.events(3, 25_000), { events: [], cursor: 7, reset: true });
    assert.ok(limits[0]! > 25_000, 'else a quiet server looks like a lost connection');
});

test('an older server and a refusal of the server are told apart when chats are to be deleted', async () => {
    const refuse = (error: object) => createCepSource((async () => { throw error; }) as CepCall).deleteChats({ ids: ['a'] });
    await assert.rejects(refuse({ code: -32601, message: 'unknown method' }), NotSupported);
    const denied = { code: -32002, message: 'org_admin' };
    await assert.rejects(refuse(denied), (error: unknown) => error === denied);
    assert.deepEqual([isNotThere({ code: -32004 }), isNotThere(denied), isNotThere(null)], [true, false, false]);
});

test('the sample deletes what matches and leaves the ones taken off, the others and the leads', async () => {
    const source = createSampleSource({ size: 3000 }), ask = { view: 'needs_person' as const, filters: [{ field: 'tags', op: 'in' as const, values: ['VIP'] }], search: '', sort: null };
    const before = await source.chats({ ...ask, cursor: null, limit: 500 }), all = await source.chatCounts({ view: 'all', filters: [], search: '' }, ['view']), keep = before.rows.slice(0, 2).map(row => row.session_id);
    const { sort: _sort, ...matching } = ask, answer = await source.deleteChats({ matching, except: keep });
    assert.deepEqual(answer, { deleted: before.total! - 2, failed: [] });
    assert.deepEqual((await source.chats({ ...ask, cursor: null, limit: 500 })).rows.map(row => row.session_id), keep);
    assert.equal((await source.chatCounts({ view: 'all', filters: [], search: '' }, ['view'])).view!.all, all.view!.all - answer.deleted);
    const gone = before.rows[2];
    await assert.rejects(source.chat(gone.session_id), isNotThere);
    assert.ok((await source.lead(gone.session_id.replace('chat', 'lead'))).lead);
    assert.deepEqual(await source.deleteChats({ ids: [gone.session_id, keep[0]] }), { deleted: 1, failed: [{ id: gone.session_id, reason: 'It is not there any more.' }] });
});
