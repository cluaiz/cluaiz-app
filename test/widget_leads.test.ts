import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Lead, LeadForm } from '../src/features/website-widget/data/leadRecords.ts';
import { createSampleSource } from '../src/features/website-widget/data/sampleSource.ts';
import { ALL_FORMS, EVERY_LEAD, boardStages, dayAfter, daysTo, filterFields, inStage, isNarrowed, leadsQuery, toggleFilter } from '../src/features/website-widget/pages/leads/leadsQuery.ts';
import { eventText, followText, ownerText, stageTone } from '../src/features/website-widget/pages/leads/leadsText.ts';
import { problemText } from '../src/features/website-widget/shared/problemText.ts';
import { csvName, readCsv } from '../src/features/website-widget/pages/leads/exportLeads.ts';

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
    const source = createSampleSource({ size: 1000 }), form = (await source.leadForms())[0], query = leadsQuery({ ...EVERY_LEAD, form: form.id }, []);
    const total = (await source.leads({ ...query, cursor: null, limit: 1 })).total!, seen: number[] = [];
    const all = await readCsv(source, query, form, { covers: () => true, count: total }, rows => seen.push(rows), new AbortController().signal);
    assert.equal(all.count, total);
    assert.equal(all.text.trimEnd().split('\r\n').length, total + 1);
    assert.ok(all.text.startsWith('\uFEFF') && all.text.includes('Flat size'));
    assert.ok(seen.length > 1);
    const first = (await source.leads({ ...query, cursor: null, limit: 2 })).rows.map(row => row.id);
    let pages = 0;
    const some = await readCsv({ leads: (...ask) => { pages++; return source.leads(...ask); } }, query, form, { covers: id => first.includes(id), count: 2 }, () => undefined, new AbortController().signal);
    assert.deepEqual([some.count, pages], [2, 1]);
    const stop = new AbortController();
    await assert.rejects(readCsv(source, query, form, { covers: () => true, count: total }, () => stop.abort(), stop.signal));
    const twice = { leads: async ({ cursor }: { cursor: string | null }) => ({ rows: [{ id: 'l1', answers: [], stage: 'new', created_at: NOW } as unknown as Lead], nextCursor: cursor ? null : '2', total: 1 }) };
    assert.equal((await readCsv(twice as any, query, null, { covers: () => true, count: null }, () => undefined, new AbortController().signal)).count, 1);
    assert.equal(csvName({ ...CLINIC, name: 'A/B: visit' }, '2026-12-25'), 'leads-A-B-visit-2026-12-25.csv');
});
