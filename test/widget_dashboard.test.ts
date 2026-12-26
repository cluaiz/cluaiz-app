import assert from 'node:assert/strict';
import test from 'node:test';
import { cardPlaceAt, moveCard } from '../packages/ui/src/display/cardOrder.ts';
import { deviceName, placeName, readAnalytics, readAnalyticsAnswer, USUAL_ANALYTICS, type AnalyticsRequest } from '../src/features/website-widget/data/analyticsRecords.ts';
import { createCepSource, type CepCall } from '../src/features/website-widget/data/cepSource.ts';
import { sampleAnalytics } from '../src/features/website-widget/data/sampleAnalytics.ts';
import { createSampleSource } from '../src/features/website-widget/data/sampleSource.ts';
import { SAMPLE_NOW } from '../src/features/website-widget/data/sampleRows.ts';
import { NotSupported, type WidgetSource } from '../src/features/website-widget/data/source.ts';
import { attention, shownPages } from '../src/features/website-widget/pages/analytics/analyticsText.ts';
import { compareText, durationText, isWhole, missingText, numberText } from '../src/features/website-widget/pages/reports/blockText.ts';
import { MEASURES, groupName, measureOf, placed, type Target } from '../src/features/website-widget/pages/reports/measures.ts';
import { NotCounted, NotKept, Reader, inSteps, readBlock } from '../src/features/website-widget/pages/reports/reader.ts';
import { fileRows } from '../src/features/website-widget/pages/reports/reportFile.ts';
import { MOST_BLOCKS, daysOf, makeBlock, readReport, spanOf, startingReports } from '../src/features/website-widget/pages/reports/reportShape.ts';
import { copyReport, freeName, readBook, writeBook } from '../src/features/website-widget/pages/reports/reportStore.ts';
import { LISTS, readLayout, usualLayout, writeLayout } from '../src/features/website-widget/pages/overview/overviewCards.ts';
import { setupTodo } from '../src/features/website-widget/pages/overview/overviewText.ts';
import { WidgetServer } from '../src/features/website-widget/server/widgetServer.ts';

const DAYS = { from: '2026-12-01', to: '2026-12-07' }, HOUR = 3_600_000;
/** A source with only the answers a test needs; every other question fails the test */
const only = (parts: Partial<WidgetSource>) => new Proxy(parts, { get: (own, name) => { if (name in own) return own[name as keyof WidgetSource]; throw new Error(`Not expected: ${String(name)}`); } }) as WidgetSource;

test('a card moves to the place it is dropped, and nowhere else', () => {
    const cards = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    assert.deepEqual(moveCard(cards, 'a', 3).map(one => one.id), ['b', 'c', 'a']);
    assert.deepEqual(moveCard(cards, 'c', 0).map(one => one.id), ['c', 'a', 'b']);
    assert.deepEqual(moveCard(cards, 'b', 1).map(one => one.id), ['a', 'b', 'c']);
    // Two halves beside each other, and a full one below; the first one is carried
    const box = (left: number, top: number, right: number) => ({ left, top, right, bottom: top + 100 }), boxes = [box(0, 0, 100), box(110, 0, 210), box(0, 110, 210)], at = (x: number, y: number) => cardPlaceAt(boxes, [false, false, true], x, y, 0);
    assert.deepEqual([at(200, 50), at(20, 200), at(120, 50), at(50, 50)], [{ over: 1, after: true, index: 1 }, { over: 2, after: true, index: 2 }, null, null]);
});

test('a report from outside is checked, and every problem is named', () => {
    const { report, problems } = readReport({ name: ' Mine ', blocks: [{ measure: 'leads', split: 'time' }, { measure: 'gold' }, { measure: 'won', split: 'hour' }, { measure: 'chats', split: 'hour', form: 'number' }, 'x', { id: 'a', measure: 'chats', compare: true }, { id: 'a', measure: 'waiting_now', compare: true }] });
    assert.equal(report?.name, 'Mine');
    assert.deepEqual(report.span, { kind: 'days', days: 30 });
    assert.deepEqual(report.blocks.map(({ measure, split, form, compare }) => [measure, split, form, compare]), [['leads', 'time', 'line', false], ['chats', 'none', 'number', true], ['waiting_now', 'none', 'number', false]]);
    assert.equal(new Set(report.blocks.map(one => one.id)).size, 3, 'two blocks never share an id');
    assert.deepEqual(problems.map(text => text.split(':')[0]), ['blocks[1].measure', 'blocks[2].split', 'blocks[3].form', 'blocks[4]']);
    for (const wrong of [null, [], { name: 'x' }, { blocks: [], span: { kind: 'days', days: 0 } }, { blocks: [], span: { kind: 'dates', from: '2026-02-01', to: '2026-01-01' } }, { blocks: [], span: { kind: 'month', month: '2026-13' } }]) assert.equal(readReport(wrong).report, null);
    assert.equal(readReport({ blocks: Array.from({ length: MOST_BLOCKS + 5 }, () => ({ measure: 'chats' })) }).report?.blocks.length, MOST_BLOCKS);
});

test('the reports of the start and the usual cards are valid in their own form', () => {
    for (const report of startingReports()) assert.deepEqual(readReport(JSON.parse(JSON.stringify(report))), { report, problems: [] });
    const layout = usualLayout();
    assert.deepEqual(readLayout(writeLayout(layout)), layout);
});

test('reports are kept, and one that this App cannot read is not lost', () => {
    const newer = { id: 'n', name: 'Newer', blocks: [{ measure: 'moon' }] }, book = readBook(JSON.stringify({ version: 1, reports: [startingReports()[0], newer] }));
    assert.deepEqual([book.reports.length, book.others], [1, [newer]]);
    assert.deepEqual(readBook(writeBook(book)).others, [newer]);
    assert.equal(readBook('{broken').reports.length, startingReports().length);
    assert.equal(readBook('{"reports":[]}').reports.length, 0, 'somebody who deleted all reports does not get them back');
    assert.equal(freeName('Sales', book.reports), 'Sales 2');
    const copy = copyReport(book.reports[0], book.reports);
    assert.ok(copy.id !== book.reports[0].id && copy.blocks.every(one => !book.reports[0].blocks.some(old => old.id === one.id)));
});

test('the cards of the Overview: an unknown one goes, an emptied page stays empty', () => {
    assert.deepEqual(readLayout('{"cards":[]}').cards, []);
    assert.equal(readLayout('nonsense').cards.length, usualLayout().cards.length);
    const { cards, span } = readLayout(JSON.stringify({ span: { kind: 'days', days: 9999 }, cards: [{ list: 'waiting', size: 'full' }, { list: 'waiting' }, { list: 'constructor' }, { block: { measure: 'nothing' } }, { block: { id: 'q', measure: 'won' } }, null] }));
    assert.deepEqual(cards.map(card => [card.id, card.size]), [['list-waiting', 'full'], ['q', 'small']]);
    assert.deepEqual(span, { kind: 'days', days: 7 });
    assert.ok(Object.keys(LISTS).length >= 4);
});

test('the setup shows only what is missing', () => {
    const opened: string[] = [], all = setupTodo({ project: false, websites: 0, active: false, onServer: false }, tab => opened.push(tab));
    assert.deepEqual(all.map(one => one.id), ['knowledge', 'website', 'server', 'active']);
    all[0].open();
    assert.deepEqual(opened, ['knowledge']);
    assert.deepEqual(setupTodo({ project: true, websites: 1, active: true, onServer: true }, () => undefined), []);
});

test('spans: at most a year, a running month ends today', () => {
    const now = new Date(2026, 11, 25, 9).getTime();
    assert.deepEqual(daysOf({ kind: 'days', days: 7 }, now), { from: '2026-12-19', to: '2026-12-25' });
    assert.deepEqual(daysOf({ kind: 'month', month: '2026-12' }, now), { from: '2026-12-01', to: '2026-12-25' });
    assert.deepEqual(spanOf({ kind: 'any' }), { kind: 'days', days: 366 });
    assert.deepEqual(spanOf({ kind: 'dates', from: '2020-01-01', to: '2026-12-25' }), { kind: 'dates', from: '2025-12-25', to: '2026-12-25' });
});

test('blocks share their questions: one for the report, one for all parts of the website', async () => {
    const asked: string[] = [], parts: string[][] = [];
    const reader = new Reader(only({
        report: async request => { asked.push(JSON.stringify(request)); return { numbers: { visitors: { value: 9, before: 6 }, chats: { value: 4, before: 2 }, leads: { value: 2, before: 0 }, won: { value: 1, before: 0 } } }; },
        analytics: async request => { parts.push(request.parts); return { level: 'basic', sampled_percent: 100, dropped: 0, without_consent: 0, not_kept: ['sections'], totals: { visits: { value: 30, before: 20 } }, sources: [{ source: 'a', visits: 1, chats: 5, leads: 0 }, { source: 'b', visits: 9, chats: 1, leads: 0 }] }; },
    }), 'me');
    const read = (...block: Parameters<typeof makeBlock>) => readBlock(reader, makeBlock(...block), DAYS, {});
    const [leads, rate, visits, sources] = await Promise.all([read('leads'), read('win_rate'), read('visits'), read('visits', 'source')]);
    assert.deepEqual([asked.length, parts], [1, [['totals', 'sources']]]);
    assert.deepEqual([leads.value, leads.before, rate.value, visits.before], [2, 0, 50, 20]);
    assert.deepEqual(sources.rows?.map(row => row.id), ['b/', 'a/'], 'the most visits first');
});

test('a filter that a number does not follow is named and not sent', async () => {
    const seen: unknown[] = [], reader = new Reader(only({ report: async ({ page_url, form_id }) => { seen.push([page_url, form_id]); return { numbers: { visitors: { value: 1, before: 1 }, chats: { value: 1, before: 1 }, leads: { value: 1, before: 1 }, won: { value: 1, before: 1 } } }; } }), null);
    const chats = await readBlock(reader, makeBlock('chats'), DAYS, { page: '/a', form: 'f' });
    assert.deepEqual([chats.ignored, seen], [['form'], [['/a', undefined]]]);
});

test('what the server does not count says so and is never a zero', async () => {
    const reader = new Reader(only({ report: async () => ({}), analytics: async () => { throw new NotSupported('widgets.analytics'); } }), null);
    const lost = (...block: Parameters<typeof makeBlock>) => readBlock(reader, makeBlock(...block), DAYS, {}).then(() => assert.fail('no answer expected'), error => error as Error);
    const unanswered = await lost('unanswered');
    assert.ok(unanswered instanceof NotCounted);
    assert.match(missingText(unanswered).text, /does not record the questions/);
    assert.match(missingText(await lost('visits')).text, /website visits/);
    assert.equal(missingText(new NotKept('sections')).level, true);
    assert.equal(missingText(new Error('gone')).again, true);
});

test('a number opens the list of what it counts, with its days and its form', async () => {
    const period = { kind: 'days', days: 7 } as const, day = { kind: 'dates', from: '2026-12-01', to: '2026-12-01' } as const;
    assert.deepEqual(placed(measureOf('waiting_now').target!, {}), { to: 'inbox', view: 'needs_person' });
    assert.deepEqual(placed(measureOf('chats').target!, { period, form: 'f' }), { to: 'inbox', period }, 'chats have no form');
    assert.deepEqual(placed(measureOf('won').target!, { period, form: 'f' }), { to: 'leads', view: 'won', period, form: 'f' });
    assert.deepEqual(placed({ to: 'inbox', period: day }, { period }), { to: 'inbox', period: day }, 'the day of a row stays');
    const source = createSampleSource({ size: 3000 }), reader = new Reader(source, source.sampleUser!), span = { from: '2026-12-20', to: '2026-12-25' };
    const targets = async (...block: Parameters<typeof makeBlock>) => (await readBlock(reader, makeBlock(...block), span, {})).rows!.map(row => row.target as Target);
    assert.deepEqual((await targets('open_now', 'holder')).map(one => one.to === 'inbox' && one.view), ['ai', 'mine', 'needs_person']);
    assert.deepEqual((await targets('won', 'person')).map(one => one.to === 'leads' && one.filters), [{ owner_user_id: ['me'] }, undefined, { owner_user_id: ['empty'] }]);
    assert.ok((await targets('chats', 'tag')).every(one => one.to === 'inbox' && one.tag));
    const weeks = inSteps(['2026-01-01', '2026-01-02', '2026-01-03'].map(id => ({ id, label: '', value: 1, target: { to: 'inbox' as const, period: { kind: 'dates' as const, from: id, to: id } } })), 100);
    assert.deepEqual(weeks[0].target, { to: 'inbox', period: { kind: 'dates', from: '2026-01-01', to: '2026-01-03' } }, 'a week opens all its days');
});

test('the way of a visitor and the visitors are one question on every page', async () => {
    const source = createSampleSource({ size: 3000 }), reader = new Reader(source, 'me'), all = { ...DAYS, filters: {} };
    const way = await readBlock(reader, makeBlock('way', 'step'), DAYS, {}), visitors = await readBlock(reader, makeBlock('visitors'), DAYS, {});
    assert.deepEqual(way.rows!.map(row => row.value), (await reader.analytics('path', all)).path!.map(one => one.count));
    assert.equal(visitors.value, (await reader.analytics('totals', all)).totals!.visitors!.value);
    // A server that also had steps in its report would have been a second answer
    const two = new Reader(only({ report: async () => ({ steps: [{ id: 'visited', count: 1 }] }), analytics: async () => ({ level: 'basic', sampled_percent: 100, dropped: 0, without_consent: 0, not_kept: [], path: [{ step: 'visited', count: 40 }] }) }), null);
    assert.equal((await readBlock(two, makeBlock('way', 'step'), DAYS, {})).rows![0].value, 40);
});

test('the sample counts the same chats and leads in a report and on the Analytics page', async () => {
    const reader = new Reader(createSampleSource({ size: 3000 }), 'me'), days = { from: '2026-12-20', to: '2026-12-25' };
    const { totals, path } = { ...await reader.analytics('totals', { ...days, filters: {} }), ...await reader.analytics('path', { ...days, filters: {} }) }, { numbers } = await reader.report({ ...days, filters: {} });
    assert.deepEqual([totals?.chats, totals?.leads, path?.find(one => one.step === 'won')?.count], [numbers?.chats, numbers?.leads, numbers?.won.value]);
});

test('a page has its title where it is known, and its address where two pages share one', async () => {
    const page = (address: string, title?: string) => ({ page: address, title, views: 1, visitors: 1, opened_widget: 0, chats: 0, leads: 0 });
    const analytics = async () => ({ level: 'basic' as const, sampled_percent: 100, dropped: 0, without_consent: 0, not_kept: [], pages: [page('/', 'Home'), page('/a', 'Flat'), page('/b', 'Flat')] });
    const report = async () => ({ pages: [{ page_url: 'https://shop.example/', leads: 2 }, { page_url: '/b', leads: 1 }, { page_url: '/new', leads: 1 }] });
    const named = async (source: WidgetSource) => (await readBlock(new Reader(source, null), makeBlock('leads', 'page'), DAYS, {})).rows!.map(row => [row.label, row.full]);
    assert.deepEqual(await named(only({ report, analytics })), [['Home', 'https://shop.example/'], ['/b', '/b'], ['/new', '/new']]);
    assert.deepEqual((await named(only({ report, analytics: async () => { throw new NotSupported('widgets.analytics'); } })))[0][0], '/', 'an older server has no titles');
});

test('questions without an answer: the most frequent first, with the total of all', async () => {
    const unanswered = Array.from({ length: 8 }, (_, at) => ({ question: `q${at}`, count: at + 1, last_at: 0 })), measure = measureOf('unanswered');
    const data = await readBlock(new Reader(only({ report: async () => ({ unanswered, unanswered_total: 4000 }) }), null), makeBlock('unanswered'), DAYS, {});
    assert.deepEqual([data.total, data.rows?.[0].id, measure.top, measure.column], [4000, 'q7', 5, 'Times asked']);
});

test('only parts of one whole are drawn against 100%', () => {
    assert.ok(isWhole('who', 'count') && isWhole('source', 'count'));
    assert.ok(!isWhole('tag', 'count') && !isWhole('question', 'count') && !isWhole('holder', 'count') && !isWhole('page', 'percent'));
});

test('every measure of the sample answers in every split', async () => {
    const reader = new Reader(createSampleSource({ size: 3000 }), 'me');
    for (const measure of MEASURES) for (const split of measure.splits) {
        const data = await readBlock(reader, makeBlock(measure.id, split), { from: '2026-12-20', to: '2026-12-25' }, {});
        assert.ok(split === 'none' ? data.value !== undefined : data.rows, `${measure.id} by ${split}`);
    }
});

test('long spans are drawn in weeks and months without losing a number', () => {
    const rows = Array.from({ length: 200 }, (_, at) => { const day = new Date(Date.UTC(2026, 0, 1 + at)); return { id: day.toISOString().slice(0, 10), label: '', value: 1 }; });
    for (const days of [30, 100, 200]) assert.equal(inSteps(rows.slice(0, days), days).reduce((sum, row) => sum + row.value, 0), days);
    assert.equal(inSteps(rows.slice(0, 100), 100).length, 15);
});

test('words for numbers', () => {
    assert.deepEqual([durationText(38_000), durationText(96_000), durationText(7_500_000), numberText(0.4, 'percent')], ['38 s', '1 min 36 s', '2 h 5 min', 'under 1%']);
    assert.deepEqual(compareText(12, 10, { unit: 'count', good: 'less' }), { text: 'Up 20%', tone: 'danger' });
    assert.equal(compareText(5, 0, { unit: 'count' }), null, 'nothing can be said against zero');
    assert.deepEqual([groupName({ from: 0, to: 10 }, 'seconds'), groupName({ from: 60, to: 180 }, 'seconds'), groupName({ from: 600, to: null }, 'seconds'), groupName({ from: 1, to: 2 }, 'pages'), groupName({ from: 3, to: 5 }, 'pages')], ['Under 10 s', '1 min to 3 min', '10 min or more', '1 page', '3 to 4 pages']);
    assert.deepEqual([deviceName({ device: 'phone', browser: 'chrome' }), placeName('America/New_York'), placeName('other')], ['Phone, Chrome', 'New York, America', 'Other']);
});

test('a file has one line for each number, days as dates, and the reason for a gap', async () => {
    const reader = new Reader(only({ report: async () => ({ chats_per_day: [{ day: '2026-12-01', count: 3 }] }) }), null), rows = [];
    for await (const some of fileRows(reader, { filters: {}, blocks: [makeBlock('chats', 'time'), makeBlock('unanswered')] }, DAYS, new AbortController().signal)) rows.push(...some);
    assert.deepEqual(rows.map(row => [row.block, row.name, row.value]), [['Chats per day', '2026-12-01', 3], ['Questions the AI could not answer', '', null]]);
    assert.match(rows[1].note, /does not record/);
});

const answer = { level: 'basic', sampled_percent: 100, dropped: 2, without_consent: 1, not_kept: ['sections'], time_unit: 'day', totals: { visits: { value: 40, before: 0 }, seconds_in_sight: { value: 4800, before: 100 } },
    pages: [{ page: '/orders', title: 'Orders', views: 120, visitors: 40, seconds_in_sight: 4800, scroll_percent: 62, left_here: 11, opened_widget: 9, chats: 5, leads: 2 }], sections: [], sources: 'wrong', engagement: { seconds_in_visit: [{ from: 0, to: 10, count: 1 }], pages_in_visit: [] } };
test('the website numbers of a server: sums become averages, a wrong part is left out', async () => {
    const calls: [string, unknown][] = [], source = createCepSource((async (method: string, params: unknown) => { calls.push([method, params]); return method === 'widgets.analytics' ? answer : { level: 'live', now: 3, pages: [{ page: '/', visitors: 3 }] }; }) as CepCall);
    const request: AnalyticsRequest = { from_ms: 1, to_ms: 2, before_ms: 0, parts: ['totals', 'pages'], limit: 100 }, found = await source.analytics(request);
    assert.deepEqual([found.totals?.seconds_in_sight, found.pages?.[0].seconds_in_sight, found.sources, found.dropped, found.without_consent], [{ value: 120, before: null }, 40, undefined, 2, 1]);
    assert.equal(found.engagement?.seconds_in_visit.length, 1);
    assert.deepEqual(Object.keys(calls[0][1] as object).sort(), ['before_ms', 'from_ms', 'limit', 'parts', 'time_zone', 'to_ms']);
    assert.equal((await source.analyticsLive()).now, 3);
    assert.equal(readAnalyticsAnswer({ level: 'other' }), null);
});

test('the setting of the level: names and limits of the server', () => {
    assert.deepEqual(readAnalytics('live'), { ...USUAL_ANALYTICS, level: 'live' });
    assert.deepEqual(readAnalytics({ level: 'detailed', keep_visit_days: 9000, flush_seconds: 60 }), { ...USUAL_ANALYTICS, level: 'detailed', flush_seconds: 60 });
    assert.equal(readAnalytics(undefined), null);
    assert.deepEqual(Object.keys(USUAL_ANALYTICS).sort(), ['ask_consent', 'flush_seconds', 'keep_days', 'keep_visit_days', 'level', 'sample_percent']);
});

test('the sample: the days add up to the total, and Basic keeps no sections', () => {
    const to = SAMPLE_NOW + 15 * HOUR, request: AnalyticsRequest = { from_ms: to - 30 * 24 * HOUR, to_ms: to, parts: ['totals', 'by_time', 'pages', 'sections'], page: '/pricing' };
    const live = sampleAnalytics(request, { ...USUAL_ANALYTICS, level: 'live' }), basic = sampleAnalytics(request, USUAL_ANALYTICS), sum = live.by_time!.reduce((all, one) => all + one.visits, 0);
    assert.ok(Math.abs(sum - live.totals!.visits!.value) <= 30, `${sum}`);
    assert.deepEqual([basic.not_kept, basic.sections, live.sections!.length > 3], [['sections'], undefined, true]);
});

test('pages are sorted and found; the part that is looked at the longest is named', () => {
    const page = (path: string, views: number, title?: string) => ({ page: path, title, views, visitors: 1, opened_widget: 0, chats: 0, leads: 0 });
    const pages = [page('/b', 2, 'Beds'), page('/a', 9), page('/c', 2, 'Chairs')];
    assert.deepEqual(shownPages(pages, '', { column: 'views', direction: 'desc' }).map(one => one.page), ['/a', '/b', '/c']);
    assert.deepEqual(shownPages(pages, 'CHAIR', { column: 'page', direction: 'asc' }).map(one => one.page), ['/c']);
    const { items, most } = attention([{ page: '/', section: 'Top', seen: 10, seconds_in_sight: 4, clicks: 1 }, { page: '/', section: 'Prices', seen: 5, seconds_in_sight: 20, clicks: 0 }]);
    assert.deepEqual([items.map(one => one.label), most, items[0].detail], [['Prices', 'Top'], 'Prices', 'Seen by 50%, 0 clicks'], 'the longest first, whatever the server sends');
});

test('a level that is saved without a time zone gets the one of this computer', async () => {
    let sent: { config: { analytics: { time_zone?: string } } } | undefined;
    const bare = { ...stored(3), config: { id: 'w', analytics: { level: 'basic' } } }, server = new WidgetServer((async (method: string, params: typeof sent) => { if (method === 'widgets.list') return { widgets: [bare] }; sent = params; return { widget: bare }; }) as CepCall);
    await server.open({ id: 'w' });
    await server.saveAnalytics(USUAL_ANALYTICS);
    assert.equal(sent?.config.analytics.time_zone, Intl.DateTimeFormat().resolvedOptions().timeZone);
    Object.assign(bare.config, { behavior: { ai: { policy: { officeHoursTimezone: 'Europe/Berlin' } } } });
    await server.saveAnalytics(USUAL_ANALYTICS);
    assert.equal(sent?.config.analytics.time_zone, undefined, 'the server takes the zone of the office hours');
});

const stored = (version: number, more = {}) => ({ id: 'w', project_id: 'p', version, updated_at: version, config: { id: 'w', identity: { name: 'Kept' }, analytics: { level: 'basic', time_zone: 'Asia/Kolkata' }, ...more } });
test('the level is saved alone: the other settings and unknown fields stay', async () => {
    const sent: Record<string, unknown>[] = [], server = new WidgetServer((async (method: string, params: Record<string, unknown>) => { if (method === 'widgets.list') return { widgets: [stored(3)] }; sent.push(params); return { widget: { ...stored(4), config: params.config } }; }) as CepCall);
    await server.open({ id: 'w' });
    assert.equal(await server.saveAnalytics({ ...USUAL_ANALYTICS, level: 'live' }), true);
    assert.deepEqual(sent, [{ version: 3, config: { id: 'w', identity: { name: 'Kept' }, analytics: { time_zone: 'Asia/Kolkata', ...USUAL_ANALYTICS, level: 'live' } } }]);
    assert.deepEqual([server.state().widget?.version, server.state().newer, server.state().saving], [4, null, false]);
});

test('the level is saved over the newest version, and the save of somebody else is told', async () => {
    let live = stored(3);
    const server = new WidgetServer((async (method: string, params: { version: number; config: typeof live.config }) => {
        if (method === 'widgets.list') return { widgets: [live] };
        if (params.version !== live.version) throw Object.assign(new Error('changed'), { code: -32005 });
        live = { ...live, version: live.version + 1, config: params.config };
        return { widget: live };
    }) as CepCall);
    await server.open({ id: 'w' });
    live = stored(7, { identity: { name: 'Theirs' } });
    assert.equal(await server.saveAnalytics({ ...USUAL_ANALYTICS, level: 'off' }), false);
    assert.deepEqual([live.version, live.config.identity.name, live.config.analytics.level], [8, 'Theirs', 'off']);
    assert.deepEqual([server.state().newer?.version, server.state().widget?.version], [8, 3]);
});
