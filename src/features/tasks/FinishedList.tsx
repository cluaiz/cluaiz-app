import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { EmptyState, Spinner } from '@cluaiz/ui/feedback';
import { errorMessage } from '../../api/client/errors';
import { EVERY_PLACE, flowsApi, type FlowRun, type Home } from '../../api/engine/automation';
import { todosApi, type Todo } from '../../api/engine/todos/todos.api';
import { releaseFeatures } from '../../core/releaseFeatures';
import { dayWords, dayOf } from './days';
import { doneTodoRow, inHome, jobRow, matches, resultRows, type TaskRow } from './taskRows';
import { TaskList, type TaskGroup } from './TaskList';
import { useTasksStore } from './tasksStore';

const PAGE = 100;
interface Read { runs: FlowRun[]; todos: Todo[]; /** Where older ones go on; null: there are none */ nextRun: string | null; nextTodo: string | null }

/** What is over, newest first: runs that worked or failed, own tasks that are ticked off, agents that ended. Older ones are read when asked for. */
export function FinishedList({ home, words, now, placeOf }: { home: Home | undefined; words: string; now: number; placeOf: (row: TaskRow) => string | undefined }) {
    const { offered, places, jobs, runs: latest, done } = useTasksStore();
    const [read, setRead] = useState<Read | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false), round = useRef(0);
    const more = useCallback(async (from: Read | null) => {
        const mine = ++round.current;
        setBusy(true);
        try {
            const [runs, todos] = await Promise.all([
                releaseFeatures.automation && (!from || from.nextRun) ? flowsApi.runsPage(undefined, from?.nextRun ?? undefined, undefined, home === undefined ? EVERY_PLACE : home, PAGE, { status: ['succeeded', 'failed', 'cancelled'] }) : null,
                offered && (!from || from.nextTodo) ? todosApi.list({ status: 'done', limit: PAGE, ...(from?.nextTodo && { after: from.nextTodo }), ...(home && { project_id: home }) }) : null]);
            if (mine !== round.current) return;
            setRead({ runs: [...from?.runs ?? [], ...runs?.runs ?? []], todos: [...from?.todos ?? [], ...todos?.todos ?? []], nextRun: runs?.next ?? null, nextTodo: todos?.next ?? null });
            setError('');
        } catch (reason) { if (mine === round.current) setError(errorMessage(reason)); }
        if (mine === round.current) setBusy(false);
    }, [home, offered]);
    // What ended meanwhile is in the store already; a new place or Engine is read from the start
    useEffect(() => { setRead(null); void more(null); return () => { round.current++; }; }, [more]);
    const groups = useMemo((): TaskGroup[] => {
        if (!read) return [];
        const gone = new Set(useTasksStore.getState().todos.map(todo => todo.id));
        const runs = [...new Map([...latest, ...read.runs].map(run => [run.run_id, run])).values()], todos = [...new Map([...read.todos, ...done].map(todo => [todo.id, todo])).values()].filter(todo => !gone.has(todo.id));
        // Two lists of different age: what is older than the end of one of them is held back until that one is read further
        const last = Math.max(read.nextRun ? new Date(read.runs.at(-1)!.created_at).getTime() : 0, read.nextTodo ? new Date(read.todos.at(-1)!.done_at ?? 0).getTime() : 0);
        const rows = inHome([...resultRows(runs, places), ...jobs.filter(job => job.ended_at).map(jobRow), ...todos.map(doneTodoRow)], home)
            .filter(row => row.at >= last && (!words || matches(row, words, placeOf(row) ?? ''))).sort((a, b) => b.at - a.at);
        const today = dayOf(now), days = new Map<string, TaskRow[]>();
        for (const row of rows) days.set(row.day!, [...days.get(row.day!) ?? [], row]);
        return [...days].map(([day, list]) => ({ id: day, title: dayWords(day, today), rows: list, dayKnown: true }));
    }, [read, latest, done, jobs, places, home, words, now, placeOf]);
    const older = read && (read.nextRun || read.nextTodo);
    if (!read && !error) return <div className="flex justify-center p-xl"><Spinner /></div>;
    return <div className="space-y-lg">
        <TaskList groups={groups} now={now} placeOf={placeOf} />
        {!groups.length && !error && <EmptyState title={words ? 'Nothing finished matches' : 'Nothing is finished yet'} description={older ? 'Older entries are not searched yet.' : words ? undefined : 'Tasks you tick off and runs of automations are kept here.'} />}
        {error && <p role="alert" className="text-sm text-[var(--status-error)]">Could not be read: {error}</p>}
        {(older || error) && <div className="flex justify-center"><Button size="sm" variant="outline" disabled={busy} onClick={() => void more(read)}>{error ? 'Try again' : 'Show older'}</Button></div>}
    </div>;
}
