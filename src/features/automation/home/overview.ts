import { dayOf, startOf } from '@cluaiz/ui/table';
import type { FlowRun, FlowSummary } from '../../../api/engine/automation';
import { moving } from '../useFlows';
import { errorsOf, nextRun, triggerNotes } from './homeText';

const time = (value?: string | null) => (value ? new Date(value).getTime() : 0) || 0;
/** Results in the small strip beside an automation */
const STRIP = 10;

export interface Failing { key: string; last: FlowRun; failed: number; /** The last results, oldest first */ strip: FlowRun[] }

/** Automations whose newest finished run today failed, the newest first. One that failed and then worked needs nobody any more. */
export function failingToday(runs: FlowRun[], keyOf: (run: FlowRun) => string, now = Date.now()): Failing[] {
    const start = startOf(dayOf(new Date(now))).getTime(), groups = new Map<string, FlowRun[]>();
    for (const run of [...runs].sort((a, b) => time(b.created_at) - time(a.created_at))) if (!moving(run) && run.status !== 'waiting') groups.set(keyOf(run), [...groups.get(keyOf(run)) ?? [], run]);
    return [...groups].flatMap(([key, list]) => {
        const last = list.find(run => run.status !== 'cancelled');
        return last?.status === 'failed' && time(last.created_at) >= start
            ? [{ key, last, failed: list.filter(run => run.status === 'failed' && time(run.created_at) >= start).length, strip: list.slice(0, STRIP).reverse() }] : [];
    });
}

/** Today's numbers. `runs` holds the runs of the last day; the same start as the Runs page's "Today", so a number and the list it opens agree */
export function todayCounts(runs: FlowRun[], now = Date.now()) {
    const start = startOf(dayOf(new Date(now))).getTime(), today = runs.filter(run => time(run.created_at) >= start);
    return { failed: today.filter(run => run.status === 'failed').length, worked: today.filter(run => run.status === 'succeeded').length };
}

/** Automations that are on and have a time to run, the next first */
export const upcoming = (flows: FlowSummary[]) =>
    flows.flatMap(flow => { const at = flow.enabled ? nextRun(flow) : undefined; return at ? [{ flow, at }] : []; }).sort((a, b) => time(a.at) - time(b.at));

/** Automations that cannot start before the person does something: an error in the file, or a permission to give */
export const blocked = (flows: FlowSummary[]) =>
    flows.flatMap(flow => {
        const error = errorsOf(flow)[0]?.message, note = triggerNotes(flow)[0];
        return error ? [{ flow, reason: error, needsYes: false }] : note ? [{ flow, reason: note.reason ? `${note.title}: ${note.reason}` : note.title, needsYes: note.needsYes }] : [];
    });
