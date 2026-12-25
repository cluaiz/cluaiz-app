import assert from 'node:assert/strict';
import test from 'node:test';
import { createSampleSource } from '../src/features/website-widget/data/sampleSource.ts';
import { dueQuery, waitingQuery, waitingTitle } from '../src/features/website-widget/pages/overview/overviewText.ts';
import { formName } from '../src/features/website-widget/pages/leads/leadsText.ts';
import { viewsFor } from '../src/features/website-widget/pages/leads/leadsQuery.ts';
import { changeText, formLoss, fromRows, lastDays, longText, stepRows, stepsTitle, teamRows } from '../src/features/website-widget/pages/reports/reportText.ts';

const NOW = new Date(2026, 11, 25, 9).getTime();

test('a period ends today and holds as many days as it says', () => {
    const { from, to } = lastDays(NOW, 30);
    assert.deepEqual([from, to], ['2026-11-26', '2026-12-25']);
    assert.deepEqual([lastDays(NOW, 1).from, lastDays(NOW, 1).to], ['2026-12-25', '2026-12-25']);
});

test('a number is compared only when there is something to compare with', () => {
    assert.deepEqual(changeText({ value: 112, before: 100 }), { text: 'Up 12%', tone: 'success' });
    assert.deepEqual(changeText({ value: 97, before: 100 }), { text: 'Down 3%', tone: 'danger' });
    assert.equal(changeText({ value: 100, before: 100 })?.tone, 'neutral');
    assert.equal(changeText({ value: 5, before: 0 }), null);
    assert.equal(changeText({ value: 5, before: null }), null);
});

test('the steps name the biggest loss and give each part of the step before', () => {
    const steps = [{ id: 'visited' as const, count: 1000 }, { id: 'chat_opened' as const, count: 160 }, { id: 'form_sent' as const, count: 40 }];
    assert.equal(stepsTitle(steps), 'Most people stop before they open the chat');
    assert.equal(stepRows(steps)[1].text, '160, 16%');
    assert.equal(stepRows(steps)[2].text, '40, 25% of started');
    assert.equal(stepsTitle([{ id: 'visited', count: 0 }, { id: 'chat_opened', count: 0 }]), 'The way of a visitor');
});

test('the team part adds up, also with no chats at all', () => {
    const base = { first_answer_ms: null, waiting_now: 0 };
    assert.deepEqual(teamRows({ ...base, solved_by_ai: 3, handed_over: 1 }).map(row => row.text), ['3, 75%', '1, 25%']);
    assert.deepEqual(teamRows({ ...base, solved_by_ai: 0, handed_over: 0 }).map(row => row.text), ['0, 0%', '0, 0%']);
    assert.deepEqual([longText(2000), longText(60_000), longText(6 * 60_000), longText(3 * 3_600_000)], ['2 seconds', '1 minute', '6 minutes', '3 hours']);
});

test('leads come from places when the server knows them, else from pages', () => {
    assert.equal(fromRows({ pages: [{ page_url: 'https://shop.example/pricing', leads: 4 }] })[0].label, '/pricing');
    assert.equal(fromRows({ pages: [], places: [{ place: 'Google', leads: 2 }] })[0].label, 'Google');
    assert.deepEqual(fromRows({}), []);
    assert.equal(formLoss({ form_id: 'a', name: 'A', opened: 10, sent: 4, left_at: [{ field_id: 'x', label: 'City', count: 1 }, { field_id: 'y', label: 'Budget', count: 5 }] }), '4 of 10 sent, most leave at “Budget”');
});

test('the Overview says how many wait, and no more than the server knows', () => {
    assert.equal(waitingTitle({ rows: [], total: 0, nextCursor: null }), 'Nobody waits for a person');
    assert.equal(waitingTitle({ rows: [1], total: 1, nextCursor: null }), '1 visitor waits for a person');
    assert.equal(waitingTitle({ rows: [1, 2], total: null, nextCursor: 'x' }), 'More than 2 visitors wait for a person');
    assert.deepEqual(dueQuery(null).filters, []);
});

test('the lists of the Overview come from the source: longest wait first, only my follow-ups', async () => {
    const source = createSampleSource({ size: 400 }), waiting = await source.chats({ ...waitingQuery(), cursor: null, limit: 5 }), due = await source.leads({ ...dueQuery(source.sampleUser!), cursor: null, limit: 5 });
    const since = waiting.rows.filter(row => row.pinned_at === null).map(row => row.waiting_since!);
    assert.ok(since.length > 1);
    assert.deepEqual(since, [...since].sort((a, b) => a - b));
    assert.ok(due.rows.length > 0 && due.rows.every(row => row.owner_user_id === source.sampleUser && row.next_follow_up! <= '2026-12-25'));
});

test('the numbers of the sample report are those of its days', async () => {
    const report = await createSampleSource({ size: 400 }).report({ from: '2026-12-25', to: '2026-12-25', time_zone: 'UTC' });
    assert.equal(report.numbers!.chats.value, report.chats_per_day!.reduce((sum, day) => sum + day.count, 0));
    assert.equal(report.numbers!.chats.value, report.team!.solved_by_ai + report.team!.handed_over);
    assert.ok(report.numbers!.chats.before! > 0);
});

test('forms the server does not know are never called removed', () => {
    assert.equal(formName([], 'form-1', false), 'Form');
    assert.equal(formName([], 'form-1', true), 'Removed form');
    assert.equal(viewsFor(false).some(view => view.id === 'unfinished'), false);
    assert.equal(viewsFor(true).some(view => view.id === 'unfinished'), true);
});
