import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Lead, LeadForm } from '../src/features/website-widget/data/leadRecords.ts';
import { createSampleSource } from '../src/features/website-widget/data/sampleSource.ts';
import { ALL_FORMS, EVERY_LEAD, boardStages, dayAfter, daysTo, filterFields, inStage, isNarrowed, leadsQuery, timeIn, toggleFilter, turned } from '../src/features/website-widget/pages/leads/leadsQuery.ts';
import { chatNumber, eventText, followText, ownerText, stageTone } from '../src/features/website-widget/pages/leads/leadsText.ts';
import { problemText } from '../src/features/website-widget/shared/problemText.ts';
import { exportName, fileColumns, readLeads, scopeOf } from '../src/features/website-widget/pages/leads/exportLeads.ts';
import { tableFile } from '../packages/ui/src/table/tableFile.ts';
import { periodRange } from '../packages/ui/src/table/period.ts';

const NOW = new Date(2026, 11, 25, 12).getTime();
const CLINIC: LeadForm = { id: 'visit', name: 'Book a visit', removed: false, name_field_id: 'name', stages: [{ id: 'asked', label: 'Asked' }, { id: 'came', label: 'Came', outcome: 'won' }],
    fields: [{ id: 'name', kind: 'text', label: 'Name' }, { id: 'doctor', kind: 'select', label: 'Doctor', options: ['Rao', 'Iyer'] }, { id: 'day', kind: 'date', label: 'Day' }, { id: 'first', kind: 'checkbox', label: 'First visit' }, { id: 'odd', kind: 'colour', label: 'Colour' }] };

test('the form decides what can be filtered, and a kind that is not known is text', () => {
    const fields = filterFields(CLINIC, NOW), of = (id: string) => fields.find(one => one.field === id)!;
    assert.deepEqual(fields.map(one => one.label), ['Stage', 'Follow-up', 'Owner', 'Name', 'Doctor', 'Day', 'First visit', 'Colour']);
    assert.deepEqual(of('stage').choices.map(one => one.label), ['Asked', 'Came']);
    assert.deepEqual(of('answers.doctor').choices.map(one => one.id), ['Rao', 'Iyer']);
    assert.deepEqual(of('answers.first').choices[1].filter, { field: 'answers.first', op: 'is', value: false });
    assert.deepEqual(of('answers.day').choices.find(one => one.id === 'week')!.filter, { field: 'answers.day', op: 'range', from: '2026-12-25', to: '2026-12-31' });
    assert.equal(of('answers.odd').choices[0].filter.op, 'filled');
    assert.ok(!filterFields(null, NOW).some(one => one.field === 'stage'), 'all leads have no common stages');
});

test('several choices of one field are one filter; a field with one answer changes over', () => {
    const fields = filterFields(CLINIC, NOW), doctor = fields.find(one => one.field === 'answers.doctor')!, day = fields.find(one => one.field === 'answers.day')!;
    let filters = toggleFilter(toggleFilter({}, doctor, 'Rao'), doctor, 'Iyer');
    filters = toggleFilter(toggleFilter(filters, day, 'today'), day, 'week');
    assert.deepEqual(filters, { 'answers.doctor': ['Rao', 'Iyer'], 'answers.day': ['week'] });
    const query = leadsQuery({ ...EVERY_LEAD, form: 'visit', filters }, fields);
    assert.equal(query.form_id, 'visit');
    assert.deepEqual(query.filters[0], { field: 'answers.doctor', op: 'in', values: ['Rao', 'Iyer'] });
    assert.equal(query.filters.length, 2);
    assert.deepEqual(toggleFilter({ 'answers.day': ['week'] }, day, 'week'), {});
    assert.ok(!('form_id' in leadsQuery(EVERY_LEAD, [])));
    assert.equal(leadsQuery({ ...EVERY_LEAD, view: 'unfinished' }, []).view, 'all');
    assert.equal(isNarrowed({ ...EVERY_LEAD, form: 'visit' }), false);
    assert.equal(isNarrowed({ ...EVERY_LEAD, search: ' a' }), true);
});

test('a column of the board asks for its own stage only', () => {
    const fields = filterFields(CLINIC, NOW), query = leadsQuery({ ...EVERY_LEAD, form: 'visit', filters: { stage: ['asked', 'came'], 'answers.doctor': ['Rao'] } }, fields);
    assert.deepEqual(inStage(query, 'came').filters, [{ field: 'answers.doctor', op: 'in', values: ['Rao'] }, { field: 'stage', op: 'in', values: ['came'] }]);
    assert.deepEqual(boardStages(CLINIC, { stage: ['came'] }).map(one => one.id), ['came']);
    assert.equal(ALL_FORMS, 'all');
});

test('days are calendar days and never move by a time zone', () => {
    assert.equal(dayAfter(NOW, 7), '2027-01-01');
    assert.equal(daysTo('2026-12-25', new Date(2026, 11, 25, 0, 1).getTime()), 0);
    assert.equal(daysTo('2026-12-25', new Date(2026, 11, 25, 23, 59).getTime()), 0);
    assert.deepEqual(followText('2026-12-23', NOW), { text: '2 days late', tone: 'danger' });
    assert.deepEqual(followText('2026-12-25', NOW), { text: 'Today', tone: 'warning' });
    assert.equal(followText('2026-12-26', NOW).text, 'Tomorrow');
    assert.equal(followText('soon', NOW).text, 'soon');
});

test('steps are sentences, and one that is not known is not left out', () => {
    const base = { id: '1', visitor_id: 'v', lead_id: 'l', at: NOW, by: 'me' };
    assert.equal(eventText({ ...base, kind: 'stage_changed', to_stage: 'came' }, [CLINIC], 'me').text, 'You moved it to “Came”');
    assert.deepEqual(eventText({ ...base, kind: 'lost', reason: 'Price' }, [CLINIC], 'me'), { text: 'Lost', tone: 'danger', detail: 'Price' });
    assert.equal(eventText({ ...base, kind: 'form_sent', form_id: 'visit' }, [CLINIC], 'me').text, 'Sent the form “Book a visit”');
    assert.equal(eventText({ ...base, kind: 'call_back_asked' as any }, [CLINIC], 'me').text, 'call back asked');
    assert.equal(stageTone(CLINIC.stages![0], CLINIC), 'info');
    assert.equal(stageTone(CLINIC.stages![1], CLINIC), 'success');
    assert.deepEqual([ownerText(null, 'me'), ownerText('me', 'me'), ownerText('x', 'me')], ['Nobody', 'You', 'Somebody else']);
    assert.ok(!problemText(Object.assign(Error('failed (http://127.0.0.1:1/v1/cep)'), { status: 0 })).includes('http'));
    assert.equal(problemText(Error('This server does not support leads.')), 'This server does not support leads.');
});

test('the export reads every page once, takes only the wanted leads and can be stopped', async () => {
    const source = createSampleSource({ size: 3000 }), form = (await source.leadForms())[0], query = leadsQuery({ ...EVERY_LEAD, form: form.id }, []), go = new AbortController().signal;
    const total = (await source.leads({ ...query, cursor: null, limit: 1 })).total!, everything = { covers: () => true, count: total };
    const read = async (...ask: Parameters<typeof readLeads>) => { const pages: Lead[][] = []; for await (const page of readLeads(...ask)) pages.push(page); return pages; };
    const pages = await read(source, query, everything, go), all = pages.flat();
    assert.equal(all.length, total);
    assert.equal(new Set(all.map(lead => lead.id)).size, total);
    assert.ok(pages.length > 1);
    const file = await tableFile('csv', fileColumns(form, [form], null, true), 'x');
    for (const page of pages) await file.add(page);
    const bytes = new Uint8Array(await (await file.end()).arrayBuffer()), text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
    assert.equal(text.trimEnd().split('\r\n').length, total + 1);
    assert.ok(text.startsWith('\uFEFF') && text.includes('Flat size'));
    const first = (await source.leads({ ...query, cursor: null, limit: 2 })).rows.map(row => row.id);
    let asked = 0;
    const some = await read({ leads: (...ask) => { asked++; return source.leads(...ask); } }, query, { covers: id => first.includes(id), count: 2 }, go);
    assert.deepEqual([some.flat().length, asked], [2, 1]);
    const stop = new AbortController();
    await assert.rejects(async () => { for await (const _ of scopeOf(source, 'all', 'All', query, everything).rows(stop.signal)) stop.abort(); });
    const twice = { leads: async ({ cursor }: { cursor: string | null }) => ({ rows: [{ id: 'l1', answers: [], stage: 'new', created_at: NOW } as unknown as Lead], nextCursor: cursor ? null : '2', total: 1 }) };
    assert.equal((await read(twice as any, query, { covers: () => true, count: null }, go)).flat().length, 1);
    assert.equal(exportName({ ...CLINIC, name: 'A/B: visit' }, '2026-12-25'), 'leads-A-B-visit-2026-12-25');
});

test('a lead is one row of the file with every answer, also when a question has the name of a column', () => {
    const lead = { id: 'l1', name: 'Riya', phone: '+91 1', stage: 'came', form_id: 'visit', tags: ['VIP', 'New'], created_at: NOW, last_activity_at: NOW, owner_user_id: 'me', answers: [{ field_id: 'name', label: 'Name', kind: 'text', value: 'Riya S' }, { field_id: 'first', label: 'First visit', kind: 'checkbox', value: true }] } as unknown as Lead;
    const row = (form: LeadForm | null) => Object.fromEntries(fileColumns(form, [CLINIC], 'me', true).map(column => [column.label, column.value(lead)]));
    const own = row(CLINIC);
    assert.deepEqual([own['Name (lead)'], own.Name, own.Stage, own['First visit'], own.Owner, own.Tags], ['Riya', 'Riya S', 'Came', 'Yes', 'You', 'VIP, New']);
    assert.equal(row(null).Answers, 'Name: Riya S\nFirst visit: Yes');
});

test('the time is one filter of the server, and an old month is found without reading what is newer', async () => {
    const source = createSampleSource({ size: 100_000 }), range = periodRange({ kind: 'month', month: '2026-03' }, NOW), choice = { ...EVERY_LEAD, period: { kind: 'month' as const, month: '2026-03' } };
    const query = leadsQuery(choice, [], range);
    assert.deepEqual(query.filters, [{ field: 'created_at', op: 'range', ...range }]);
    assert.equal(isNarrowed(choice), true);
    const { rows, total } = await source.leads({ ...query, cursor: null, limit: 100 });
    assert.ok(total! > 8000 && rows.every(lead => new Date(lead.created_at).getMonth() === 2));
});

test('the last rows are read by turning the order round, and back', () => {
    assert.deepEqual(turned(null), { field: 'last_activity_at', dir: 'asc' });
    assert.equal(turned(turned(null)), null);
    assert.deepEqual(turned({ field: 'name', dir: 'asc' }), { field: 'name', dir: 'desc' });
    const lead = { created_at: 1, last_activity_at: 2 } as Lead;
    assert.deepEqual([timeIn(null, lead), timeIn({ field: 'created_at', dir: 'asc' }, lead), timeIn({ field: 'name', dir: 'asc' }, lead)], [2, 1, null]);
});

test('a WhatsApp link is made only from a number with its country code', () => {
    assert.equal(chatNumber('+91 98765-43210'), '919876543210');
    assert.equal(chatNumber('0091 9876543210'), '919876543210');
    assert.equal(chatNumber('9876543210'), null);
    assert.equal(chatNumber('+12'), null);
});
