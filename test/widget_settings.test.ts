import assert from 'node:assert/strict';
import test from 'node:test';
import { alertStore, isQuiet, readAlerts, usualAlerts, type AlertSettings } from '../src/features/website-widget/alerts/alertSettings.ts';
import { AlertWatch, dayText, type Alert, type AlertHost } from '../src/features/website-widget/alerts/alertWatch.ts';
import { createCepSource, type CepCall } from '../src/features/website-widget/data/cepSource.ts';
import { createSampleSource } from '../src/features/website-widget/data/sampleSource.ts';
import { NotSupported, type WidgetEvent } from '../src/features/website-widget/data/source.ts';
import { exportName, findPeople } from '../src/features/website-widget/pages/settings/findPeople.ts';
import { LIMITS, changes, readNumber, readSettings, zoneChoices, zoneName } from '../src/features/website-widget/pages/settings/settingsShape.ts';
import type { Fields } from '../src/features/website-widget/server/widgetConfig.ts';
import { WidgetServer } from '../src/features/website-widget/server/widgetServer.ts';

const refuse = (code: number, message: string, data?: unknown) => Object.assign(new Error(message), { code, data, status: 200 });
const FULL: Fields = {
    id: 'w-1', project_id: 'p1', status: 'active', unknown_key: { kept: true }, identity: { name: 'Shop' }, retention: { retention_days: 90, later: 1 }, keep_form_attempts: false,
    limits: { org_daily_messages: 5000, message_max_chars: 20000, form_steps_per_visitor_per_hour: 120 }, analytics: { level: 'live', keep_days: 100, max_pages_per_day: 50 },
};
interface Row { id: string; project_id: string; version: number; config: Fields; pictures: string[]; updated_at: number }
/** `drops`: an older server that leaves a key out without a word */
function fakeServer(config = FULL, drops: string[] = []) {
    const rows: Row[] = [{ id: 'w-1', project_id: 'p1', version: 3, config: structuredClone(config), pictures: [], updated_at: 1 }], calls: { method: string; params: Fields }[] = [];
    const call = async (method: string, params: Fields = {}) => {
        calls.push({ method, params: structuredClone(params) });
        if (method === 'widgets.list') return structuredClone({ widgets: rows });
        if (method === 'widgets.delete') { const at = rows.findIndex(row => row.id === params.widget_id); if (at >= 0) rows.splice(at, 1); return { deleted: at >= 0 }; }
        const { config: next, version } = params as { config: Fields; version: number }, found = rows.find(row => row.id === next.id);
        if (version !== (found?.version ?? 0)) throw refuse(-32005, 'changed', { type: 'widget_changed' });
        const kept = Object.fromEntries(Object.entries(structuredClone(next)).filter(([key]) => !drops.includes(key)));
        const row = { id: String(next.id), project_id: 'p1', version: version + 1, config: kept, pictures: [], updated_at: 2 };
        if (found) Object.assign(found, row); else rows.push(row);
        return structuredClone({ widget: row });
    };
    return { call: call as unknown as CepCall, calls, rows };
}
const opened = async (fake: ReturnType<typeof fakeServer>) => { const server = new WidgetServer(fake.call); await server.open({}); return server; };

test('a setting is written on the version that was read, and nothing else in the configuration changes', async () => {
    const fake = fakeServer(), server = await opened(fake);
    assert.equal(await server.saveSetting(changes.keepDays(30)), true);
    assert.equal(await server.saveSetting(changes.limit('org_daily_messages', 100)), true);
    assert.equal(await server.saveSetting(changes.zone('Asia/Dubai')), true);
    assert.equal(await server.saveSetting(changes.keepUnsent(true)), true);
    assert.equal(await server.saveSetting(changes.paused(true)), true);
    assert.deepEqual(fake.calls.filter(one => one.method === 'widgets.upsert').map(one => one.params.version), [3, 4, 5, 6, 7]);
    assert.deepEqual(fake.rows[0].config, {
        ...FULL, status: 'paused', keep_form_attempts: true, retention: { retention_days: 30, later: 1 }, limits: { ...FULL.limits as Fields, org_daily_messages: 100 },
        analytics: { ...FULL.analytics as Fields, time_zone: 'Asia/Dubai' },
    });
});

test('somebody else changed another setting: both stay. The same one: theirs stays and it is said', async () => {
    const fake = fakeServer(), mine = await opened(fake), theirs = await opened(fake);
    await theirs.saveSetting(changes.keepUnsent(true));
    assert.equal(await mine.saveSetting(changes.keepDays(30)), false, 'the draft of this computer does not stand on the newest version any more');
    assert.deepEqual([fake.rows[0].config.keep_form_attempts, (fake.rows[0].config.retention as Fields).retention_days], [true, 30]);
    assert.equal(readSettings(mine.state().newer!.config).keepDays, 30, 'the page shows what holds');

    const late = await opened(fake);
    await theirs.open({});
    await theirs.saveSetting(changes.keepDays(400));
    await assert.rejects(late.saveSetting(changes.keepDays(7)), /Somebody else changed this setting/);
    assert.equal((fake.rows[0].config.retention as Fields).retention_days, 400);
    assert.equal(readSettings(late.state().newer!.config).keepDays, 400);
    assert.equal(late.state().saving, false);
    assert.equal(await late.saveSetting(changes.keepDays(7)), false, 'after they have seen it, their own choice counts');
    assert.equal((fake.rows[0].config.retention as Fields).retention_days, 7);
});

test('a server that leaves the setting out is not called "saved"', async () => {
    const server = await opened(fakeServer(FULL, ['keep_form_attempts']));
    await assert.rejects(server.saveSetting(changes.keepUnsent(true)), /cannot keep this setting/);
    assert.equal(readSettings(server.state().widget!.config).keepUnsent, undefined, 'and the page has no row for it');
});

test('deleting the widget leaves no widget here, and a save makes it again with its id', async () => {
    const fake = fakeServer(), server = await opened(fake);
    await server.deleteWidget();
    assert.deepEqual([server.state().phase, server.state().widget, fake.rows.length], ['empty', null, 0]);
    await assert.rejects(server.deleteWidget(), /no widget/);
    assert.equal((await server.save({ config: FULL, pictures: [], readPictures: async () => ({}) }))?.id, 'w-1');
    assert.deepEqual([server.state().phase, fake.rows.length], ['ready', 1]);
});

test('settings: the zone follows the order of the server, and a missing key is no row', () => {
    const office = { behavior: { ai: { policy: { officeHoursTimezone: 'Asia/Dubai' } } } };
    assert.equal(readSettings({}).zone, 'UTC');
    assert.equal(readSettings(office).zone, 'Asia/Dubai');
    assert.equal(readSettings({ ...office, analytics: { time_zone: 'Asia/Kolkata' } }).zone, 'Asia/Kolkata');
    assert.deepEqual(readSettings({}).limits, {});
    assert.equal(readSettings({}).keepDays, undefined);
    assert.deepEqual(Object.keys(readSettings(FULL).limits), ['org_daily_messages', 'message_max_chars']);
});

test('numbers as people write them, and the list of zones', () => {
    assert.deepEqual(['5000', ' 5,000 ', '1 000 000', '10,00,000'].map(text => readNumber(text, 1_000_000)), [5000, 5000, 1_000_000, 1_000_000]);
    assert.deepEqual(['', '0', '-3', '2.5', '9e3', 'ten', '1000001'].map(text => readNumber(text, 1_000_000)), Array(7).fill(null));
    assert.equal(LIMITS.find(one => one.id === 'message_max_chars')!.most, 40_000, 'the most that the server takes');
    const zones = zoneChoices('Asia/Kolkata', ['Asia/Calcutta', 'Europe/London', 'America/Argentina/Buenos_Aires'], new Date(Date.UTC(2026, 11, 26)));
    assert.deepEqual(zones.map(one => one.value), ['Asia/Kolkata', 'UTC', 'Asia/Calcutta', 'Europe/London', 'America/Argentina/Buenos_Aires']);
    assert.match(zones[0].description!, /India/);
    assert.equal(zoneName('America/Argentina/Buenos_Aires'), 'Buenos Aires, Argentina');
    assert.equal(zoneChoices('Mars/Base', []).length, 2, 'a zone that the system does not know is shown all the same');
});

test('people: one row for a visitor, a hit in a message comes last, and a lead without its chat is marked', async () => {
    const chat = (id: string, name: string | null, more = {}) => ({ session_id: `s-${id}`, visitor_id: id, visitor_name: name, visitor_phone: null, visitor_email: null, last_activity_at: 5, ...more });
    const lead = (id: string, session_id: string | null) => ({ id: `l-${id}`, visitor_id: id, name: 'Neha', phone: '+91 98', email: null, session_id, last_activity_at: 9 });
    const asked: string[] = [];
    const source = {
        chats: async ({ view }: { view: string }) => { asked.push(view); return { rows: view === 'all' ? [chat('v2', 'Imran', { last_activity_at: 50, match: { field: 'text', text: 'call Neha', ranges: [] } }), chat('v1', 'Neha')] : view === 'blocked' ? [chat('v4', 'Neha B')] : [], nextCursor: null, total: 1 }; },
        leads: async () => ({ rows: [lead('v1', 's-v1'), lead('v3', null)], nextCursor: null, total: 2 }),
    } as unknown as Parameters<typeof findPeople>[0];
    const { people, more } = await findPeople(source, 'neha', new AbortController().signal);
    assert.deepEqual(asked, ['all', 'archived', 'blocked']);
    assert.equal(more, false);
    assert.deepEqual(people.map(one => [one.visitorId, one.inMessage, one.onlyLead]), [['v1', false, false], ['v3', false, true], ['v4', false, false], ['v2', true, false]]);
    assert.deepEqual(people[0].contact, ['+91 98']);
    assert.equal(exportName(' Neha / K:1 ', '2026-12-26'), 'visitor-Neha-K-1-2026-12-26.json');
});

test('export and delete: the methods of the server, nothing there, and an answer that says nothing', async () => {
    const calls: unknown[] = [];
    const source = (answer: unknown) => createCepSource((async (method: string, params: unknown) => { calls.push([method, params]); return answer; }) as CepCall);
    assert.deepEqual(await source({ bundle: { visitor: 1 } }).exportVisitor('v1'), { visitor: 1 });
    assert.equal(await source({ bundle: null }).exportVisitor('v1'), null);
    assert.equal(await source({ deleted: false }).deleteVisitor('v1'), false);
    assert.deepEqual(calls[0], ['widgets.visitor_export', { visitor_id: 'v1' }]);
    assert.deepEqual(calls[2], ['widgets.visitor_delete', { visitor_id: 'v1' }]);
    await assert.rejects(source({}).deleteVisitor('v1'), NotSupported);
    const sample = createSampleSource({ size: 40 }), id = (await sample.chat('chat-3')).visitor_id;
    assert.equal(await sample.deleteVisitor(id), true);
    await assert.rejects(sample.lead('lead-3'));
    assert.equal(await sample.deleteVisitor(id), false);
});

test('alert settings: broken ones get the usual values, a viewer is not called, and quiet time goes over midnight', () => {
    assert.deepEqual(readAlerts({ tell: { mine: false, lead: 'no' }, sound: 'loud', quiet: '1-2', text: true }), { ...usualAlerts(), tell: { ...usualAlerts().tell, mine: false }, text: true });
    assert.equal(Object.values(usualAlerts(true).tell).some(Boolean), false);
    assert.deepEqual([20, 21, 0, 8, 9, 15].map(hour => isQuiet('21-9', hour)), [false, true, true, true, false, false]);
    assert.equal(isQuiet('none', 3), false);
    // No storage in Node: it holds for this run and says so
    assert.equal(alertStore.get('u1'), null);
    assert.equal(alertStore.set('u1', usualAlerts()), false);
    alertStore.begin('u1', true);
    assert.equal(alertStore.get('u1')!.tell.waiting, true, 'a second visit does not change what was chosen');
});

const CHATS: Record<string, { assignee_user_id: string | null; visitor_name: string }> = { mine: { assignee_user_id: 'me', visitor_name: 'Neha' }, hers: { assignee_user_id: 'asha', visitor_name: 'Imran' }, other: { assignee_user_id: 'me', visitor_name: 'Ravi' } };
function watching(over: Partial<AlertSettings> = {}, at = new Date(2026, 11, 26, 14, 0), more: Partial<AlertHost> = {}) {
    const shown: Alert[][] = [], state = { waiting: [] as string[], due: [] as { id: string; stage: string; owner_user_id: string | null }[], told: null as { day: string; ids: string[] } | null, cleared: 0 };
    const row = (id: string) => ({ session_id: id, visitor_id: id, visitor_phone: null, visitor_email: null, muted_until: null, last_message: { text: 'How much\nis it?' }, visitor_name: 'Someone', ...CHATS[id] });
    const host = {
        source: {
            events: async () => ({ events: [], cursor: 0, reset: false }), chat: async (id: string) => row(id), lead: async () => ({ lead: { visitor_id: 'v', name: 'Meera' }, notes: [] }),
            chats: async () => ({ rows: state.waiting.slice(0, 1).map(row), nextCursor: null, total: state.waiting.length }),
            leads: async () => ({ rows: state.due.map(lead => ({ visitor_id: lead.id, name: 'Meera', ...lead })), nextCursor: null, total: state.due.length }),
        },
        me: 'me', settings: () => ({ ...usualAlerts(), ...over }), now: () => at, inboxInSight: () => false, show: (alerts: Alert[]) => { shown.push(alerts); }, nobodyWaits: () => { state.cleared++; },
        told: { read: () => state.told, write: (told: { day: string; ids: string[] }) => { state.told = told; } }, ...more,
    } as unknown as AlertHost;
    return { watch: new AlertWatch(host), shown, state };
}
const event = (kind: string, session_id: string | null, more = {}): WidgetEvent => ({ seq: 1, kind, at_ms: 1, session_id, ...more });

test('alerts: messages of own chats only, one alert for several, and no words unless they are wanted', async () => {
    const { watch, shown } = watching();
    await watch.hear([event('visitor.message', 'mine'), event('visitor.message', 'mine'), event('visitor.message', 'hers')]);
    assert.deepEqual(shown, [[{ kind: 'mine', title: 'New message', place: { to: 'chat', id: 'mine' } }]]);
    await watch.hear([event('visitor.message', 'mine'), event('visitor.message', 'other')]);
    assert.deepEqual(shown[1], [{ kind: 'mine', title: 'New messages in 2 chats', place: { to: 'inbox' } }]);
    await watch.hear([event('visitor.message', 'hers'), event('ai.replied', 'mine')]);
    assert.equal(shown.length, 2);
    const loud = watching({ text: true });
    await loud.watch.hear([event('visitor.message', 'mine'), event('lead.created', 'x', { lead_id: 'l1' })]);
    assert.deepEqual(loud.shown[0].map(one => [one.title, one.text]), [['New message', 'Neha: How much is it?'], ['New lead', 'Meera']]);
    const seen = watching({}, undefined, { inboxInSight: () => true });
    await seen.watch.hear([event('visitor.message', 'mine')]);
    assert.equal(seen.shown.length, 0, 'the Inbox shows it already');
});

test('alerts: a new chat begins with the first message, not with opening the window', async () => {
    const { watch, shown } = watching({ tell: { ...usualAlerts().tell, newChat: true } });
    await watch.hear([event('visitor.started', 'n1')]);
    assert.equal(shown.length, 0);
    await watch.hear([event('visitor.message', 'n1')]);
    assert.deepEqual(shown[0].map(one => one.kind), ['newChat']);
});

test('alerts: who waits comes through the quiet time, and goes when somebody takes the chat', async () => {
    const night = watching({}, new Date(2026, 11, 26, 23, 0));
    night.state.waiting = ['a', 'b'];
    await night.watch.hear([event('visitor.message', 'mine'), event('handoff.requested', 'a'), event('lead.created', 'x', { lead_id: 'l1' })]);
    assert.deepEqual(night.shown, [[{ kind: 'waiting', title: '2 visitors wait for a person', place: { to: 'waiting', first: 'a' } }]]);
    night.state.waiting = ['b'];
    await night.watch.hear([event('conversation.claimed', 'a')]);
    assert.equal(night.shown.length, 1, 'taking one chat does not ring for the other');
    night.state.waiting = [];
    await night.watch.hear([event('conversation.claimed', 'b')]);
    assert.equal(night.state.cleared, 1);
    const off = watching({ notice: false, sound: 'none' });
    off.state.waiting = ['a'];
    await off.watch.askWaiting();
    assert.equal(off.shown.length, 0);
});

test('alerts: a follow-up is told once on its day, for me or nobody, and not when it is done', async () => {
    const { watch, shown, state } = watching();
    state.due = [{ id: 'l1', stage: 'new', owner_user_id: null }, { id: 'l2', stage: 'lost', owner_user_id: 'me' }, { id: 'l3', stage: 'new', owner_user_id: 'asha' }];
    await watch.askFollowUps();
    await watch.askFollowUps();
    assert.deepEqual(shown, [[{ kind: 'followUp', title: 'A follow-up is due today', place: { to: 'lead', id: 'l1' } }]]);
    assert.deepEqual(state.told, { day: '2026-12-26', ids: ['l1'] });
    state.told = { day: '2026-12-25', ids: ['l1'] };
    await watch.askFollowUps();
    assert.equal(shown.length, 2, 'another day begins anew');
    assert.equal(dayText(new Date(2027, 0, 5)), '2027-01-05');
});

test('alerts: what happened before the start is not told, lost news are not told, and an older server ends it', async () => {
    const answers = [{ events: [event('visitor.message', 'mine')], cursor: 5, reset: false }, { events: [event('visitor.message', 'mine')], cursor: 9, reset: true }, { events: [event('visitor.message', 'mine')], cursor: 10, reset: false }], asked: unknown[] = [];
    const { watch, shown } = watching({}, undefined, { wait: (_ms, signal) => new Promise(done => signal.addEventListener('abort', () => done())) });
    (watch as unknown as { host: { source: { events: unknown } } }).host.source.events = async (after: number, wait: number) => { asked.push([after, wait]); const next = answers.shift(); if (!next) throw new NotSupported('widgets.events'); return next; };
    watch.start();
    await new Promise(done => setTimeout(done, 20));
    watch.stop();
    assert.deepEqual(asked, [[0, 0], [5, 25_000], [9, 25_000], [10, 25_000]]);
    assert.equal(shown.length, 1);
});
