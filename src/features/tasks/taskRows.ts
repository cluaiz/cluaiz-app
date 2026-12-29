import type { FlowRun, FlowSummary, Home } from '../../api/engine/automation';
import type { PendingPermissionRequest } from '../../api/engine/permission/permission.types';
import type { Planned, Todo, TodoTime } from '../../api/engine/todos/todos.api';
import type { WorkJob } from '../../api/engine/work/work.api';
import { askOf, askText } from '../automation/approvals/asks';
import { idIn, placeOfRun, type Place } from '../automation/places/places';
import { clockOf, dayOf } from './days';
import { repeatWords } from './repeat';

export type TaskKind = 'mine' | 'automation' | 'agent' | 'question';
/** `late`: its time is over and it is not done. `missed`: an automation that did not run at its time. */
export type TaskState = 'open' | 'late' | 'missed' | 'running' | 'waiting' | 'done' | 'failed' | 'stopped';
export type FlowIn = FlowSummary & { home: Home };
export type Question = PendingPermissionRequest & { session_id?: string | null; project_id?: string | null; automation?: string | null };

/** One line of the page, whatever it comes from. */
export interface TaskRow {
    key: string;
    kind: TaskKind;
    state: TaskState;
    title: string;
    /** Its day and time; without a time it is for the whole day, without a day it has none */
    day?: string;
    time?: string | null;
    /** The day as the Engine names it: in another time zone it can be the one beside `day` */
    on?: string;
    /** For the order: the moment, or the end of the day */
    at: number;
    /** A project's id, null for Personal, undefined when nothing says it */
    home: Home | undefined;
    repeat?: string;
    /** Why it failed, how far it is, what is asked */
    text?: string;
    /** How many times the same thing happened, with the last one shown: runs of today, days not ticked off */
    times?: number;
    chat?: string;
    flow?: { name: string; home: Home };
    todo?: Todo;
    run?: FlowRun;
    job?: WorkJob;
    question?: Question;
}

export interface TaskSources {
    todos: Todo[]; done: Todo[]; planned: Planned[]; flows: FlowIn[]; runs: FlowRun[]; live: FlowRun[]; questions: Question[]; jobs: WorkJob[]; places: Place[];
}

const DAY = 86_400_000;
const endOf = (day: string) => new Date(`${day}T00:00:00`).getTime() + DAY - 1;
const momentOf = (day: string, time?: string | null) => time ? new Date(`${day}T${time}:00`).getTime() : endOf(day);
const NO_DAY = Number.MAX_SAFE_INTEGER;
/** The project a chat or a job names; the folder of Personal is no project */
export const homeOf = (id: string | null | undefined): Home => !id || id.startsWith('folder_') ? null : id;

/** One day of a task that is not ticked off */
function todoRow(todo: Todo, day: string | undefined, time: string | null | undefined, now: number, at = day ? momentOf(day, time) : NO_DAY, on = day): TaskRow {
    return { key: `todo:${todo.id}:${day ?? ''}`, kind: 'mine', state: at < now ? 'late' : 'open', title: todo.title, day, time, on, at, home: homeOf(todo.project_id),
        repeat: repeatWords(todo.repeat, todo.repeat_text_parts) || undefined, text: todo.note || undefined, chat: todo.session_id || undefined, todo };
}

const isDone = (one: Planned) => one.status === 'done';
/** The day and the time on this computer of something the Engine planned */
const placeOfPlanned = (one: Planned) => one.all_day ? { on: one.day, day: one.date ?? one.day, time: null, at: endOf(one.date ?? one.day) } : { on: one.day, day: dayOf(one.at), time: clockOf(one.at), at: new Date(one.at).getTime() };

const placeOfTime = (one: TodoTime) => one.at && one.time ? { on: one.day, day: dayOf(one.at), time: clockOf(one.at), at: new Date(one.at).getTime() }
    : { on: one.day, day: one.date ?? one.day, time: one.time ?? null, at: momentOf(one.date ?? one.day, one.time) };

/** The own tasks that are open, each once: what is late, and the next time. The days of a repeating one come from the Engine. */
export function openTodos({ todos, planned }: Pick<TaskSources, 'todos' | 'planned'>, now: number): TaskRow[] {
    const days = new Map<string, Planned[]>();
    for (const one of planned) if (one.kind === 'todo' && one.id && !isDone(one)) days.set(one.id, [...days.get(one.id) ?? [], one]);
    return todos.flatMap(todo => {
        const known = (days.get(todo.id) ?? []).map(placeOfPlanned).sort((a, b) => a.at - b.at);
        if (!todo.repeat) {
            const [first] = known;
            return [first ? todoRow(todo, first.day, first.time, now, first.at, first.on) : todoRow(todo, todo.date ?? undefined, todo.time, now)];
        }
        const over = known.filter(one => one.at < now), next = known.find(one => one.at >= now) ?? (todo.next ? placeOfTime(todo.next) : undefined);
        const rows: TaskRow[] = [];
        // Whether it is late is the Engine's answer when it gives one: a day that was left out before one that is ticked off is not
        const last = todo.overdue === undefined ? over.at(-1) : todo.overdue ? placeOfTime(todo.overdue) : undefined;
        if (last) rows.push({ ...todoRow(todo, last.day, last.time, now, last.at, last.on), times: Math.max(1, over.length) });
        if (next) rows.push(todoRow(todo, next.day, next.time, now, next.at, next.on));
        // Its days are further away than what was asked for: it is in the list without one, and its repeat says when
        else if (!last) rows.push(todoRow(todo, todo.date && momentOf(todo.date, todo.time) >= now ? todo.date : undefined, todo.time, now));
        return rows;
    });
}

function flowRow(name: string, title: string, home: Home, at: string, state: TaskState = 'open', text?: string): TaskRow {
    const ms = new Date(at).getTime();
    return { key: `flow:${idIn(home, name)}:${Number.isFinite(ms) ? ms : at}`, kind: 'automation', state, title, day: dayOf(at), time: clockOf(at), at: ms, home, text, flow: { name, home } };
}
const FLOW_STATE: Record<string, TaskState> = { queued: 'running', done: 'done', succeeded: 'done', failed: 'failed', missed: 'missed', running: 'running', waiting: 'waiting', cancelled: 'stopped' };

/** Every time an automation is planned for: from the Engine's plan, else the one next time each automation names */
export function plannedFlows({ planned, flows }: Pick<TaskSources, 'planned' | 'flows'>): TaskRow[] {
    const rows = planned.filter(one => one.kind === 'automation' && one.name).map(one => flowRow(one.name!, one.title || one.name!, homeOf(one.project_id), one.at, FLOW_STATE[one.status ?? ''] ?? 'open'));
    // Two triggers of one automation at the same moment are one time
    const known = new Set<string>(), each = rows.filter(row => !known.has(row.key) && known.add(row.key));
    for (const flow of flows) for (const trigger of flow.enabled ? flow.triggers ?? [] : []) {
        if (!trigger.next_at || trigger.status === 'waiting_for_permission') continue;
        const row = flowRow(flow.name, flow.name, flow.home, trigger.next_at);
        if (!known.has(row.key)) { known.add(row.key); each.push(row); }
    }
    return each.sort((a, b) => a.at - b.at);
}

const RUN_STATE: Record<FlowRun['status'], TaskState> = { queued: 'running', running: 'running', waiting: 'waiting', succeeded: 'done', failed: 'failed', cancelled: 'stopped' };
export function runRow(run: FlowRun, places: Place[]): TaskRow {
    const at = run.finished_at ?? run.started_at ?? run.created_at, state = RUN_STATE[run.status];
    const home = placeOfRun(run, places)?.home;
    const until = run.waiting_for?.until;
    return { key: `run:${run.run_id}`, kind: 'automation', state: state === 'waiting' ? 'running' : state, title: run.automation, day: dayOf(at), time: clockOf(at), at: new Date(at).getTime(), home, run,
        flow: { name: run.automation, home: home ?? null },
        text: state === 'failed' ? run.error?.message : run.status === 'queued' ? 'Waits for its turn' : run.status === 'waiting' ? until ? `Goes on at ${new Date(until).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}` : 'Waits for something to happen'
            : run.status === 'running' && run.steps_done ? `${run.steps_done} ${run.steps_done === 1 ? 'step' : 'steps'} done` : undefined };
}

/** The same automation with the same end is one line: the last time, and how many times */
export function resultRows(runs: FlowRun[], places: Place[]): TaskRow[] {
    const rows = new Map<string, TaskRow>();
    for (const run of runs) {
        const row = runRow(run, places), key = [row.day, row.home, run.automation, row.state].join('\n'), known = rows.get(key);
        if (!known) rows.set(key, { ...row, times: 1 });
        else rows.set(key, { ...(row.at > known.at ? row : known), times: known.times! + 1 });
    }
    return [...rows.values()];
}

const chatOf = (job: WorkJob) => job.session_id.split('/')[0];
export function jobRow(job: WorkJob & { project_id?: string | null }): TaskRow {
    const at = job.ended_at ?? job.created_at;
    const state: TaskState = job.status === 'completed' ? 'done' : job.status === 'failed' ? 'failed' : job.status === 'cancelled' ? 'stopped' : 'running';
    return { key: `job:${job.task_id}`, kind: 'agent', state, title: job.title, day: dayOf(at), time: clockOf(at), at: new Date(at).getTime(), home: job.project_id === undefined ? undefined : homeOf(job.project_id),
        text: (state === 'failed' ? job.reason : state === 'running' ? job.text : undefined) || undefined, chat: chatOf(job), job };
}

/** What waits for a yes. An approval step of a run and the request of a job are the same question as the one in the list. */
export function questionRows({ questions, live, jobs, places }: Pick<TaskSources, 'questions' | 'live' | 'jobs' | 'places'>): TaskRow[] {
    const rows = questions.map((item): TaskRow => {
        const ask = askOf(item, live, places), words = askText(item), job = jobs.find(one => one.approval?.approval_id === item.id);
        const flow = item.automation ?? (ask.run || item.principal.startsWith('automation:') ? ask.automation : null);
        const home = item.project_id !== undefined ? homeOf(item.project_id) : ask.home;
        return { key: `ask:${item.id}`, kind: 'question', state: 'waiting', title: words.title, text: words.text, day: dayOf(item.created_at), time: clockOf(item.created_at), at: new Date(item.created_at).getTime(), home,
            question: item, run: ask.run, job, chat: item.session_id?.split('/')[0] ?? (job && chatOf(job)), ...(flow && home !== undefined && { flow: { name: flow, home } }) };
    });
    const known = new Set(questions.map(item => item.id));
    for (const job of jobs) {
        if (!job.approval || job.status !== 'input_required' || known.has(job.approval.approval_id)) continue;
        rows.push({ ...jobRow(job), key: `ask:${job.approval.approval_id}`, kind: 'question', state: 'waiting', title: `Use ${job.approval.tool}`, text: job.title });
    }
    // The question of an approval step is gone when the Engine started again since; the run still waits
    for (const run of live) {
        if (run.status !== 'waiting' || run.waiting_for?.kind !== 'approval' || rows.some(row => row.run?.run_id === run.run_id)) continue;
        rows.push({ ...runRow(run, places), key: `ask:${run.run_id}`, kind: 'question', state: 'waiting', title: run.waiting_for.question ?? run.automation, text: 'Open the automation to go on with it.' });
    }
    return rows.sort((a, b) => a.at - b.at);
}

export function doneTodoRow(todo: Todo): TaskRow {
    const at = todo.done_at ?? todo.updated;
    return { ...todoRow(todo, dayOf(at), clockOf(at), Infinity, new Date(at).getTime()), state: 'done', key: `done:${todo.id}` };
}
/** A day of a repeating task that is ticked off */
function donePlanned(planned: Planned[], todos: Todo[]): TaskRow[] {
    const known = new Map(todos.map(todo => [todo.id, todo]));
    return planned.filter(one => one.kind === 'todo' && isDone(one) && known.get(one.id!)?.repeat).map(one => {
        const { day, time, at, on } = placeOfPlanned(one);
        return { ...todoRow(known.get(one.id!)!, day, time, Infinity, at, on), state: 'done' as const };
    });
}

const byTime = (a: TaskRow, b: TaskRow) => a.at - b.at || a.title.localeCompare(b.title);
const newest = (a: TaskRow, b: TaskRow) => b.at - a.at;
export interface Today { waiting: TaskRow[]; late: TaskRow[]; running: TaskRow[]; today: TaskRow[]; finished: TaskRow[] }

export function todayOf(from: TaskSources, now: number): Today {
    const today = dayOf(now), open = openTodos(from, now), flows = plannedFlows(from), asked = questionRows(from);
    // A run that waits for a yes stands under what waits, not a second time as work
    const asking = new Set(asked.flatMap(row => [row.run?.run_id, row.job?.task_id]));
    return {
        waiting: asked,
        late: [...open.filter(row => row.state === 'late'), ...flows.filter(row => row.state === 'missed')].sort(byTime),
        running: [...from.live.filter(run => !asking.has(run.run_id)).map(run => runRow(run, from.places)),
            ...from.jobs.filter(job => !job.ended_at && !asking.has(job.task_id) && job.status === 'working').map(jobRow)].sort(newest),
        today: [...open.filter(row => row.day === today && row.state === 'open'), ...flows.filter(row => row.day === today && row.state === 'open' && row.at >= now)].sort(byTime),
        // What failed is seen first
        finished: [...resultRows(from.runs, from.places), ...from.jobs.filter(job => job.ended_at).map(jobRow), ...from.done.map(doneTodoRow), ...donePlanned(from.planned, from.todos)]
            .filter(row => row.day === today).sort((a, b) => Number(b.state === 'failed') - Number(a.state === 'failed') || newest(a, b)),
    };
}

/** The list: every open task and every automation with a time, each once with its next time */
export function listOf(from: TaskSources, now: number): TaskRow[] {
    const seen = new Set<string>();
    const flows = plannedFlows(from).filter(row => {
        if (row.state === 'missed') return true;
        const id = idIn(row.home ?? null, row.flow!.name);
        if (row.state !== 'open' || row.at < now || seen.has(id)) return false;
        seen.add(id);
        return true;
    });
    return [...openTodos(from, now), ...flows].sort(byTime);
}

export const inHome = (rows: TaskRow[], home: Home | undefined): TaskRow[] => home === undefined ? rows : rows.filter(row => row.home === home);
/** What needs the person: the number on the Tasks line */
export const needsYou = (from: TaskSources, now: number): number => { const { waiting, late } = todayOf(from, now); return waiting.length + late.length; };

/** More times than this on one day are one line with their number */
const APART = 3;
/** What stands on the days of a calendar: one line for each time. `runs` only for an Engine without a plan, which knows just the next time and what ran. */
export function calendarRows({ planned, todos, done, flows, runs, places }: Pick<TaskSources, 'planned' | 'todos' | 'done' | 'flows' | 'runs' | 'places'>, now: number): TaskRow[] {
    const known = new Map([...done, ...todos].map(todo => [todo.id, todo]));
    const mine = planned.filter(one => one.kind === 'todo').map((one): TaskRow => {
        const { day, time, at, on } = placeOfPlanned(one), todo = known.get(one.id!);
        return { key: `todo:${one.id}:${on}`, kind: 'mine', title: one.title, day, time, at, on, home: homeOf(one.project_id), repeat: repeatWords(todo?.repeat) || undefined, text: todo?.note || undefined,
            chat: todo?.session_id || undefined, todo, state: isDone(one) ? 'done' : at < now ? 'late' : 'open' };
    });
    const days = new Map<string, TaskRow[]>();
    for (const row of plannedFlows({ planned, flows })) {
        const key = `${idIn(row.home ?? null, row.flow!.name)}\n${row.day}\n${row.state}`;
        days.set(key, [...days.get(key) ?? [], row]);
    }
    const own = [...days.values()].flatMap(rows => rows.length > APART ? [{ ...rows[0], times: rows.length }] : rows);
    return [...mine, ...own, ...resultRows(runs, places)].sort(byTime);
}

export const matches = (row: TaskRow, words: string, placeName: string): boolean => {
    const text = `${row.title} ${row.text ?? ''} ${row.flow?.name ?? ''} ${placeName}`.toLowerCase();
    return words.toLowerCase().split(/\s+/).every(word => text.includes(word));
};
