import React from 'react';
import type { ChatJob } from './ChatJobCards';

/** A click so soon after another question took the place (ms) was meant for the one before. */
const SETTLE_MS = 500;

/**
 * Which of several waiting agents asks. A question stays until it is answered or gone, whatever comes meanwhile, so a
 * yes never reaches another one than the user has read; then the oldest agent that waits is next. `jobs` are newest first;
 * `behind`: how many more wait. `sure()`: the question stands there long enough to be the one that a click means.
 */
export function useOneQuestion(jobs: ChatJob[]): { job?: ChatJob; behind: number; sure(): boolean } {
    const shown = React.useRef<{ id?: string; since: number }>({ since: 0 });
    const waiting = jobs.filter(job => job.status === 'waiting' && job.approval);
    const job = waiting.find(item => item.approval?.id === shown.current.id) ?? waiting[waiting.length - 1], id = job?.approval?.id;
    if (shown.current.id !== id) shown.current = { id, since: performance.now() };
    return { job, behind: Math.max(0, waiting.length - 1), sure: () => performance.now() - shown.current.since >= SETTLE_MS };
}
