import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PersonLink } from '../src/features/website-widget/data/chatRecords.ts';
import { CSV_START, escapeCsvCell, leadsCsv } from '../src/features/website-widget/data/csv.ts';
import { cellOf, kindRule, leadColumns } from '../src/features/website-widget/data/leadColumns.ts';
import { stageOf, stagesOf } from '../src/features/website-widget/data/leadStages.ts';
import { historyFor, matchedOn, normalEmail, normalPhone, split } from '../src/features/website-widget/data/samePerson.ts';
import { SAMPLE_FORMS, leadAt } from '../src/features/website-widget/data/sampleRows.ts';
import { visitorName } from '../src/features/website-widget/data/visitorName.ts';

test('a visitor is called by name, phone, email, then by the id', () => {
    const visitor = { visitor_id: 'visitor-9c-4f2a', name: ' ', phone: '+91 1', email: 'a@b.c' };
    assert.deepEqual(visitorName({ ...visitor, name: ' Riya ' }), { text: 'Riya', known: true });
    assert.deepEqual(visitorName(visitor), { text: '+91 1', known: true });
    assert.equal(visitorName({ ...visitor, phone: null }).text, 'a@b.c');
    assert.deepEqual(visitorName({ visitor_id: 'visitor-9c-4f2a' }), { text: 'Visitor 4F2A', known: false });
    assert.equal(visitorName({ visitor_id: '' }).text, 'Visitor');
});

test('the kind of a field decides how it is drawn, sorted and filtered; an unknown kind is text', () => {
    assert.deepEqual(kindRule('date'), { draw: 'date', sort: true, filter: 'range' });
    assert.equal(kindRule('select').filter, 'in');
    assert.deepEqual(kindRule('signature'), kindRule('text'));
    assert.deepEqual(kindRule('constructor'), kindRule('text'));
});

test('renamed and removed fields keep their old answers', () => {
    const form = { fields: [{ id: 'size', kind: 'select', label: 'Flat size', options: ['1', '2'] }], earlier_fields: [{ id: 'budget', kind: 'text', label: 'Budget' }, { id: 'size', kind: 'text', label: 'Old' }] };
    const [size, budget, ...rest] = leadColumns(form);
    assert.deepEqual([size.label, size.earlier, budget.label, budget.earlier, rest.length], ['Flat size', false, 'Budget', true, 0]);
    const lead = { answers: [{ field_id: 'size', label: 'How big?', kind: 'text', value: '2' }, { field_id: 'budget', label: 'Budget', kind: 'text', value: '40 lakh' }] };
    assert.deepEqual(cellOf(lead, size), { text: '2', draw: 'text', value: '2', askedAs: 'How big?' });
    assert.equal(cellOf(lead, budget)!.text, '40 lakh');
    assert.equal(cellOf({ answers: [] }, size), null);
    assert.equal(cellOf({ answers: [{ field_id: 'size', label: '', kind: 'checkbox', value: false }] }, size)!.text, 'No');
});

test('stages come from the form, and an unknown one is never turned into another', () => {
    assert.deepEqual(stagesOf(SAMPLE_FORMS[0]).map(stage => stage.id), ['new', 'visit', 'sold', 'lost']);
    assert.equal(stageOf('converted').outcome, 'won');
    assert.equal(stageOf('in_discussion').label, 'In discussion');
    assert.deepEqual(stageOf('visit_done', SAMPLE_FORMS[0]), { id: 'visit_done', label: 'visit_done' });
});

test('CSV cells cannot run as a formula, also after spaces', () => {
    for (const bad of ['=1+1', '+1', '-1', '@x', '\tx', '  =1', '\n=1']) assert.ok(escapeCsvCell(bad).replace(/^"/, '').startsWith("'"), JSON.stringify(bad));
    assert.equal(escapeCsvCell('a "b", c'), '"a ""b"", c"');
    assert.equal(escapeCsvCell('सुनीता'), 'सुनीता');
    assert.equal(escapeCsvCell(null), '');
});

test('a CSV has the columns of the form, and page by page gives the same file', () => {
    const file = leadsCsv(SAMPLE_FORMS[0]), leads = [0, 1, 2, 3].map(leadAt);
    assert.match(file.head, /Flat size,Visit day,Needs a loan,Budget,Lead ID\r\n$/);
    assert.equal(file.rows(leads), file.rows(leads.slice(0, 2)) + file.rows(leads.slice(2)));
    assert.equal(CSV_START.charCodeAt(0), 0xfeff);
});

test('addresses are compared in one form and never when empty', () => {
    assert.equal(normalEmail(' Riya@Example.COM '), 'riya@example.com');
    assert.equal(normalPhone('+91 98-000 00000'), '+919800000000');
    assert.equal(normalPhone('098000 00000', '91'), '+919800000000');
    assert.equal(normalPhone('98000 00000'), null, 'the country is not guessed');
    assert.equal(matchedOn({ email: '' }, { email: '' }), null);
    assert.equal(matchedOn({ email: 'A@b.c' }, { email: 'a@B.c' }), 'email');
});

test('a typed address never opens another chat to the visitor, and a join can be split', () => {
    const link = (id: string, verified: boolean): PersonLink => ({ id: `l-${id}`, person_id: 'p', visitor_id: id, matched_on: 'email', verified, created_at: 1, split_at: null });
    const links = [link('home', true), link('stranger', false), link('phone', true)];
    assert.deepEqual(historyFor('team', 'stranger', links), ['stranger', 'home', 'phone']);
    assert.deepEqual(historyFor('visitor', 'stranger', links), ['stranger'], 'typed the address only');
    assert.deepEqual(historyFor('visitor', 'home', links), ['home', 'phone'], 'the unproven chat is not shown either');
    const apart = split(links, 'l-stranger', 9);
    assert.deepEqual(historyFor('team', 'stranger', apart), ['stranger']);
    assert.deepEqual(historyFor('team', 'home', apart), ['home', 'phone']);
    assert.equal(links[1].split_at, null);
});
