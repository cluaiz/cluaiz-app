import { useCallback, useEffect, useRef, useState } from 'react';
import { flowsApi, permissionsAsked, yesTo, type FlowRef, type Home, type FlowRun, type FlowSummary, type FolderPlaces, type MissingPermissions,
    type PermissionsAsked, type PermissionsYes } from '../../api/engine/automation';
import { errorMessage } from '../../api/client/errors';
import { toast } from '@cluaiz/ui/feedback';
import { useAgentsHome } from '../../store/workspace/useAgentsHome';
import { RUNS_PER_PAGE, readRuns } from './runPages';

export const flowKey = (ref: FlowRef) => ref.name;
const refOf = (flow: FlowSummary): FlowRef => ({ name: flow.name });

export const describePermissions = (missing: MissingPermissions) => {
    const lines = Object.entries(missing).map(([kind, names]) => `${kind}: ${names.join(', ')}`);
    return lines.length ? `This automation asks for: ${lines.join('; ')}.` : 'This automation asks for permissions that are not confirmed yet.';
};

/** One line for each folder that is a link */
export const placeLines = (places?: FolderPlaces) => Object.entries(places ?? {}).map(([folder, place]) => `${folder} leads to ${place}`);

/** Runs that are still moving; a waiting run can wait for days, so it is not watched. */
const active = (runs: FlowRun[] | null) => Boolean(runs?.some(run => run.status === 'queued' || run.status === 'running'));
const WATCH_MS = 2_000;

/** The home each listed automation was read in. An action on it (a dialog, a bulk change, a move) goes to that home,
 *  never to the home chosen by the time it is confirmed: two homes can hold automations with the same name. */
const listedIn = new WeakMap<FlowSummary, Home>();
/** The home `flow` was listed in; `fallback` for an automation that did not come from a list */
export const homeOfFlow = (flow: FlowSummary, fallback: Home): Home => listedIn.has(flow) ? listedIn.get(flow)! : fallback;

export interface PendingConfirmation extends PermissionsAsked { flow: FlowRef; summary: FlowSummary }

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
    /** How many pages of runs are shown; a refresh reads that many runs again from the top (`readRuns`) */
    const pages = useRef(1);

    // The automations are the chosen home's: read them again when the home changes
    const project = useAgentsHome(state => state.home);
    // Another project's list must not stay on screen while this one loads (or fails to)
    useEffect(() => { setFlows(null); setFlowsHome(undefined); setRuns(null); setNext(null); pages.current = 1; }, [project]);
    /** Reads the automations and the shown runs again; false when the read failed, undefined when a later read took over */
    const refresh = useCallback(async (): Promise<boolean | undefined> => {
        reads.current?.abort();
        const controller = new AbortController();
        reads.current = controller;
        setError('');
        try {
            // Read in this hook's home: an answer for another home is dropped (the next read aborts this one)
            const [nextFlows, page] = await Promise.all([flowsApi.list(controller.signal, project),
                readRuns((after, limit) => flowsApi.runsPage(undefined, after, controller.signal, project, limit), pages.current * RUNS_PER_PAGE)]);
            if (controller.signal.aborted) return undefined;
            for (const flow of nextFlows) listedIn.set(flow, project);
            setFlows(nextFlows);
            setFlowsHome(project);
            setRuns(page.runs);
            setNext(page.next);
            return true;
        } catch (reason) {
            if (controller.signal.aborted) return undefined;
            setError(errorMessage(reason));
            return false;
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

    const act = useCallback(async (key: string, action: () => Promise<unknown>, done: string, ask?: (reason: unknown) => boolean) => {
        setBusy(key);
        try {
            await action();
            toast.success(done);
            await refresh();
        } catch (reason) {
            if (!ask?.(reason)) toast.error(errorMessage(reason));
        } finally {
            setBusy(null);
        }
    }, [refresh]);

    const setEnabled = useCallback((flow: FlowSummary, enabled: boolean, yes: PermissionsYes = false) => {
        const ref = refOf(flow);
        const home = homeOfFlow(flow, project);
        const ask = (reason: unknown) => {
            const asked = enabled ? permissionsAsked(reason, yes) : null;
            if (asked) setConfirmation({ flow: ref, summary: flow, ...asked });
            return Boolean(asked);
        };
        return act(flowKey(ref), () => enabled ? flowsApi.enable(ref, yes, undefined, home) : flowsApi.disable(ref, undefined, home),
            `${flow.name} ${enabled ? 'enabled' : 'disabled'}`, ask);
    }, [act, project]);

    const run = useCallback((flow: FlowSummary) =>
        act(flowKey(flow), () => flowsApi.run(refOf(flow), undefined, homeOfFlow(flow, project)), `${flow.name} started`), [act, project]);

    const remove = useCallback((flow: FlowSummary) =>
        act(flowKey(flow), () => flowsApi.remove(refOf(flow), undefined, homeOfFlow(flow, project)), `${flow.name} removed`), [act, project]);

    const rerunFrom = useCallback((record: FlowRun, step: string) =>
        act(record.run_id, () => flowsApi.rerunFrom(record.run_id, step), `${record.automation} started again from ${step}`), [act]);

    const confirm = useCallback(() => {
        const pending = confirmation;
        setConfirmation(null);
        // The automation the question was asked for, in its own home (not a same-named one in the home chosen now)
        if (pending) void setEnabled(pending.summary, true, yesTo(pending));
    }, [confirmation, setEnabled]);

    /** One more page of runs: the list is read again with one page more */
    const loadOlderRuns = useCallback(async () => {
        if (!next) return;
        pages.current += 1;
        setLoadingRuns(true);
        // A failed read takes the page back, so the next click adds one page, not two
        try { if (await refresh() === false) pages.current = Math.max(1, pages.current - 1); } finally { setLoadingRuns(false); }
    }, [next, refresh]);

    return { flows, flowsHome, runs, error, busy, confirmation, refresh, setEnabled, run, remove, rerunFrom, confirm,
        moreRuns: next ? loadOlderRuns : undefined, loadingRuns,
        cancelConfirmation: () => setConfirmation(null) };
}
