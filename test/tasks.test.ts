// Bundle as chat_waiting_send.test.ts (see test/README.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarSpan, calendarWeeks, eventsByDay, placeInDay, shiftMonth, type CalendarEvent } from '../packages/ui/src/display/eventCalendarModel';
import { dueReminder, type Planned, type RepeatParts, type Todo } from '../src/api/engine/todos/todos.api';
import { missedWords, namesOf, reminderWords } from '../src/features/tasks/alertWords';
import { taskAnswer, withTasks } from '../src/features/tasks/chat/taskCalls';
import { dayWords } from '../src/features/tasks/days';
import { remindWords } from '../src/features/tasks/remind';
import { readRepeat, repeatWords, writeRepeat } from '../src/features/tasks/repeat';
import { calendarRows, listOf, needsYou, openTodos, plannedFlows, questionRows, todayOf, type TaskSources } from '../src/features/tasks/taskRows';
import { isQuiet, readTaskSettings, TASK_SETTINGS, weekStartOf } from '../src/features/tasks/taskSettings';
import { readWorkRoute, tasksView, viewOfTasks } from '../src/features/notebook/workNavigation';

const short = (code: string) => new Date(2024, 0, ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'].indexOf(code) + 1).toLocaleDateString([], { weekday: 'short' });
const NOW = new Date(2026, 11, 28, 14, 30).getTime();
const at = (day: string, time = '00:00') => new Date(`${day}T${time}:00`).toISOString();
const todo = (more: Partial<Todo>): Todo => ({ id: 't', title: 'Water', created: at('2026-12-01'), updated: at('2026-12-01'), version: 1, ...more });
const plan = (day: string, time: string | null, more: Partial<Planned> = {}): Planned => ({ kind: 'todo', id: 't', title: 'Water', day, at: at(day, time ?? '00:00'), all_day: !time, ...more });
const none: TaskSources = { todos: [], done: [], planned: [], flows: [], runs: [], live: [], questions: [], jobs: [], places: [{ home: null, name: 'Personal', folders: ['c:/work'] }, { home: 'p', name: 'Shop', folders: ['c:/shop'] }] };
const rowsOf = (more: Partial<TaskSources>) => openTodos({ ...none, ...more }, NOW).map(({ day, time, state, times }) => [day, time ?? null, state, times ?? 1]);

test('a task is late when its time is over, and a whole day only after its end', () => {
    assert.deepEqual(rowsOf({ todos: [todo({ date: '2026-12-28', time: '14:29' }), todo({ date: '2026-12-28' }), todo({ date: '2026-12-27' }), todo({})] }).map(row => row[2]), ['late', 'open', 'late', 'open']);
});

test('a repeating task stands once as late and once with its next time, both as the Engine says', () => {
    const repeat = 'FREQ=DAILY', planned = [plan('2026-12-26', '09:00'), plan('2026-12-27', '09:00'), plan('2026-12-28', '09:00'), plan('2026-12-29', '09:00'), plan('2026-12-30', '09:00')];
    assert.deepEqual(rowsOf({ todos: [todo({ repeat })], planned }), [['2026-12-28', '09:00', 'late', 3], ['2026-12-29', '09:00', 'open', 1]]);
    // The last one is ticked off, so it is not late, although an earlier one was left out
    assert.deepEqual(rowsOf({ todos: [todo({ repeat, overdue: null })], planned: planned.filter(one => one.day !== '2026-12-28') }), [['2026-12-29', '09:00', 'open', 1]]);
    // Late since before the days that were asked for, and next after them
    assert.deepEqual(rowsOf({ todos: [todo({ repeat: 'FREQ=YEARLY', overdue: { day: '2026-03-01', date: '2026-03-01', time: null, at: at('2026-03-01') }, next: { day: '2027-03-01', date: '2027-03-01', time: null } })] }),
        [['2026-03-01', null, 'late', 1], ['2027-03-01', null, 'open', 1]]);
});

test('a time that was moved stands on its new day and is still called by its own', () => {
    const [row] = openTodos({ todos: [todo({ repeat: 'FREQ=DAILY' })], planned: [plan('2026-12-29', null, { date: '2026-12-31' })] }, NOW);
    assert.deepEqual([row.day, row.on], ['2026-12-31', '2026-12-29']);
    const [timed] = openTodos({ todos: [todo({ repeat: 'FREQ=DAILY' })], planned: [plan('2026-12-29', '10:00', { at: at('2027-01-02', '11:15') })] }, NOW);
    assert.deepEqual([timed.day, timed.time, timed.on], ['2027-01-02', '11:15', '2026-12-29']);
});

test('today and the number beside Tasks: what waits and what is late, each once', () => {
    const run = { run_id: 'r1', automation: 'News', project: 'C:\\work', status: 'waiting' as const, waiting_for: { kind: 'approval', question: 'Send it?' }, created_at: at('2026-12-28', '10:00') };
    const from = { ...none, todos: [todo({ date: '2026-12-27' }), todo({ id: 'u', date: '2026-12-28', time: '18:00' })], live: [run],
        planned: [plan('2026-12-28', '07:00', { kind: 'automation', id: undefined, name: 'Stock', title: 'Stock', status: 'missed', project_id: 'p' })],
        runs: [1, 2, 3].map(n => ({ ...run, run_id: `f${n}`, automation: 'Mail', status: 'failed' as const, waiting_for: null, finished_at: at('2026-12-28', `0${n}:00`), error: { message: `no ${n}` } })) };
    const today = todayOf(from, NOW);
    assert.deepEqual([today.waiting.length, today.late.map(row => row.title), today.running.length, today.today.map(row => row.todo?.id)], [1, ['Water', 'Stock'], 0, ['u']]);
    assert.deepEqual(today.finished.map(row => [row.title, row.times, row.text]), [['Mail', 3, 'no 3']], 'the same automation that failed three times is one line with the last reason');
    assert.equal(needsYou(from, NOW), 3);
    assert.equal(questionRows(from)[0].home, null);
});

test('planned flows deduplicate the same instant written in UTC and with a local offset', () => {
    const localAt = new Date('2026-12-28T18:00:00+05:30');
    const utcIso = localAt.toISOString();
    const otherAt = new Date('2026-12-28T19:00:00+05:30').toISOString();
    const flows = [{ name: 'Daily report', project: 'C:/work', path: 'C:/work/Daily report.yaml', format: 'yaml' as const, enabled: true, home: null,
        triggers: [{ id: 't1', kind: 'schedule' as const, status: 'active' as const, next_at: utcIso }, { id: 't2', kind: 'schedule' as const, status: 'active' as const, next_at: otherAt }] }];
    const planned = [{ kind: 'automation' as const, name: 'Daily report', title: 'Daily report', at: '2026-12-28T18:00:00+05:30', day: '2026-12-28', project_id: null, status: 'planned' }];
    const rows = plannedFlows({ planned, flows });
    assert.equal(rows.length, 2);
    assert.equal(rows[0].at, localAt.getTime());
    assert.equal(rows[1].at, new Date(otherAt).getTime());
});

test('the list has an automation once, the calendar on each of its days, and a very frequent one as one line a day', () => {
    const times = (name: string, day: string, count: number) => Array.from({ length: count }, (_, n) => plan(day, `${15 + n}:00`, { kind: 'automation', id: undefined, name, title: name }));
    const planned = [...times('Report', '2026-12-28', 1), ...times('Report', '2026-12-29', 1), ...times('Watch', '2026-12-29', 8)];
    assert.deepEqual(listOf({ ...none, planned }, NOW).map(row => row.title), ['Report', 'Watch']);
    assert.deepEqual(calendarRows({ ...none, planned }, NOW).map(row => [row.title, row.day, row.times ?? 1]), [['Report', '2026-12-28', 1], ['Report', '2026-12-29', 1], ['Watch', '2026-12-29', 8]]);
});

test('a repeat is written as RFC 5545 and read back; a rule with more than the form has is left as it is', () => {
    const rule = writeRepeat({ unit: 'WEEKLY', every: 2, days: ['TH', 'MO'], until: '2027-03-01' });
    assert.equal(rule, 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH;UNTIL=20270301T235959');
    assert.deepEqual(readRepeat(rule), { unit: 'WEEKLY', every: 2, days: ['MO', 'TH'], until: '2027-03-01' });
    for (const other of ['FREQ=MONTHLY;BYDAY=2TU', 'FREQ=DAILY;COUNT=5', 'FREQ=HOURLY', 'nonsense']) assert.equal(readRepeat(other), null, other);
    assert.equal(repeatWords('FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'), 'Every weekday');
    // The pieces of the Engine say it in words; without them the rule itself is shown, never a guess
    assert.equal(repeatWords('RRULE:FREQ=MONTHLY;BYDAY=2TU', null), 'FREQ=MONTHLY;BYDAY=2TU');
    const parts = (more: Partial<RepeatParts>): RepeatParts => ({ every: 'month', interval: 1, weekdays: [], nth: [], month_days: [], months: [], positions: [], count: null, until: null, ...more });
    const words = (more: Partial<RepeatParts>) => repeatWords('FREQ=MONTHLY', parts(more));
    assert.equal(words({ nth: [{ n: 2, weekday: 'TU' }] }), `Every month on the 2nd ${short('TU')}`);
    assert.equal(words({ nth: [{ n: -1, weekday: 'FR' }], interval: 3 }), `Every 3 months on the last ${short('FR')}`);
    assert.equal(words({ month_days: [-1] }), 'Every month on the last day');
    assert.equal(words({ every: 'week', weekdays: ['MO', 'TU', 'WE', 'TH', 'FR'] }), 'Every weekday');
    assert.equal(words({ every: 'day', count: 5 }), 'Every day, 5 times');
});

test('the card in a chat: what the tool did to which task, and nothing for a list, a refusal or a running call', () => {
    const task = { id: 't', title: 'Water', version: 2 };
    const call = (result: unknown, more = {}) => ({ id: 'c', name: 'todos', status: 'completed' as const, result: typeof result === 'string' ? result : JSON.stringify(result), ...more });
    assert.deepEqual(taskAnswer(call({ done: 'added', task })), { done: 'added', task });
    assert.deepEqual(taskAnswer(call({ done: 'moved, this day only', task, day: '2026-12-29', date: '2026-12-31', time: '10:00' })), { done: 'moved', task, day: '2026-12-29', date: '2026-12-31', time: '10:00' });
    assert.deepEqual(taskAnswer(call({ done: 'completed', task, day: '2026-12-28' })), { done: 'completed', task, day: '2026-12-28' });
    assert.equal(taskAnswer(call({ done: 'deleted', task }))?.done, 'deleted');
    for (const other of [{ todos: [task], total: 1 }, { error: 'No such task' }, { done: 'added' }, { done: 'added', task: { id: 't' } }, 'not json', 'null']) assert.equal(taskAnswer(call(other)), null, JSON.stringify(other));
    assert.equal(taskAnswer(call({ done: 'added', task }, { status: 'running' })), null);
    assert.equal(taskAnswer(call({ done: 'added', task }, { name: 'fs_read' })), null);

    const other = { ...call('x'), name: 'fs_read' };
    const same = [other];
    assert.equal(withTasks(same), same, 'an answer without tasks is left as it is');
    const rows = withTasks([call({ done: 'added', task }), other, call({ done: 'added', task: { ...task, id: 'u' } }), call({ done: 'changed', task })])!;
    assert.deepEqual(rows.map(row => 'card' in row), [false, false, true, true], 'one card for each task, at its last call');
    assert.equal(rows[1], other);
});

test('the words of a reminder, and one message for what was missed', () => {
    const due = dueReminder({ id: 't', day: '2026-12-28', title: 'Water', at: at('2026-12-28', '14:40'), remind: 10 })!;
    assert.match(reminderWords(due, NOW), /^In 10 minutes: Today, /);
    assert.doesNotMatch(reminderWords({ ...due, remind: 0 }, NOW), /^In/);
    assert.equal(reminderWords({ ...due, at: at('2026-12-28') }, NOW), 'Today');
    assert.deepEqual(dueReminder({ id: 't', day: null, title: 'Book', at: null, remind: 0, snoozed: true }), { id: 't', day: null, title: 'Book', at: null, remind: 0, snoozed: true });
    assert.equal(dueReminder({ id: 't' }), null);
    assert.equal(missedWords([due], NOW).title, 'Missed: Water');
    assert.equal(missedWords(['A', 'B', 'C', 'D', 'E'].map(title => ({ ...due, title })), NOW).text, 'A, B, C and 2 more');
    assert.equal(namesOf(['A', 'B', 'C', 'D']), 'A, B, C and D');
    assert.deepEqual([null, [], [5], [1440], [0, 60]].map(remindWords), ['Reminder as in Settings', 'No reminder', '5 minutes before', '1 day before', '2 reminders']);
    assert.deepEqual([dayWords('2026-12-29', '2026-12-28'), dayWords('2026-12-27', '2026-12-28')], ['Tomorrow', 'Yesterday']);
});

test('settings: a broken value falls back to its default alone, quiet hours go over midnight', () => {
    assert.deepEqual(readTaskSettings({ snooze: 0, quietFrom: '25:00', firstDay: 'sunday', tellFinished: true }), { ...TASK_SETTINGS, firstDay: 'sunday', tellFinished: true });
    assert.deepEqual(readTaskSettings('x'), TASK_SETTINGS);
    const night = { quiet: true, quietFrom: '22:00', quietTo: '07:00' };
    assert.deepEqual(['21:59', '22:00', '03:00', '07:00'].map(time => isQuiet(night, time)), [false, true, true, false]);
    assert.equal(isQuiet({ ...night, quiet: false }, '23:00'), false);
    assert.deepEqual([weekStartOf('sunday'), weekStartOf('system', 'de-DE'), weekStartOf('system', 'en-US')], [0, 1, 0]);
});

test('the calendar has only the weeks a month needs, and events beside each other are counted', () => {
    assert.deepEqual([calendarWeeks('month', '2026-02-10', 0).length, calendarWeeks('month', '2026-08-10', 1).length], [4, 6]);
    assert.deepEqual(calendarSpan('week', '2026-12-28', 0), { from: '2026-12-27', to: '2027-01-02' });
    assert.equal(shiftMonth('2027-01-31', 1), '2027-02-28');
    const event = (id: string, minutes: number | null): CalendarEvent => ({ id, day: '2026-12-28', minutes, title: id });
    const list = eventsByDay([event('c', 610), event('a', 600), event('b', 605), event('d', 700), event('all', null)]).get('2026-12-28')!;
    assert.deepEqual(list.map(one => one.id), ['all', 'a', 'b', 'c', 'd']);
    const { placed, more } = placeInDay(list, 2);
    assert.deepEqual([placed.map(({ event, lane }) => [event.id, lane]), more], [[['a', 0], ['b', 1], ['d', 0]], [{ minutes: 610, count: 1 }]]);
});

test('the address of the page', () => {
    assert.deepEqual([viewOfTasks('tasks'), viewOfTasks('tasks:list'), viewOfTasks('tasks:'), viewOfTasks('all')], [null, 'list', null, undefined]);
    assert.equal(tasksView('calendar'), 'tasks:calendar');
    const route = readWorkRoute('?workProject=p&workArea=tasks&workFolder=calendar');
    assert.deepEqual([route.area, route.trail], ['tasks', ['calendar']]);
});
