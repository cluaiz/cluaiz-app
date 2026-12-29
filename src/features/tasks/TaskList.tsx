import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '@cluaiz/ui/button';
import { clearTaskDraft, TaskForm } from './TaskForm';
import { TaskLine } from './TaskLine';
import { useTaskFocus } from './taskNavigation';
import { useTasksStore } from './tasksStore';
import type { TaskRow } from './taskRows';

export interface TaskGroup { id: string; title: string; rows: TaskRow[]; dayKnown?: boolean; late?: boolean; action?: ReactNode; /** Said under the heading when it has no rows; without it an empty group is not there */ empty?: string }
/** Drawn at first, and more each time the end comes near: 1,000 tasks stay quick */
const STEP = 60;

/** Keeps an open form visible when the task moves out of all currently shown rows */
export function OrphanTaskForm({ editing, onDone }: { editing: { id: string; row: TaskRow }; onDone: () => void }) {
    const live = useTasksStore(state => [...state.todos, ...state.done].find(one => one.id === editing.id));
    return <div className="rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]">
        <TaskForm row={live ? { ...editing.row, todo: live } : editing.row} onDone={onDone} />
    </div>;
}

/** Groups of tasks under each other, with their number */
export function TaskList({ groups, now, placeOf }: { groups: TaskGroup[]; now: number; placeOf: (row: TaskRow) => string | undefined }) {
    const shown = groups.filter(group => group.rows.length || group.empty), total = shown.reduce((sum, group) => sum + group.rows.length, 0);
    const [most, setMost] = useState(STEP), end = useRef<HTMLDivElement>(null);
    const [editing, setEditing] = useState<{ id: string; key: string; row: TaskRow } | null>(null);
    const editingRef = useRef(editing);
    editingRef.current = editing;
    useEffect(() => () => { if (editingRef.current) clearTaskDraft(editingRef.current.id); }, []);
    useEffect(() => {
        const mark = end.current;
        if (!mark || most >= total) return;
        const watch = new IntersectionObserver(([seen]) => { if (seen.isIntersecting) setMost(count => count + STEP); }, { rootMargin: '600px' });
        watch.observe(mark);
        return () => watch.disconnect();
    }, [most, total]);
    const focus = useTaskFocus(state => state.id);
    useEffect(() => {
        const at = focus ? groups.flatMap(group => group.rows).findIndex(row => row.todo?.id === focus) : -1;
        if (at >= 0) setMost(count => Math.max(count, at + STEP));
    }, [focus, groups]);
    const allRows = shown.flatMap(group => group.rows);
    const activeEditKey = editing
        ? allRows.find(row => row.key === editing.key)?.key ?? allRows.find(row => row.todo?.id === editing.id)?.key ?? null
        : null;
    let left = most;
    return <div className="space-y-xl">
        {editing && !activeEditKey && <OrphanTaskForm editing={editing} onDone={() => setEditing(null)} />}
        {shown.map(group => {
            if (left <= 0) return null;
            const rows = group.rows.slice(0, left);
            left -= rows.length;
            return <section key={group.id} aria-labelledby={`tasks-${group.id}`}>
                <div className="mb-xs flex min-h-8 items-center gap-sm border-b border-[var(--border-color)] px-sm">
                    <h2 id={`tasks-${group.id}`} className={`text-sm font-semibold ${group.late ? 'text-[var(--status-error)]' : 'text-[var(--text-primary)]'}`}>{group.title}</h2>
                    <span className="text-sm tabular-nums text-[var(--text-muted)]">{group.rows.length}</span>
                    <span className="ml-auto">{group.action}</span>
                </div>
                {rows.length ? <ul>{rows.map(row => <TaskLine key={row.key} row={row} now={now} dayKnown={group.dayKnown} place={placeOf(row)}
                    editing={row.key === activeEditKey} onEditingChange={next => setEditing(next && row.todo ? { id: row.todo.id, key: row.key, row } : null)} />)}</ul>
                    : <p className="px-sm py-sm text-sm text-[var(--text-secondary)]">{group.empty}</p>}
            </section>;
        })}
        {most < total && <div ref={end} className="flex justify-center"><Button size="sm" variant="ghost" onClick={() => setMost(count => count + STEP)}>Show more</Button></div>}
    </div>;
}

/** The same function as long as the names are the same, so that a row is not drawn again for nothing */
export function usePlaceOf(places: { home: string | null; name: string }[], one: boolean): (row: TaskRow) => string | undefined {
    return useMemo(() => {
        const names = new Map(places.map(place => [place.home, place.name]));
        return row => one || row.home === undefined ? undefined : names.get(row.home);
    }, [places, one]);
}
