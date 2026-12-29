import { callCep } from '../../client/cep';
import { ApiError } from '../../client/errors';

/** Something a person has to do, as `todos.list` gives it. The Engine owns every time: which day a repeating one falls on is its answer. */
export interface Todo {
    id: string;
    title: string;
    note?: string | null;
    /** The day, "2026-12-29"; without one it has no time at all */
    date?: string | null;
    /** "11:00"; null: the whole day */
    time?: string | null;
    timezone?: string | null;
    /** RFC 5545 rule, such as "FREQ=DAILY" */
    repeat?: string | null;
    /** The rule in pieces, to be written in words; null: only the rule itself can be shown */
    repeat_text_parts?: RepeatParts | null;
    /** Minutes before; null: the default of the settings */
    remind?: number[] | null;
    project_id?: string | null;
    session_id?: string | null;
    message_id?: string | null;
    by?: 'user' | 'chat';
    /** The automation that was made from it */
    automation?: string | null;
    done_at?: string | null;
    created: string;
    updated: string;
    version: number;
    /** The next time it falls on that is not ticked off, and the last one that is over and still open, when the Engine says them */
    next?: TodoTime | null;
    overdue?: TodoTime | null;
}
/** `day` is the day the repeat gives and names this one time in every call; `date` is where it stands after it was moved */
export interface TodoTime { day: string; date?: string | null; time?: string | null; at?: string | null }

export interface RepeatParts {
    every: 'day' | 'week' | 'month' | 'year'; interval: number; weekdays: string[]; nth: { n: number; weekday: string }[];
    month_days: number[]; months: number[]; positions: number[]; count: number | null; until: string | null;
}

/** What a person can set. A field that is left out stays as it is. */
export type TodoFields = Partial<Pick<Todo, 'title' | 'note' | 'date' | 'time' | 'timezone' | 'repeat' | 'remind' | 'project_id'>>;

/** One time of a task or an automation, as `planned.between` gives it */
export interface Planned {
    kind: 'todo' | 'automation';
    id?: string;
    name?: string;
    title: string;
    /** The moment, RFC 3339 */
    at: string;
    /** The day the repeat gives; every call about this one time names it, also after it was moved */
    day: string;
    /** The day it stands on; the same as `day` when it was not moved */
    date?: string | null;
    all_day?: boolean;
    repeat_text_parts?: unknown;
    status?: string;
    project_id?: string | null;
}

export interface TodoPage { todos: Todo[]; next?: string | null; total?: number }
export interface PlannedPage { planned: Planned[]; /** Not everything between the two days is here */ cut: boolean }

const object = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.length > 0;
const invalid = (method: string) => new ApiError('Engine returned an invalid answer about tasks', 200, 'INVALID_TODOS_RESPONSE', method);

function todo(value: unknown, method: string): Todo {
    if (!object(value) || !text(value.id) || typeof value.title !== 'string' || typeof value.version !== 'number') throw invalid(method);
    return value as unknown as Todo;
}
/** A change answers with the task, alone or as `todo` */
const changed = async (method: string, params: object): Promise<Todo> => {
    const value = await callCep<unknown>(method, params);
    return todo(object(value) && object(value.todo) ? value.todo : value, method);
};
const offers = (group: string, method: string) => callCep<{ methods?: { name?: string }[] }>('rpc.discover', { group })
    .then(found => Boolean(found?.methods?.some(one => one?.name === method)));

/** The most rows that `planned.between` gives at once */
const MOST = 5000;

export const todosApi = {
    /** Whether this Engine keeps tasks for this sign-in. Throws when it gave no answer to that. */
    available: () => offers('todos', 'todos.list'),
    list: async (params: { status?: 'open' | 'done'; project_id?: string; query?: string; after?: string; limit?: number } = {}): Promise<TodoPage> => {
        const value = await callCep<unknown>('todos.list', params);
        if (!object(value) || !Array.isArray(value.todos)) throw invalid('todos.list');
        return { todos: value.todos.map(one => todo(one, 'todos.list')), next: text(value.next) ? value.next : null, total: typeof value.total === 'number' ? value.total : undefined };
    },
    /** Refused with -32004 when there is no such task, or not any more */
    get: (id: string) => changed('todos.get', { id }),
    create: (fields: TodoFields & { title: string }) => changed('todos.create', fields),
    update: (id: string, version: number, fields: TodoFields) => changed('todos.update', { id, version, ...fields }),
    remove: (id: string, version: number) => callCep<unknown>('todos.delete', { id, version }),
    restore: (id: string) => changed('todos.restore', { id }),
    /** `day`: only that day of a repeating task */
    complete: (id: string, done: boolean, day?: string) => changed('todos.complete', { id, done, ...(day && { day }) }),
    /** Moves one day of a repeating task; the others stay */
    move: (id: string, day: string, to: { date: string; time: string | null }) => changed('todos.move', { id, day, ...to }),
    snooze: (id: string, minutes: number, day?: string) => callCep<unknown>('todos.snooze', { id, minutes, ...(day && { day }) }),
    /** The days and the clock are those of this computer, also when the Engine runs in another time zone */
    between: async (from: string, to: string, project_id?: string): Promise<PlannedPage> => {
        const value = await callCep<unknown>('planned.between', { from, to, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, limit: MOST, ...(project_id && { project_id }) });
        const rows = object(value) ? value.planned : undefined;
        if (!object(value) || !Array.isArray(rows) || !rows.every(one => object(one) && text(one.day) && text(one.at) && (one.kind === 'todo' ? text(one.id) : text(one.name)))) throw invalid('planned.between');
        return { planned: rows as unknown as Planned[], cut: value.cut === true };
    },
    /** Reminders that came due while nobody listened */
    missed: async (): Promise<DueReminder[]> => {
        const value = await callCep<unknown>('todos.missed', {});
        if (!object(value) || !Array.isArray(value.missed)) throw invalid('todos.missed');
        return value.missed.map(dueReminder).filter(one => one !== null);
    },
    missedSeen: (ids?: string[]) => callCep<unknown>('todos.missed_seen', ids ? { ids } : {}),
};

/** `todo.due` of `system.events`. A task without a day has neither `day` nor `at`; it reminds after it was put off. */
export interface DueReminder { id: string; day: string | null; title: string; at: string | null; remind: number; snoozed: boolean }
export function dueReminder(value: unknown): DueReminder | null {
    if (!object(value) || !text(value.id) || !text(value.title)) return null;
    return { id: value.id, day: text(value.day) ? value.day : null, title: value.title, at: text(value.at) ? value.at : null, remind: typeof value.remind === 'number' ? value.remind : 0, snoozed: value.snoozed === true };
}
