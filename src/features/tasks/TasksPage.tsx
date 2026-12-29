import { useMemo, useState } from 'react';
import { BackButton, Button } from '@cluaiz/ui/button';
import { EmptyState, Skeleton } from '@cluaiz/ui/feedback';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown } from '@cluaiz/ui/select';
import { Folder } from '@cluaiz/ui/icon';
import { CalendarDays, CheckSquare, History, Plus, Rows3, Search, SlidersHorizontal } from '@cluaiz/ui/icon/lucide';
import { navigateTo } from '../../core/router';
import { CalendarView } from './CalendarView';
import { addDays, dateOf, dayOf, dayWords } from './days';
import { FinishedList } from './FinishedList';
import { KINDS } from './TaskLine';
import { TaskForm } from './TaskForm';
import { TaskList, usePlaceOf, type TaskGroup } from './TaskList';
import { moveAllToday } from './taskActions';
import type { TasksView } from './taskNavigation';
import { inHome, listOf, matches, todayOf, type TaskKind, type TaskRow } from './taskRows';
import { refreshTasks, SOURCE_WORDS, useNow, useTasksStore, useWatchTasks, type Source } from './tasksStore';

type GroupBy = 'date' | 'project' | 'kind';
const GROUPS: Record<GroupBy, string> = { date: 'By date', project: 'By project', kind: 'By kind' };
const ALL = '*';

/** Overdue, today, tomorrow, the next days, then month by month, and last what has no day */
function byDate(rows: TaskRow[], now: number): TaskGroup[] {
    const today = dayOf(now), groups = new Map<string, TaskGroup>();
    for (const row of rows) {
        const [id, title, dayKnown] = row.state === 'late' || row.state === 'missed' ? ['late', 'Overdue', false] : !row.day ? ['none', 'No day', false]
            : row.day <= addDays(today, 1) ? [row.day, dayWords(row.day, today), true] : row.day < addDays(today, 7) ? ['next', 'Next 7 days', false]
                : [row.day.slice(0, 7), dateOf(row.day).toLocaleDateString([], { month: 'long', year: 'numeric' }), false];
        const known = groups.get(id as string);
        if (known) known.rows.push(row); else groups.set(id as string, { id: id as string, title: title as string, dayKnown: dayKnown as boolean, late: id === 'late', rows: [row] });
    }
    // The month that has begun already stands after the next days
    return [...groups.values()].sort((a, b) => Number(b.late) - Number(a.late));
}

const Loading = () => <div role="status" aria-label="Reading the tasks" className="space-y-lg">{[0, 1, 2, 3, 4].map(at => <div key={at} className="flex items-center gap-md px-sm"><Skeleton className="h-5 w-5" /><Skeleton className="h-5 flex-1" /><Skeleton className="h-5 w-16" /></div>)}</div>;

/** Everything there is to do, from every source. `home`: only of one project or of Personal, inside it. */
export function TasksPage({ view, onView, home: fixed, onBack }: { view: TasksView; onView: (view: TasksView) => void; home?: { projectId?: string; name: string }; onBack?: () => void }) {
    useWatchTasks();
    const now = useNow(), state = useTasksStore(), { offered, places, projects, read, problems } = state;
    const [chosen, setChosen] = useState(ALL), [words, setWords] = useState(''), [group, setGroup] = useState<GroupBy>('date'), [finished, setFinished] = useState(false), [adding, setAdding] = useState(false);
    const home = fixed ? fixed.projectId ?? null : chosen === ALL ? undefined : chosen || null, placeOf = usePlaceOf(places, home !== undefined);
    const search = words.trim();
    const { today, list } = useMemo(() => {
        const only = (rows: TaskRow[]) => inHome(rows, home).filter(row => !search || matches(row, search, placeOf(row) ?? ''));
        const found = todayOf(state, now);
        return { today: { waiting: only(found.waiting), late: only(found.late), running: only(found.running), today: only(found.today), finished: only(found.finished) }, list: view === 'list' ? only(listOf(state, now)) : [] };
    }, [state, now, home, search, placeOf, view]);
    const mineLate = today.late.filter(row => row.todo && row.day !== dayOf(now)), ready = read.size === 5 || Object.keys(SOURCE_WORDS).every(source => read.has(source as Source));
    const nothing = !today.waiting.length && !today.late.length && !today.running.length && !today.today.length;
    const toMove = mineLate.length > 1 && <Button size="sm" variant="ghost" onClick={() => void moveAllToday(mineLate)}>Move all to today</Button>;
    const groups: TaskGroup[] = view === 'today' ? [
        { id: 'waiting', title: 'Waiting for you', rows: today.waiting }, { id: 'late', title: 'Overdue', rows: today.late, late: true, action: toMove },
        { id: 'running', title: 'Running now', rows: today.running }, { id: 'today', title: 'Today', rows: today.today, dayKnown: true, empty: nothing ? undefined : 'Nothing more is planned for today.' },
        { id: 'finished', title: 'Finished today', rows: today.finished, dayKnown: true },
    ] : group === 'date' ? byDate(list, now).map(one => one.late ? { ...one, action: toMove } : one)
        : group === 'project' ? places.map(place => ({ id: `in-${place.home ?? ''}`, title: place.name, rows: list.filter(row => (row.home ?? null) === place.home) }))
            : (Object.keys(KINDS) as TaskKind[]).map(kind => ({ id: kind, title: KINDS[kind].many, rows: list.filter(row => row.kind === kind) }));
    const empty = groups.every(one => !one.rows.length), broken = (Object.keys(problems) as Source[]).filter(source => problems[source]);
    const projectName = chosen === ALL ? 'All projects' : places.find(place => (place.home ?? '') === chosen)?.name ?? 'Personal';
    return <div style={{ fontFamily: 'var(--font-family)' }} className="flex h-full w-full min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)]">
        <header className="flex h-16 shrink-0 items-center gap-md border-b border-[var(--border-color)]/80 bg-[var(--bg-secondary)]/80 px-md sm:px-xl">
            {onBack && <BackButton onClick={onBack} label={`Back to ${fixed?.name ?? 'the project'}`} />}
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[var(--radius-lg)] border border-[var(--accent-color)]/25 bg-[var(--accent-color)]/10 text-[var(--accent-color)] max-sm:hidden"><CheckSquare size={20} aria-hidden="true" /></span>
            <div className="min-w-0"><h1 className="text-base font-extrabold tracking-tight sm:text-lg">Tasks</h1>{fixed && <p className="max-w-[7rem] truncate text-xs text-[var(--text-muted)] sm:max-w-[14rem]" title={fixed.name}>{fixed.name}</p>}</div>
            <div className="mx-auto min-w-[90px] max-w-md flex-1"><Input value={words} onChange={event => setWords(event.target.value)} placeholder="Search tasks" aria-label="Search tasks" leftIcon={<Search size={14} />} clearable onClear={() => setWords('')} clearLabel="Clear search" /></div>
            {offered && <Button size="sm" className="shrink-0 gap-xs" aria-expanded={adding} aria-label="New task" onClick={() => setAdding(!adding)}><Plus size={14} aria-hidden="true" /><span className="max-sm:hidden">New task</span></Button>}
        </header>
        <div className="flex shrink-0 flex-wrap items-center gap-sm border-b border-[var(--border-color)]/70 bg-[var(--bg-secondary)]/30 px-md py-sm sm:px-xl">
            <Tabs<TasksView> variant="pill" size="sm" overflow={false} aria-label="Tasks" value={view} onChange={onView} items={[{ id: 'today', label: 'Today', icon: CheckSquare }, { id: 'list', label: 'List', icon: Rows3 }, { id: 'calendar', label: 'Calendar', icon: CalendarDays }]} />
            <div className="ml-auto flex flex-wrap items-center gap-sm">
                {view === 'list' && <Button size="sm" variant={finished ? 'secondary' : 'ghost'} aria-pressed={finished} className="gap-xs" onClick={() => setFinished(!finished)}><History size={14} aria-hidden="true" />Finished</Button>}
                {view === 'list' && !finished && <Dropdown size="sm" trigger="chip" select="single" align="end" icon={SlidersHorizontal} label={GROUPS[group]} aria-label={`Groups: ${GROUPS[group]}`} value={group} onChange={next => setGroup(next as GroupBy)} options={(Object.keys(GROUPS) as GroupBy[]).filter(one => one !== 'project' || home === undefined).map(value => ({ value, label: GROUPS[value] }))} />}
                {!fixed && projects.length > 0 && <Dropdown size="sm" trigger="chip" select="single" align="end" icon={Folder} label={projectName} aria-label={`Show: ${projectName}`} value={chosen} onChange={setChosen} options={[{ value: ALL, label: 'All projects' }, ...places.map(place => ({ value: place.home ?? '', label: place.name }))]} />}
            </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-md py-lg sm:px-xl"><div className="mx-auto max-w-5xl space-y-lg">
            {adding && offered && <div className="rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]"><TaskForm home={home ?? null} fixedHome={home !== undefined} day={view === 'today' ? dayOf(now) : null} onDone={() => setAdding(false)} /></div>}
            {offered === false && <div role="note" className="flex flex-wrap items-center gap-sm rounded-[var(--radius-lg)] border border-[var(--border-color)] px-md py-sm text-sm text-[var(--text-secondary)]">
                <span className="min-w-0 flex-1 basis-64">Your own tasks and reminders need a newer Engine.</span>
                <Button size="sm" variant="outline" onClick={() => navigateTo({ isSettingsOpen: true, settingsTab: 'engine' })}>Open Engine settings</Button></div>}
            {broken.map(source => <div key={source} role="alert" className="flex flex-wrap items-center gap-sm text-sm text-[var(--status-error)]"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{SOURCE_WORDS[source]} could not be read: {problems[source]}</span><Button size="sm" variant="outline" onClick={() => void refreshTasks([source])}>Try again</Button></div>)}
            {view === 'calendar' ? <CalendarView home={home} words={search} now={now} placeOf={placeOf} /> : view === 'list' && finished ? <FinishedList home={home} words={search} now={now} placeOf={placeOf} />
                : !ready && empty ? <Loading /> : <>
                    <TaskList key={`${view} ${group}`} groups={groups} now={now} placeOf={placeOf} />
                    {empty && !broken.length && <EmptyState icon={<CheckSquare />} title={search ? 'Nothing matches' : view === 'today' ? 'Nothing to do today' : 'Nothing is planned'}
                        description={search ? undefined : offered ? 'Write down a task, or say in a chat: remind me of this every day at 9.' : 'Automations with a time and questions of the agents appear here.'}
                        action={!search && offered && !adding ? <Button size="sm" onClick={() => setAdding(true)}>New task</Button> : undefined} />}
                    {view === 'today' && state.cut && <p className="text-sm text-[var(--text-secondary)]">More automations ran today than are counted here.</p>}
                </>}
        </div></div>
    </div>;
}
