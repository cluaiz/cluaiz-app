import type { FlowRun, FlowSummary } from '../../../api/engine/automation';

const DAY = 86_400_000;
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [['day', DAY], ['hour', 3_600_000], ['minute', 60_000]];
const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

/** "2 hours ago", "in 5 minutes", "just now"; empty for no time */
export function ago(value?: string | null, now = Date.now()): string {
    if (!value) return '';
    const diff = new Date(value).getTime() - now;
    if (Number.isNaN(diff)) return '';
    for (const [unit, ms] of UNITS) if (Math.abs(diff) >= ms) return relative.format(Math.round(diff / ms), unit);
    return 'just now';
}

export const errorsOf = (flow: FlowSummary) => flow.problems?.filter(problem => problem.severity === 'error') ?? [];

/** What a trigger says when it does not start the automation, or has a state this App does not know. */
export interface TriggerNote { title: string; reason: string; /** The user's yes to the permissions is all it needs. */ needsYes: boolean }

/** The states that need no word: it runs, it is off, or it is started by hand. An older Engine sends no state. */
const QUIET = new Set(['active', 'disabled', 'manual', undefined]);

/** One note for each different state of the triggers */
export function triggerNotes(flow: FlowSummary): TriggerNote[] {
    const notes = (flow.triggers ?? []).filter(item => !QUIET.has(item.status)).map(({ status, message }): TriggerNote => {
        const needsYes = status === 'waiting_for_permission', word = status!.replace(/_/g, ' ');
        return { title: needsYes ? 'Waiting for your permission' : word[0].toUpperCase() + word.slice(1), reason: message ?? '', needsYes };
    });
    return notes.filter((note, at) => notes.findIndex(other => other.title === note.title && other.reason === note.reason) === at);
}

/** The time of the next run; a trigger that waits for a permission has none */
export const nextRun = (flow: FlowSummary) =>
    flow.triggers?.filter(item => item.status !== 'waiting_for_permission').map(item => item.next_at).filter(Boolean).sort()[0];

export type StatusFilter = 'all' | 'on' | 'off' | 'problems';
export type SortBy = 'updated' | 'last_run' | 'name';

export function matchesStatus(flow: FlowSummary, filter: StatusFilter) {
    if (filter === 'on') return flow.enabled;
    if (filter === 'off') return !flow.enabled;
    if (filter === 'problems') return errorsOf(flow).length > 0 || flow.last_run?.status === 'failed';
    return true;
}

const time = (value?: string | null) => (value ? new Date(value).getTime() : 0) || 0;

export function sortFlows(flows: FlowSummary[], by: SortBy) {
    const list = [...flows];
    if (by === 'name') return list.sort((a, b) => a.name.localeCompare(b.name));
    if (by === 'last_run') return list.sort((a, b) => time(b.last_run?.finished_at) - time(a.last_run?.finished_at));
    return list.sort((a, b) => time(b.updated_at) - time(a.updated_at));
}

const finished = (run: FlowRun) => run.status === 'succeeded' || run.status === 'failed' || run.status === 'cancelled';

/** Runs per day for the last `days` days, oldest first: the small bars on the cards */
export function perDay(runs: FlowRun[], days = 7, now = Date.now(), keep: (run: FlowRun) => boolean = () => true) {
    const out = new Array<number>(days).fill(0);
    for (const run of runs) {
        if (!keep(run)) continue;
        const back = Math.floor((now - time(run.created_at)) / DAY);
        if (back >= 0 && back < days) out[days - 1 - back]++;
    }
    return out;
}

/** Numbers for the cards at the top, all read from the Engine's lists */
export function summary(flows: FlowSummary[], runs: FlowRun[], now = Date.now()) {
    const recent = runs.filter(run => time(run.created_at) >= now - DAY);
    const done = runs.filter(finished);
    const ok = done.filter(run => run.status === 'succeeded').length;
    return {
        total: flows.length,
        on: flows.filter(flow => flow.enabled).length,
        runsToday: recent.length,
        failedToday: recent.filter(run => run.status === 'failed').length,
        running: runs.filter(run => run.status === 'running' || run.status === 'queued').length,
        waiting: runs.filter(run => run.status === 'waiting').length,
        problems: flows.filter(flow => errorsOf(flow).length > 0).length,
        /** Share of finished runs that worked, or null before any run finished */
        successRate: done.length ? Math.round((ok / done.length) * 100) : null,
        finishedCount: done.length,
    };
}

/** How many times each automation ran in the last 24 hours, by the key `keyOf` gives (two places can hold the same name) */
export function runsToday(runs: FlowRun[], now = Date.now(), keyOf: (run: FlowRun) => string = run => run.automation) {
    const out = new Map<string, number>();
    for (const run of runs) if (time(run.created_at) >= now - DAY) { const key = keyOf(run); out.set(key, (out.get(key) ?? 0) + 1); }
    return out;
}
