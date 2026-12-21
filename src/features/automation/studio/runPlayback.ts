import { useEffect, useMemo, useState } from 'react';
import type { RunStep } from '../../../api/engine/automation';
import type { StepStatus } from '../canvas/canvasContext';

const RANK: Record<string, number> = { running: 5, failed: 4, waiting: 3, cancelled: 2, succeeded: 1, skipped: 0 };
/** How long each step of a run just started shows as running before its own result, so the run is seen going from step
 * to step as n8n shows it live; most steps finish in milliseconds, well inside one read of the run */
export const STEP_MS = 450;

/** One status per step: a step run many times (each item) shows the most telling one */
export function statusesOf(steps: RunStep[] | undefined): Record<string, StepStatus> {
    const out: Record<string, StepStatus> = {};
    for (const step of steps ?? []) {
        const status = step.status as StepStatus;
        if (!(status in RANK)) continue;
        if (!out[step.id] || RANK[status] > RANK[out[step.id]]) out[step.id] = status;
    }
    return out;
}

/** The steps in the order they started (their first attempt's time; the Engine's order when it has none) */
export function startOrder(steps: RunStep[]): string[] {
    const first = new Map<string, { at: string; index: number }>();
    steps.forEach((step, index) => {
        const at = step.attempts?.[0]?.started_at ?? '';
        const seen = first.get(step.id);
        if (!seen || (at && (!seen.at || at < seen.at))) first.set(step.id, { at: seen?.at && at > seen.at ? seen.at : at, index: seen?.index ?? index });
    });
    return [...first.entries()].sort(([, a], [, b]) => (a.at && b.at && a.at !== b.at ? (a.at < b.at ? -1 : 1) : a.index - b.index)).map(([id]) => id);
}

/** The statuses the canvas draws. A run started here plays in start order: one step at a time shows as running (its card
 * spins, its lines move), then its real result, then the next; a run picked from the list shows its results at once. */
export function useRunPlayback(steps: RunStep[] | undefined, runId: string | null, live: boolean): Record<string, StepStatus> {
    const final = useMemo(() => statusesOf(steps), [steps]);
    const order = useMemo(() => startOrder(steps ?? []), [steps]);
    const [played, setPlayed] = useState(Number.POSITIVE_INFINITY);
    useEffect(() => { setPlayed(live ? 0 : Number.POSITIVE_INFINITY); }, [runId, live]);
    useEffect(() => {
        if (played >= order.length) return;
        const timer = setTimeout(() => setPlayed(count => count + 1), STEP_MS);
        return () => clearTimeout(timer);
    }, [played, order.length]);
    return useMemo(() => {
        if (played >= order.length) return final;
        const out: Record<string, StepStatus> = {};
        order.forEach((id, index) => { if (index < played) out[id] = final[id]; else if (index === played) out[id] = 'running'; });
        return out;
    }, [final, order, played]);
}
