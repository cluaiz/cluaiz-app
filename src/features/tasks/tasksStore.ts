import { useEffect, useMemo, useState } from 'react';
import { create } from 'zustand';
import { CepError } from '../../api/client/cep';
import { errorMessage } from '../../api/client/errors';
import { EVERY_PLACE, flowsApi, type FlowRun, type RunStatus } from '../../api/engine/automation';
import { fsApi } from '../../api/engine/fs';
import { listApprovals } from '../../api/engine/permission/approvals';
import { projectsApi, type EngineProject } from '../../api/engine/projects/projects.api';
import { todosApi, type Planned, type Todo } from '../../api/engine/todos/todos.api';
import { workApi, type WorkJob } from '../../api/engine/work/work.api';
import { releaseFeatures } from '../../core/releaseFeatures';
import { useChatStore } from '../../store/chat/useChatStore';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { useSystemEventsStore } from '../../store/engine/useSystemEventsStore';
import { fewAtOnce, placesFrom } from '../automation/places/places';
import { useProfileAccess } from '../profile/ProfileAccessState';
import { addDays, dayOf } from './days';
import { needsYou, type FlowIn, type TaskSources } from './taskRows';

export type Source = 'todos' | 'flows' | 'runs' | 'questions' | 'jobs';
const ALL: Source[] = ['todos', 'flows', 'runs', 'questions', 'jobs'];
export const SOURCE_WORDS: Record<Source, string> = { todos: 'Your tasks', flows: 'The automations', runs: 'The runs of the automations', questions: 'What waits for a yes', jobs: 'The work of the agents' };

interface TasksState extends TaskSources {
    /** Whether the Engine keeps own tasks (`todos.*`); null: not known yet */
    offered: boolean | null;
    projects: EngineProject[];
    /** The sources that were read at least once */
    read: ReadonlySet<Source>;
    problems: Partial<Record<Source, string>>;
    /** Not every run of today, or not everything that is planned, is here */
    cut: boolean;
    /** Counts the Engines and sign-ins: an answer for an earlier one is left out */
    epoch: number;
    todosRev: number;
    runsRev: number;
    /** Brief lock after answering an approval so a double click never answers the next question */
    approvalCooldown: boolean;
}
const EMPTY = { offered: null, todos: [], done: [], planned: [], flows: [], runs: [], live: [], questions: [], jobs: [], places: placesFrom([], []), projects: [], read: new Set<Source>(), problems: {}, cut: false, todosRev: 0, runsRev: 0, approvalCooldown: false };
export const useTasksStore = create<TasksState>(() => ({ ...EMPTY, epoch: 0 }));
const get = useTasksStore.getState, set = useTasksStore.setState;
let runsSig = '';
let approvalTimer: ReturnType<typeof setTimeout> | undefined;
export function beginApproval(): void {
    clearTimeout(approvalTimer);
    set({ approvalCooldown: true });
}
export function finishApproval(ms = 750): void {
    clearTimeout(approvalTimer);
    approvalTimer = setTimeout(() => { approvalTimer = undefined; set({ approvalCooldown: false }); }, ms);
}

const PAGE = 200;
/** Days asked for around today: what a repeating task missed, and its next time */
const BACK = 7, AHEAD = 35;
const LIVE: RunStatus[] = ['queued', 'running', 'waiting'];
const OVER: RunStatus[] = ['succeeded', 'failed', 'cancelled'];
/** Runs of one day that are read at most, 200 at a time */
const RUN_PAGES = 5;

/** Not there, or not for this sign-in: nothing to show and nothing to complain about */
const notOffered = (error: unknown) => error instanceof CepError && (error.code === -32601 || error.code === -32002);

async function readTodos(): Promise<Partial<TasksState>> {
    let offered = get().offered;
    if (offered === null) offered = await todosApi.available().catch(error => { if (error instanceof CepError) return false; throw error; });
    if (!offered) return { offered, todos: [], done: [], planned: [] };
    const today = dayOf(Date.now()), todos: Todo[] = [];
    let after: string | undefined;
    do {
        const page = await todosApi.list({ status: 'open', limit: PAGE, after });
        todos.push(...page.todos);
        after = page.next && page.next !== after ? page.next : undefined;
    } while (after);
    // Asked apart: an answer that is too long loses its end, and an automation of every minute must not push today out of it
    const [done, ...planned] = await Promise.all([todosApi.list({ status: 'done', limit: PAGE }), todosApi.between(addDays(today, -BACK), addDays(today, -1)), todosApi.between(today, today), todosApi.between(addDays(today, 1), addDays(today, AHEAD))]);
    return { offered, todos, done: done.todos, planned: planned.flatMap(part => part.planned) };
}

async function readFlows(): Promise<Partial<TasksState>> {
    if (!releaseFeatures.automation) return { flows: [] };
    const [listed, folder] = await Promise.all([projectsApi.list(), fsApi.getWorkspace().catch(() => null)]);
    const places = placesFrom(listed.projects, folder ? [folder.defaultWorkspace, folder.workspace] : []);
    const flows = new Map<string, FlowIn>();
    let failed: unknown;
    await fewAtOnce(places, 4, async ({ home }) => {
        try {
            for (const flow of await flowsApi.list(undefined, home)) {
                // The folder open in the Engine can be a project's own: its automations are then listed twice
                const known = flows.get(flow.path);
                if (!known || known.home === null) flows.set(flow.path, { ...flow, home });
            }
        } catch (error) { failed = error; }
    });
    if (failed && !flows.size) throw failed;
    return { flows: [...flows.values()], places, projects: listed.projects };
}

async function readRuns(): Promise<Partial<TasksState>> {
    if (!releaseFeatures.automation) return { runs: [], live: [] };
    const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
    // A run that went on over midnight began yesterday
    const since = new Date(midnight.getTime() - 86_400_000).toISOString();
    const live = (await flowsApi.runsPage(undefined, undefined, undefined, EVERY_PLACE, PAGE, { status: LIVE })).runs, runs: FlowRun[] = [];
    let after: string | undefined;
    for (let page = 0; page < RUN_PAGES; page++) {
        const answer = await flowsApi.runsPage(undefined, after, undefined, EVERY_PLACE, PAGE, { status: OVER, since });
        runs.push(...answer.runs);
        after = answer.next ?? undefined;
        if (!after || new Date(answer.runs.at(-1)?.created_at ?? 0) < midnight) { after = undefined; break; }
    }
    return { live, runs, cut: Boolean(after) };
}

/** An Engine that gives the work of one chat only is asked for the chats of the last day */
const LAST_CHATS = 12;
async function readJobs(): Promise<Partial<TasksState>> {
    let jobs: WorkJob[];
    try { jobs = await workApi.all(); } catch (error) {
        if (!(error instanceof CepError) || error.code !== -32602) throw error;
        const day = Date.now() - 86_400_000;
        const chats = Object.values(useChatStore.getState().sessions).filter(chat => chat.updatedAt > day && !chat.isIncognito).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, LAST_CHATS);
        jobs = [];
        await fewAtOnce(chats, 4, async chat => { jobs.push(...await workApi.list({ session_id: chat.id, ...(chat.engineProjectId && { project_id: chat.engineProjectId }) }).catch(() => [])); });
    }
    return { jobs };
}

const READERS: Record<Source, () => Promise<Partial<TasksState>>> = {
    todos: readTodos, flows: readFlows, runs: readRuns, jobs: readJobs, questions: async () => ({ questions: (await listApprovals()).pending }),
};
const reading = new Map<Source, Promise<void>>();
const again = new Set<Source>();

function read(source: Source): Promise<void> {
    const known = reading.get(source);
    // It changed while it is read: once more after that
    if (known) { again.add(source); return known; }
    const { epoch } = get();
    const mine = READERS[source]().then(
        found => {
            if (epoch !== get().epoch) return;
            const bump: Partial<TasksState> = {};
            if (source === 'todos') bump.todosRev = get().todosRev + 1;
            else if (source === 'runs') {
                const sig = (found.runs ?? []).map(run => `${run.run_id}:${run.status}`).join(',');
                if (sig !== runsSig) { runsSig = sig; bump.runsRev = get().runsRev + 1; }
            }
            set(state => ({ ...found, ...bump, read: new Set(state.read).add(source), problems: { ...state.problems, [source]: undefined } }));
        },
        error => {
            if (epoch !== get().epoch) return;
            set(state => ({ read: new Set(state.read).add(source), problems: { ...state.problems, [source]: notOffered(error) ? undefined : errorMessage(error) } }));
        },
    ).finally(() => {
        if (reading.get(source) !== mine) return;
        reading.delete(source);
        if (again.delete(source)) return read(source);
    });
    reading.set(source, mine);
    return mine;
}
/** Reads everything, or only what changed. What fails leaves the last answer on the page and says so. */
export const refreshTasks = (sources: Source[] = ALL): Promise<void> => Promise.all(sources.map(read)).then(() => undefined);

/** Puts a changed task into the list at once; the days it falls on come with the next answer of the Engine */
export function keepTodo(todo: Todo): void {
    set(state => ({ todosRev: state.todosRev + 1, todos: todo.done_at ? state.todos.filter(one => one.id !== todo.id) : state.todos.some(one => one.id === todo.id) ? state.todos.map(one => one.id === todo.id ? todo : one) : [...state.todos, todo],
        done: todo.done_at ? [todo, ...state.done.filter(one => one.id !== todo.id)] : state.done.filter(one => one.id !== todo.id) }));
}
export const dropTodo = (id: string): void => set(state => ({ todosRev: state.todosRev + 1, todos: state.todos.filter(one => one.id !== id), done: state.done.filter(one => one.id !== id), planned: state.planned.filter(one => one.id !== id) }));

/** How many places show the tasks now: nothing is read while nobody looks */
let watched = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let watchTimer: ReturnType<typeof setInterval> | undefined;
let quietTicks = 0;
const due = new Set<Source>();
const FROM_EVENT: [RegExp, Source[]][] = [[/^todo\./, ['todos']], [/^automation\./, ['runs', 'flows', 'todos']], [/^approval\./, ['questions', 'runs']], [/^job\./, ['jobs']]];
useSystemEventsStore.subscribe((now, before) => {
    if ((before.lost && !now.lost) || now.restarted !== before.restarted) {
        set({ offered: null });
        if (watched) void refreshTasks();
        return;
    }
    if (now.taskEvents !== before.taskEvents) {
        for (const event of now.taskEvents) if (event.name === 'todo.deleted' && typeof event.data.id === 'string') dropTodo(event.data.id);
    }
    if (!watched) return;
    if (now.taskEvents === before.taskEvents) return;
    for (const event of now.taskEvents) for (const [name, sources] of FROM_EVENT) if (name.test(event.name)) for (const source of sources) due.add(source);
    clearTimeout(timer);
    timer = setTimeout(() => { const all = [...due]; due.clear(); void refreshTasks(all); }, 300);
});

function startAgain(): void {
    reading.clear(); again.clear();
    clearTimeout(approvalTimer); approvalTimer = undefined; runsSig = '';
    set(state => ({ ...EMPTY, epoch: state.epoch + 1 }));
    if (watched) void refreshTasks();
}
useConnectionStore.subscribe((now, before) => { if (now.host !== before.host || now.port !== before.port || now.protocol !== before.protocol) startAgain(); });
useProfileAccess.subscribe((now, before) => { if (now.credentialEpoch !== before.credentialEpoch) startAgain(); });

const LIVE_MS = 15_000, QUIET_TICKS = 4;
const onVisible = () => { if (!document.hidden) void refreshTasks(); };
/** The time, new every half minute, so that a task becomes late while the page is open */
export function useNow(): number {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => { const clock = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(clock); }, []);
    return now;
}

/** Keeps the tasks up to date while something shows them: one shared watcher, at once after an event, every 15 s while something runs, else every minute */
export function useWatchTasks(): void {
    useEffect(() => {
        watched++;
        if (watched === 1) {
            quietTicks = 0;
            void refreshTasks();
            watchTimer = setInterval(() => {
                if (document.hidden) return;
                const { live, jobs } = get(), moving = live.some(run => run.status !== 'waiting') || jobs.some(job => !job.ended_at);
                if (moving) { quietTicks = 0; void refreshTasks(['runs', 'jobs', 'questions']); }
                else if (++quietTicks >= QUIET_TICKS) { quietTicks = 0; void refreshTasks(); }
            }, LIVE_MS);
            document.addEventListener('visibilitychange', onVisible);
        } else if (!get().read.size) {
            void refreshTasks();
        }
        return () => {
            watched--;
            if (watched === 0) {
                clearInterval(watchTimer);
                watchTimer = undefined;
                document.removeEventListener('visibilitychange', onVisible);
            }
        };
    }, []);
}

/** The number beside Tasks in the sidebar: what waits for the person or is late. The same rule as the page. */
export function useTaskCount(): number {
    useWatchTasks();
    const now = useNow(), state = useTasksStore();
    return useMemo(() => needsYou(state, now), [state, now]);
}
