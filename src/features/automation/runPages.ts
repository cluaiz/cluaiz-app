import type { FlowRun, RunPage } from '../../api/engine/automation';

/** Runs one Show older runs click adds */
export const RUNS_PER_PAGE = 20;
/** The most runs the Engine answers in one call (`automations.runs` `limit`, 1-200) */
const MOST_PER_CALL = 200;
/** A read stops after this many calls (an older Engine's Personal pages can come back empty many times) */
const MOST_CALLS = 50;

/**
 * The newest `wanted` runs as one list, read from the top in as few calls as the Engine allows (up to 200 runs a call),
 * following its `next` cursor. A list showing older runs is read again whole on every refresh, so new runs at the top,
 * runs that changed status further down and removed runs are all up to date, and the list never has a gap.
 * A page may be short or empty and still have a `next` (an older Engine's Personal pages, filtered after the Engine
 * cut them): reading goes on. A page that repeats a run already read means the cursor's run was removed and the Engine
 * began again from the newest: that page is dropped and the next read goes on from the last run read.
 */
export async function readRuns(read: (after: string | undefined, limit: number) => Promise<RunPage>, wanted: number): Promise<RunPage> {
    let runs: FlowRun[] = [];
    const seen = new Set<string>();
    let after: string | undefined;
    for (let calls = 0; calls < MOST_CALLS; calls++) {
        const page = await read(after, Math.min(MOST_PER_CALL, Math.max(1, wanted - runs.length)));
        if (after && page.runs.some(run => seen.has(run.run_id))) return { runs, next: runs.at(-1)?.run_id ?? null };
        for (const run of page.runs) { seen.add(run.run_id); runs.push(run); }
        if (runs.length >= wanted || !page.next) {
            // More than wanted (never from the Engine itself): the cursor goes on from the last run kept
            if (runs.length > wanted) { runs = runs.slice(0, wanted); return { runs, next: runs.at(-1)!.run_id }; }
            return { runs, next: page.next };
        }
        after = page.next;
    }
    return { runs, next: after ?? null };
}
