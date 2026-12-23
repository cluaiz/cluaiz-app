import { useCallback, useEffect, useRef, useState } from 'react';
import { flowsApi, missingPermissions, type FlowRef, type FlowRun, type FlowSummary, type MissingPermissions } from '../../api/engine/automation';
import { errorMessage } from '../../api/client/errors';
import { toast } from '@cluaiz/ui/feedback';
import { useAgentsHome } from '../../store/workspace/useAgentsHome';

export const flowKey = (ref: FlowRef) => ref.name;
const refOf = (flow: FlowSummary): FlowRef => ({ name: flow.name });

export const describePermissions = (missing: MissingPermissions) => {
    const lines = Object.entries(missing).map(([kind, names]) => `${kind}: ${names.join(', ')}`);
    return lines.length ? `This automation asks for: ${lines.join('; ')}.` : 'This automation asks for permissions that are not confirmed yet.';
};

/** Runs that are still moving; a waiting run can wait for days, so it is not watched. */
const active = (runs: FlowRun[] | null) => Boolean(runs?.some(run => run.status === 'queued' || run.status === 'running'));
const WATCH_MS = 2_000;

export interface PendingConfirmation { flow: FlowRef; missing: MissingPermissions }

/** Flows and their runs, read from Automation; every change re-reads the Engine's answer. */
export function useFlows() {
    const [flows, setFlows] = useState<FlowSummary[] | null>(null);
    const [runs, setRuns] = useState<FlowRun[] | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState<string | null>(null);
    const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(null);
    const reads = useRef<AbortController | null>(null);
    /** The cursor of the next older page of runs (`automations.runs` `next`); none: every run is shown */
    const [next, setNext] = useState<string | null>(null);
    const [loadingRuns, setLoadingRuns] = useState(false);
    /** Older pages were added: a refresh then keeps them under the newest page instead of cutting the list back */
    const paged = useRef(false);

    // The automations are the chosen home's: read them again when the home changes
    const project = useAgentsHome(state => state.home);
    // Another project's list must not stay on screen while this one loads (or fails to)
    useEffect(() => { setFlows(null); setRuns(null); setNext(null); paged.current = false; }, [project]);
    const refresh = useCallback(async () => {
        reads.current?.abort();
        const controller = new AbortController();
        reads.current = controller;
        setError('');
        try {
            const [nextFlows, page] = await Promise.all([flowsApi.list(controller.signal), flowsApi.runsPage(undefined, undefined, controller.signal)]);
            if (controller.signal.aborted) return;
            setFlows(nextFlows);
            const fresh = new Set(page.runs.map(item => item.run_id));
            setRuns(shown => paged.current && shown ? [...page.runs, ...shown.filter(item => !fresh.has(item.run_id))] : page.runs);
            if (!paged.current) setNext(page.next);
        } catch (reason) {
            if (!controller.signal.aborted) setError(errorMessage(reason));
        }
    }, [project]);

    useEffect(() => {
        void refresh();
        return () => reads.current?.abort();
    }, [refresh]);

    useEffect(() => {
        if (!active(runs)) return;
        const timer = setTimeout(() => void refresh(), WATCH_MS);
        return () => clearTimeout(timer);
    }, [runs, refresh]);

    const act = useCallback(async (key: string, action: () => Promise<unknown>, done: string, onRefused?: (missing: MissingPermissions) => void) => {
        setBusy(key);
        try {
            await action();
            toast.success(done);
            await refresh();
        } catch (reason) {
            const missing = onRefused ? missingPermissions(reason) : null;
            if (missing) onRefused!(missing);
            else toast.error(errorMessage(reason));
        } finally {
            setBusy(null);
        }
    }, [refresh]);

    const setEnabled = useCallback((flow: FlowSummary, enabled: boolean, permissionsConfirmed = false) => {
        const ref = refOf(flow);
        const ask = enabled && !permissionsConfirmed ? (missing: MissingPermissions) => setConfirmation({ flow: ref, missing }) : undefined;
        return act(flowKey(ref), () => enabled ? flowsApi.enable(ref, permissionsConfirmed) : flowsApi.disable(ref),
            `${flow.name} ${enabled ? 'enabled' : 'disabled'}`, ask);
    }, [act]);

    const run = useCallback((flow: FlowSummary) =>
        act(flowKey(flow), () => flowsApi.run(refOf(flow)), `${flow.name} started`), [act]);

    const remove = useCallback((flow: FlowSummary) =>
        act(flowKey(flow), () => flowsApi.remove(refOf(flow)), `${flow.name} removed`), [act]);

    const rerunFrom = useCallback((record: FlowRun, step: string) =>
        act(record.run_id, () => flowsApi.rerunFrom(record.run_id, step), `${record.automation} started again from ${step}`), [act]);

    const confirm = useCallback(() => {
        const pending = confirmation;
        setConfirmation(null);
        const flow = pending && flows?.find(item => flowKey(item) === flowKey(pending.flow));
        if (flow) void setEnabled(flow, true, true);
    }, [confirmation, flows, setEnabled]);

    /** The next older page of runs, under the ones shown */
    const loadOlderRuns = useCallback(async () => {
        if (!next) return;
        setLoadingRuns(true);
        try {
            const page = await flowsApi.runsPage(undefined, next);
            paged.current = true;
            setRuns(shown => { const known = new Set((shown ?? []).map(item => item.run_id)); return [...(shown ?? []), ...page.runs.filter(item => !known.has(item.run_id))]; });
            setNext(page.next);
        } catch (reason) { toast.error(errorMessage(reason)); }
        finally { setLoadingRuns(false); }
    }, [next]);

    return { flows, runs, error, busy, confirmation, refresh, setEnabled, run, remove, rerunFrom, confirm,
        moreRuns: next ? loadOlderRuns : undefined, loadingRuns,
        cancelConfirmation: () => setConfirmation(null) };
}
