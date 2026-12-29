import { useEffect, useMemo, useRef, useState } from 'react';
import { calendarSpan, EventCalendar, type CalendarEvent, type CalendarPlace, type EventCalendarView } from '@cluaiz/ui/display';
import { Repeat, Workflow } from '@cluaiz/ui/icon/lucide';
import { Button } from '@cluaiz/ui/button';
import { errorMessage } from '../../api/client/errors';
import { EVERY_PLACE, flowsApi, type FlowRun, type Home } from '../../api/engine/automation';
import { todosApi, type Planned } from '../../api/engine/todos/todos.api';
import { releaseFeatures } from '../../core/releaseFeatures';
import { dateOf, dayOf, longDay, minutesOf, timeOf, timeWords } from './days';
import { calendarRows, inHome, matches, type TaskRow } from './taskRows';
import { moveTo } from './taskActions';
import { clearTaskDraft, TaskForm } from './TaskForm';
import { TaskLine } from './TaskLine';
import { OrphanTaskForm } from './TaskList';
import { useTaskSettings, weekStartOf } from './taskSettings';
import { useTasksStore } from './tasksStore';

interface Read { from: string; planned: Planned[]; runs: FlowRun[]; cut: boolean }
const RUNS = 200;

/** What is on the days on screen: the plan of the Engine, or, from an Engine without one, what ran on them. The next times are in the store. */
function useSpan(from: string, to: string, home: Home | undefined) {
    const { offered, todosRev, runsRev } = useTasksStore(), [read, setRead] = useState<Read | null>(null), [error, setError] = useState('');
    useEffect(() => {
        let alive = true;
        const ask = async (): Promise<Read> => {
            if (offered) { const { planned, cut } = await todosApi.between(from, to, home || undefined); return { from, planned, runs: [], cut }; }
            if (!releaseFeatures.automation || from > dayOf(Date.now())) return { from, planned: [], runs: [], cut: false };
            const page = await flowsApi.runsPage(undefined, undefined, undefined, home === undefined ? EVERY_PLACE : home, RUNS, { status: ['succeeded', 'failed', 'cancelled'], since: dateOf(from).toISOString() });
            return { from, planned: [], runs: page.runs, cut: Boolean(page.next) };
        };
        if (offered !== null) ask().then(found => { if (alive) { setRead(found); setError(''); } }, reason => { if (alive) setError(errorMessage(reason)); });
        return () => { alive = false; };
        // A changed task or a run whose state changed is on another day now
    }, [offered, from, to, home, todosRev, runsRev]);
    return { read: read?.from === from ? read : null, error };
}

const eventOf = (row: TaskRow): CalendarEvent => ({
    id: row.key, day: row.day!, minutes: row.time ? minutesOf(row.time) : null, title: row.times! > 1 ? `${row.title} (${row.times} times)` : row.title,
    look: row.kind === 'mine' ? 'filled' : 'dashed', icon: row.kind === 'mine' ? row.todo?.repeat ? <Repeat /> : undefined : <Workflow />,
    state: row.state === 'missed' ? 'late' : row.state === 'done' && row.kind === 'mine' || row.state === 'failed' || row.state === 'late' ? row.state as 'done' | 'failed' | 'late' : undefined,
    movable: row.kind === 'mine' && row.state !== 'done' && Boolean(row.todo),
    label: [row.title, row.time && timeWords(row.time), row.kind === 'automation' && 'Automation', row.state === 'failed' && 'Failed', row.state === 'late' && 'Overdue', row.state === 'missed' && 'Did not run', row.state === 'done' && 'Done', row.repeat].filter(Boolean).join(', '),
});

export function CalendarView({ home, words, now, placeOf }: { home: Home | undefined; words: string; now: number; placeOf: (row: TaskRow) => string | undefined }) {
    const { offered, todos, done, flows, places } = useTasksStore(), { firstDay, calendarView, set } = useTaskSettings();
    const today = dayOf(now), [day, setDay] = useState(today), [place, setPlace] = useState<CalendarPlace | null>(null), [adding, setAdding] = useState(false);
    const [editing, setEditing] = useState<{ id: string; key: string; row: TaskRow } | null>(null);
    const editingRef = useRef(editing);
    editingRef.current = editing;
    useEffect(() => () => { if (editingRef.current) clearTaskDraft(editingRef.current.id); }, []);
    const view = calendarView, weekStart = weekStartOf(firstDay), { from, to } = calendarSpan(view, day, weekStart), { read, error } = useSpan(from, to, home);
    const rows = useMemo(() => inHome(calendarRows({ planned: read?.planned ?? [], runs: read?.runs ?? [], todos, done, flows, places }, now), home)
        .filter(row => row.day! >= from && row.day! <= to && (!words || matches(row, words, placeOf(row) ?? ''))), [read, todos, done, flows, places, now, home, from, to, words, placeOf]);
    const events = useMemo(() => rows.map(eventOf), [rows]);
    // Under the last week of a month the form would open below the edge of the screen
    const opened = useRef<HTMLElement>(null);
    useEffect(() => { opened.current?.scrollIntoView({ block: 'nearest' }); }, [place, adding]);
    const choose = (next: CalendarPlace, add: boolean) => { setPlace(next); setAdding(add); };
    const inMonth = view === 'month', chosen = place ? rows.filter(row => row.day === place.day && (inMonth || place.minutes === null || row.time === timeOf(place.minutes))) : [];
    const activeEditKey = editing
        ? chosen.find(row => row.key === editing.key)?.key ?? chosen.find(row => row.todo?.id === editing.id)?.key ?? null
        : null;
    const move = (event: CalendarEvent, next: CalendarPlace) => {
        const row = rows.find(one => one.key === event.id);
        if (row) void moveTo(row, next.day, next.minutes === null ? null : timeOf(next.minutes));
    };
    const detail = place && <section ref={opened} aria-label={longDay(place.day)} className="scroll-my-md space-y-xs p-sm">
        <div className="flex items-center gap-sm px-sm">
            <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--text-primary)]">{longDay(place.day)}{place.minutes !== null && `, ${timeWords(timeOf(place.minutes))}`}</h3>
            {offered && !adding && <Button size="sm" variant="outline" onClick={() => setAdding(true)}>Add task</Button>}
            <Button size="sm" variant="ghost" onClick={() => setPlace(null)}>Close</Button>
        </div>
        {offered && adding && <TaskForm key={`${place.day} ${place.minutes}`} day={place.day} time={place.minutes === null ? null : timeOf(place.minutes)} home={home ?? null} fixedHome={home !== undefined} onDone={() => { setAdding(false); if (!chosen.length) setPlace(null); }} />}
        {editing && !activeEditKey && <OrphanTaskForm editing={editing} onDone={() => setEditing(null)} />}
        {chosen.length > 0 ? <ul className="max-h-96 overflow-y-auto">{chosen.map(row => <TaskLine key={row.key} row={row} now={now} dayKnown place={placeOf(row)}
            editing={row.key === activeEditKey} onEditingChange={next => setEditing(next && row.todo ? { id: row.todo.id, key: row.key, row } : null)} />)}</ul>
            : !(offered && adding) && !editing && <p className="px-sm pb-sm text-sm text-[var(--text-secondary)]">Nothing on this day.</p>}
    </section>;
    return <div className="space-y-sm">
        <EventCalendar view={view} onView={next => { set({ calendarView: next }); setPlace(null); }} day={day} onDay={next => { setDay(next); setPlace(null); }} now={now} weekStart={weekStart} events={events}
            selected={place} onSelect={next => place && next.day === place.day && next.minutes === place.minutes ? setPlace(null) : choose(next, true)} detail={detail}
            onOpen={event => choose({ day: event.day, minutes: inMonth ? null : event.minutes }, false)} onMove={offered ? move : undefined} />
        {error && <p role="alert" className="text-sm text-[var(--status-error)]">This part of the calendar could not be read: {error}</p>}
        {read?.cut && <p role="status" className="text-sm text-[var(--text-secondary)]">There is more in these days than is shown here. A week or a day shows more of it.</p>}
        {offered === false && to >= today && <p className="text-sm text-[var(--text-secondary)]">This Engine names only the next time of each automation. A newer one shows all its days.</p>}
    </div>;
}
