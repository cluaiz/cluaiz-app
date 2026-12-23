import { useCallback, useEffect, useRef, useState } from 'react';
import { flowsApi, missingPermissions, type FlowRef, type FlowRun, type FlowSummary, type MissingPermissions } from '../../api/engine/automation';
import { errorMessage } from '../../api/client/errors';
import { toast } from '@cluaiz/ui/feedback';
import { useAgentsHome } from '../../store/workspace/useAgentsHome';
import { readRunPages } from './runPages';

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
    /** The home `flows` was read in: right after a home change the list on screen is still the earlier home's */
    const [flowsHome, setFlowsHome] = useState<string | null | undefined>(undefined);
    const [runs, setRuns] = useState<FlowRun[] | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState<string | null>(null);
    const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(null);
    const reads = useRef<AbortController | null>(null);
    /** The cursor of the next older page of runs (`automations.runs` `next`); none: every run is shown */
    const [next, setNext] = useState<string | null>(null);
    const [loadingRuns, setLoadingRuns] = useState(false);
    /** How many pages of runs are shown; a refresh reads that many again from the top (`readRunPages`) */
    const pages = useRef(1);

    // The automations are the chosen home's: read them again when the home changes
    const project = useAgentsHome(state => state.home);
    // Another project's list must not stay on screen while this one loads (or fails to)
    useEffect(() => { setFlows(null); setFlowsHome(undefined); setRuns(null); setNext(null); pages.current = 1; }, [project]);
    const refresh = useCallback(async () => {
        reads.current?.abort();
        const controller = new AbortController();
        reads.current = controller;
        setError('');
        try {
            // Read in this hook's home: an answer for another home is dropped (the next read aborts this one)
            const [nextFlows, page] = await Promise.all([flowsApi.list(controller.signal, project),
                readRunPages(after => flowsApi.runsPage(undefined, after, controller.signal, project), pages.current)]);
            if (controller.signal.aborted) return;
            setFlows(nextFlows);
            setFlowsHome(project);
            setRuns(page.runs);
            setNext(page.next);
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

    /** One more page of runs: the list is read again with one page more */
    const loadOlderRuns = useCallback(async () => {
        if (!next) return;
        pages.current += 1;
        setLoadingRuns(true);
        try { await refresh(); } finally { setLoadingRuns(false); }
    }, [next, refresh]);

    return { flows, flowsHome, runs, error, busy, confirmation, refresh, setEnabled, run, remove, rerunFrom, confirm,
        moreRuns: next ? loadOlderRuns : undefined, loadingRuns,
        cancelConfirmation: () => setConfirmation(null) };
}
