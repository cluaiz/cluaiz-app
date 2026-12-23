import type { FlowRun, RunPage } from '../../api/engine/automation';

/**
 * The newest `pages` pages of runs as one list, read from the top by following the Engine's `next` cursor. A list
 * shown with older pages is read again whole on every refresh, so new runs at the top, runs that changed status on an
 * older page and removed runs are all up to date, and the list never has a gap.
 */
export async function readRunPages(read: (after?: string) => Promise<RunPage>, pages: number): Promise<RunPage> {
    const runs: FlowRun[] = [];
    const seen = new Set<string>();
    let page = await read();
    for (let count = 1; ; count++) {
        const fresh = page.runs.filter(run => !seen.has(run.run_id));
        // The cursor's run was removed meanwhile, so the Engine started again from the newest page: stop here, and go on
        // later from the last run read instead of going round
        if (count > 1 && !fresh.length) return { runs, next: runs.at(-1)?.run_id ?? null };
        for (const run of fresh) { seen.add(run.run_id); runs.push(run); }
        if (count >= pages || !page.next) return { runs, next: page.next };
        page = await read(page.next);
    }
}
