import { toast } from '@cluaiz/ui/feedback';
import { CepError } from '../../api/client/cep';
import { errorMessage } from '../../api/client/errors';
import { flowsApi } from '../../api/engine/automation';
import { decideApproval } from '../../api/engine/permission/approvals';
import { todosApi, type Todo, type TodoFields } from '../../api/engine/todos/todos.api';
import { workApi } from '../../api/engine/work/work.api';
import { decideChatApproval } from '../chat/approvals';
import { dayWords, dayOf, timeWords } from './days';
import { dismissTaskAlert } from './taskAlerts';
import { beginApproval, dropTodo, finishApproval, keepTodo, refreshTasks, useTasksStore, type Source } from './tasksStore';
import type { TaskRow } from './taskRows';

/** Does it and reads what changed; false when it did not work, which is said once. */
async function attempt(work: () => Promise<void>, sources: Source[]): Promise<boolean> {
    try { await work(); return true; }
    catch (error) {
        const stale = error instanceof CepError && /version|stale|conflict/i.test(`${error.message} ${JSON.stringify(error.data ?? '')}`);
        toast.error(stale ? 'This task was changed somewhere else meanwhile. The newest state is shown now; please do it again.' : errorMessage(error));
        return false;
    } finally { void refreshTasks(sources); }
}
const undo = (message: string, back: () => Promise<void>) => toast.success(message, { duration: 7000, action: { label: 'Undo', variant: 'secondary', onClick: () => void attempt(back, ['todos']) } });
const quoted = (title: string) => `“${title.length > 60 ? `${title.slice(0, 59)}…` : title}”`;
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const known = (todo: Todo) => {
    const { todos, done } = useTasksStore.getState(), stored = [...todos, ...done].find(one => one.id === todo.id);
    return stored && stored.version > todo.version ? stored : todo;
};

/** Only one day of a repeating task is ticked off */
export const complete = (row: TaskRow, done = true) => attempt(async () => {
    // A repeating task that was ended as a whole is opened again as a whole; without its day the Engine would end all of it
    const todo = row.todo!, day = todo.repeat && !todo.done_at ? row.on ?? todo.next?.day : undefined;
    keepTodo(await todosApi.complete(todo.id, done, day));
    if (done) {
        dismissTaskAlert(todo.id);
        undo(`Done: ${quoted(row.title)}`, async () => keepTodo(await todosApi.complete(todo.id, false, day)));
    }
}, ['todos']);

/** The same from a reminder, which knows only the names */
export const completeDay = (id: string, title: string, day: string | null) => attempt(async () => {
    const at = day ?? undefined;
    keepTodo(await todosApi.complete(id, true, at));
    dismissTaskAlert(id);
    undo(`Done: ${quoted(title)}`, async () => keepTodo(await todosApi.complete(id, false, at)));
}, ['todos']);
export const untick = (id: string, day?: string) => attempt(async () => { keepTodo(await todosApi.complete(id, false, day)); }, ['todos']);
export const bringBack = (id: string) => attempt(async () => { keepTodo(await todosApi.restore(id)); }, ['todos']);
export const snooze = (id: string, day: string | null, minutes: number) => attempt(async () => { await todosApi.snooze(id, minutes, day ?? undefined); dismissTaskAlert(id); }, ['todos']);

export const create = (fields: TodoFields & { title: string }) => attempt(async () => {
    keepTodo(await todosApi.create({ ...fields, ...(fields.date && { timezone: zone() }) }));
}, ['todos']);

export const change = (todo: Todo, fields: TodoFields) => attempt(async () => {
    keepTodo(await todosApi.update(todo.id, todo.version, { ...fields, ...((fields.date || fields.time) && { timezone: zone() }) }));
}, ['todos']);

export const remove = (todo: Todo) => attempt(async () => {
    await todosApi.remove(todo.id, known(todo).version);
    dropTodo(todo.id);
    dismissTaskAlert(todo.id);
    undo(`Deleted: ${quoted(todo.title)}`, async () => keepTodo(await todosApi.restore(todo.id)));
}, ['todos']);

/** To another day or time. Of a repeating task only this day goes there. */
export const moveTo = (row: TaskRow, date: string, time: string | null) => attempt(async () => {
    const todo = row.todo!, from = { date: row.day ?? null, time: row.time ?? null }, today = dayOf(Date.now());
    const where = `${dayWords(date, today)}${time ? `, ${timeWords(time)}` : ''}`;
    if (todo.repeat && row.on) {
        keepTodo(await todosApi.move(todo.id, row.on, { date, time }));
        undo(`${quoted(row.title)} is on ${where} this time. The other days stay.`, async () => keepTodo(await todosApi.move(todo.id, row.on!, { date: from.date!, time: from.time })));
    } else {
        const updated = await todosApi.update(todo.id, known(todo).version, { date, time, timezone: zone() });
        keepTodo(updated);
        undo(`${quoted(row.title)} is on ${where} now.`, async () => keepTodo(await todosApi.update(todo.id, known(updated).version, from)));
    }
}, ['todos']);

/** Everything that is late, to today; the time of the day is kept, so what is over already has none */
export const moveAllToday = (rows: TaskRow[]) => attempt(async () => {
    const today = dayOf(Date.now()), now = Date.now();
    for (const row of rows) {
        const time = row.time && new Date(`${today}T${row.time}:00`).getTime() > now ? row.time : null;
        keepTodo(row.todo!.repeat && row.on ? await todosApi.move(row.todo!.id, row.on, { date: today, time }) : await todosApi.update(row.todo!.id, known(row.todo!).version, { date: today, time }));
    }
}, ['todos']);

/** The card in the chat that asked shows the answer too; a brief cooldown keeps a double click from answering the next question */
export const answer = (row: TaskRow, yes: boolean): Promise<boolean> => {
    if (useTasksStore.getState().approvalCooldown) return Promise.resolve(false);
    beginApproval();
    return attempt(async () => {
        const id = row.question?.id ?? row.job?.approval?.approval_id;
        if (!id) return;
        if (row.question?.session_id) await decideChatApproval({ sessionId: row.question.session_id, requestId: id }, yes);
        else await decideApproval(yes, id);
    }, ['questions', 'runs', 'jobs']).finally(() => finishApproval(750));
};

export const stop = (row: TaskRow) => attempt(async () => {
    if (row.run?.task_id) await flowsApi.stop(row.run.task_id);
    else if (row.job && row.chat) await workApi.cancel({ session_id: row.chat, ...(row.home && { project_id: row.home }) }, row.job.task_id);
}, ['runs', 'jobs']);
export const canStop = (row: TaskRow) => row.state === 'running' && Boolean(row.run?.task_id || (row.job && row.chat));

export const runAgain = (row: TaskRow) => attempt(async () => {
    await flowsApi.run({ name: row.flow!.name }, undefined, row.flow!.home);
    toast.success(`Started again: ${row.flow!.name}`);
}, ['runs']);
