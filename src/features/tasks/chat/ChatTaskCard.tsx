import { useCallback, useEffect, useRef, useState } from 'react';
import { Badge, Card } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { CalendarDays, Clock, Pencil, Repeat, Trash2 } from '@cluaiz/ui/icon/lucide';
import { CepError } from '../../../api/client/cep';
import { todosApi, type Todo } from '../../../api/engine/todos/todos.api';
import { useSystemEventsStore } from '../../../store/engine/useSystemEventsStore';
import { dayOf, dayWords, timeWords } from '../days';
import { remindWords } from '../remind';
import { bringBack, complete, remove, untick } from '../taskActions';
import { openTasks } from '../taskNavigation';
import { doneTodoRow, openTodos } from '../taskRows';
import { TaskForm } from '../TaskForm';
import { dropTodo, refreshTasks, useNow, useTasksStore } from '../tasksStore';
import type { TaskAnswer } from './taskCalls';

const NOT_FOUND = -32004;
const HEAD = { added: 'Task added', changed: 'Task changed', moved: 'One day moved', completed: 'Ticked off', deleted: 'Task deleted' };

/** The task as it is now: the answer can be old, and the task can be changed on the page, in another chat or by the next message */
function useTodo(given: TaskAnswer['task'], gone: boolean) {
    const kept = useTasksStore(state => [...state.todos, ...state.done].find(one => one.id === given.id));
    const event = useSystemEventsStore(state => state.taskEvents.filter(one => one.name.startsWith('todo.') && one.data.id === given.id).at(-1)?.seq);
    // null: it was deleted. `fixed`: this Engine does not say, so the card shows the answer as it was and cannot change it.
    const [read, setRead] = useState<Todo | null | 'fixed' | undefined>(gone ? null : undefined);
    const look = useCallback(() => todosApi.get(given.id).then(setRead, error => {
        if (error instanceof CepError) {
            if (error.code === NOT_FOUND) { dropTodo(given.id); setRead(null); }
            else setRead('fixed');
        }
    }), [given.id]);
    useEffect(() => { void look(); }, [look, event, kept?.version]);
    const deleted = !kept && read === null;
    // The newest of what is known: a change comes back sooner than the next reading
    const newest = [kept, read && read !== 'fixed' ? read : undefined].filter(one => one !== undefined).sort((a, b) => b.version - a.version)[0];
    // A deleted task is still called by its last title, not by the one it had in the answer
    const last = useRef(given as Todo);
    if (newest) last.current = newest;
    return { todo: last.current, deleted, fixed: !kept && read === 'fixed', look };
}

/** What a chat did to a task, with the task under it: read at a glance whether day, time and repeat are what was meant, and put right here if not */
export function ChatTaskCard({ answer }: { answer: TaskAnswer }) {
    const { todo, deleted, fixed, look } = useTodo(answer.task, answer.done === 'deleted'), now = useNow(), today = dayOf(now);
    const [editing, setEditing] = useState(false), [busy, setBusy] = useState(false), [back, setBack] = useState(false);
    const run = async (work: Promise<unknown>) => { setBusy(true); await work; await look(); setBusy(false); };
    const over = Boolean(todo.done_at), row = over ? doneTodoRow(todo) : openTodos({ todos: [todo], planned: [] }, now).at(-1)!;
    const head = deleted ? HEAD.deleted : answer.done === 'completed' && back && !over ? 'Open again' : answer.done === 'completed' && answer.day ? `${HEAD.completed}: ${dayWords(answer.day, today)}`
        : answer.done === 'deleted' ? 'Task brought back' : HEAD[answer.done];
    const day = over ? todo.date ?? undefined : row.day, time = over ? todo.time : row.time;
    const ticked = answer.done === 'completed' && !back && (over || Boolean(answer.day));
    if (editing && !deleted) return <Card padding="none" className="text-base">
        <TaskForm row={row} onDone={() => { setEditing(false); void look(); }} /></Card>;
    return <Card padding="sm" role="group" aria-label={`${head}: ${todo.title}`} aria-busy={busy || undefined} className="space-y-sm">
        <div className="flex items-center gap-sm">
            <Badge size="sm" dot tone={deleted ? 'neutral' : 'success'}>{head}</Badge>
            {!deleted && !fixed && <Button size="sm" variant="ghost" className="ml-auto" onClick={() => openTasks(over ? undefined : todo.id)}>Open in Tasks</Button>}
        </div>
        <p className={`text-base font-semibold leading-5 [overflow-wrap:anywhere] ${deleted || over ? 'text-[var(--text-muted)] line-through' : 'text-[var(--text-primary)]'}`}>{todo.title}</p>
        {!deleted && <ul className="space-y-xs text-sm text-[var(--text-primary)]">
            {answer.done === 'moved' && answer.day && answer.date && <li>{dayWords(answer.day, today)} is on {dayWords(answer.date, today)}, {answer.time ? timeWords(answer.time) : 'whole day'} this time. The other days stay.</li>}
            <li className="flex items-center gap-sm"><CalendarDays size={14} aria-hidden="true" className="shrink-0 text-[var(--text-secondary)]" />
                {day ? `${(ticked && !over) || answer.done === 'moved' ? 'Next: ' : ''}${dayWords(day, today)}, ${time ? timeWords(time) : 'whole day'}` : 'No day'}{row.state === 'late' && <span className="text-[var(--status-error)]">Overdue</span>}</li>
            {row.repeat && <li className="flex items-center gap-sm"><Repeat size={14} aria-hidden="true" className="shrink-0 text-[var(--text-secondary)]" />{row.repeat}</li>}
            {todo.remind && <li className="flex items-center gap-sm"><Clock size={14} aria-hidden="true" className="shrink-0 text-[var(--text-secondary)]" />{todo.remind.length ? `Reminder: ${todo.remind.map(one => remindWords([one])).join(', ')}` : remindWords([])}</li>}
            {todo.note && <li className="line-clamp-3 text-[var(--text-secondary)] [overflow-wrap:anywhere]">{todo.note}</li>}
        </ul>}
        {!fixed && <div className="flex flex-wrap gap-sm">
            {deleted ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(bringBack(todo.id))}>Bring back</Button> : <>
                {ticked ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(untick(todo.id, over ? undefined : answer.day).then(worked => setBack(worked)))}>Not done</Button>
                    : !over && <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(complete(row))}>Done</Button>}
                {!over && <Button size="sm" variant="outline" className="gap-xs" disabled={busy} onClick={() => { void refreshTasks(['flows']); setEditing(true); }}><Pencil size={14} aria-hidden="true" />Edit</Button>}
                <Button size="sm" variant="outline" className="gap-xs" disabled={busy} onClick={() => void run(remove(todo))}><Trash2 size={14} aria-hidden="true" />{todo.repeat ? 'Delete every time' : 'Delete'}</Button>
            </>}
        </div>}
    </Card>;
}
