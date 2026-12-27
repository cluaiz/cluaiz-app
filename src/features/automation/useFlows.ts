import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EVERY_PLACE, flowsApi, permissionsAsked, yesTo, type FlowRef, type Home, type FlowRun, type FlowSummary, type FolderPlaces, type MissingPermissions,
    type PermissionsAsked, type PermissionsYes, type RunFilter } from '../../api/engine/automation';
import { errorMessage } from '../../api/client/errors';
import { toast } from '@cluaiz/ui/feedback';
import { useAgentsHome } from '../../store/workspace/useAgentsHome';
import { fewAtOnce, idIn, placeOfRun, type Place } from './places/places';
import { RUNS_PER_PAGE, readRuns } from './runPages';

export const flowKey = (ref: FlowRef) => ref.name;
const refOf = (flow: FlowSummary): FlowRef => ({ name: flow.name });

export const describePermissions = (missing: MissingPermissions) => {
    const lines = Object.entries(missing).map(([kind, names]) => `${kind}: ${names.join(', ')}`);
    return lines.length ? `This automation asks for: ${lines.join('; ')}.` : 'This automation asks for permissions that are not confirmed yet.';
};

/** One line for each folder that is a link */
export const placeLines = (places?: FolderPlaces) => Object.entries(places ?? {}).map(([folder, place]) => `${folder} leads to ${place}`);

/** A run that is still moving; a waiting run can wait for days, so it is not watched. */
export const moving = (run: FlowRun) => run.status === 'queued' || run.status === 'running';
const WATCH_MS = 2_000;

/** The home each listed automation was read in. An action on it (a dialog, a bulk change, a move) goes to that home,
 *  never to the home chosen by the time it is confirmed: two homes can hold automations with the same name. */
const listedIn = new WeakMap<FlowSummary, Home>();
/** The home `flow` was listed in; `fallback` for an automation that did not come from a list */
export const homeOfFlow = (flow: FlowSummary, fallback: Home): Home => listedIn.has(flow) ? listedIn.get(flow)! : fallback;

/** One listed automation among all places: its home and its name */
export const flowId = (flow: FlowSummary) => idIn(homeOfFlow(flow, null), flow.name);

/** The lists of the homes as one. A project's folder can also be the folder open in the Engine, which it lists as Personal:
 *  such a file is shown once, as the project's. */
function together(homes: Home[], lists: Map<Home, FlowSummary[]>): FlowSummary[] {
    if (homes.length === 1) return lists.get(homes[0]) ?? [];
    const inProjects = new Set(homes.flatMap(home => home === null ? [] : (lists.get(home) ?? []).map(flow => flow.path)));
    return homes.flatMap(home => (lists.get(home) ?? []).filter(flow => home !== null || !inProjects.has(flow.path)));
}

export interface PendingConfirmation extends PermissionsAsked { flow: FlowRef; summary: FlowSummary }

/** What the runs of `useFlows` are narrowed to: one automation (with its place, when all places are shown), and what the Engine sorts out */
export interface RunsAsk extends RunFilter { name?: string; home?: Home; /** Runs one step of the list adds */ page?: number }
/** `all`: the automations and runs of every place in `places` (null while the places are read); left out: the chosen home's */
export interface FlowsAsk { all?: boolean; places?: Place[] | null; runs?: RunsAsk }
/** Lists of places read at the same time */
const PLACES_AT_ONCE = 4;
const NO_ASK: RunsAsk = {};

/** Flows and their runs, read from Automation; every change re-reads the Engine's answer. */
export function useFlows({ all = false, places = null, runs: ask = NO_ASK }: FlowsAsk = {}) {
    const [flows, setFlows] = useState<FlowSummary[] | null>(null);
    /** The homes `flows` holds: right after a home change the list on screen is still the earlier home's */
    const [readHomes, setReadHomes] = useState<ReadonlySet<Home>>(new Set());
    /** Places whose automations could not be read, with the reason */
    const [failedPlaces, setFailedPlaces] = useState<ReadonlyMap<Home, string>>(new Map());
    const [runs, setRuns] = useState<FlowRun[] | null>(null);
    const [error, setError] = useState('');
    const [runsError, setRunsError] = useState('');
    const [busy, setBusy] = useState<string | null>(null);
    const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(null);
    /** The list of each home, put together in the order of the places */
    const lists = useRef(new Map<Home, FlowSummary[]>());
    const failures = useRef(new Map<Home, string>());
    const flowReads = useRef<AbortController | null>(null);
    const runReads = useRef<AbortController | null>(null);
    /** The cursor of the next older page of runs (`automations.runs` `next`); none: every run is shown */
    const [next, setNext] = useState<string | null>(null);
    const [loadingRuns, setLoadingRuns] = useState(false);
    /** How many pages of runs are shown; a refresh reads that many runs again from the top (`readRuns`) */
    const pages = useRef(1);

    // The automations are the chosen home's, or every place's: they are read again when that changes
    const chosen = useAgentsHome(state => state.home);
    // While all places are shown an open automation has its home, and the lists stay those of all places
    const project = all ? null : chosen;
    const scope = all ? EVERY_PLACE : project ?? '';
    const homes = useMemo<Home[] | null>(() => all ? places && places.map(place => place.home) : [project], [all, project, places?.map(place => place.home).join('\n')]); // eslint-disable-line react-hooks/exhaustive-deps
    // The list of another place must not stay on screen while this one loads (or fails to)
    const shown = useRef(scope);
    useEffect(() => {
        shown.current = scope;
        flowReads.current?.abort();
        lists.current.clear(); failures.current.clear();
        setFlows(null); setReadHomes(new Set()); setFailedPlaces(new Map()); setError('');
    }, [scope]);

    /** Reads the automations again, of every shown place or only of `only`; false when a read failed, undefined when a later one took over */
    const refreshFlows = useCallback(async (only?: Home[]): Promise<boolean | undefined> => {
        if (!homes) return undefined;
        const wanted = only ? homes.filter(home => only.includes(home)) : homes;
        const controller = only ? new AbortController() : (flowReads.current?.abort(), flowReads.current = new AbortController());
        const stale = () => controller.signal.aborted || shown.current !== scope;
        let fine = true;
        await fewAtOnce(wanted, PLACES_AT_ONCE, async home => {
            if (stale()) return;
            try {
                // Read in this hook's home: an answer for another home is dropped (the next read aborts this one)
                const list = await flowsApi.list(controller.signal, home);
                if (stale()) return;
                for (const flow of list) listedIn.set(flow, home);
                lists.current.set(home, list); failures.current.delete(home);
            } catch (reason) {
                if (stale()) return;
                fine = false;
                failures.current.set(home, errorMessage(reason));
            }
            const nothing = lists.current.size === 0;
            if (!nothing) { setFlows(together(homes, lists.current)); setReadHomes(new Set(lists.current.keys())); }
            setFailedPlaces(new Map(failures.current));
            // With several places one that fails is named beside the list; it is an error of the page only when there is no list
            setError(homes.length === 1 || (nothing && failures.current.size === homes.length) ? [...failures.current.values()][0] ?? '' : '');
        });
        return stale() ? undefined : fine;
    }, [homes, scope]);

    const asked = JSON.stringify(ask);
    const { page: step = RUNS_PER_PAGE, name, home: runsHome, status, since } = ask;
    useEffect(() => { setRuns(null); setNext(null); setRunsError(''); pages.current = 1; }, [scope, asked]);
    /** Reads the shown runs again; the same answers as `refreshFlows` */
    const refreshRuns = useCallback(async (): Promise<boolean | undefined> => {
        runReads.current?.abort();
        const controller = new AbortController();
        runReads.current = controller;
        const place = runsHome !== undefined ? runsHome : all ? EVERY_PLACE : project;
        try {
            const page = await readRuns((after, limit) => flowsApi.runsPage(name ? { name } : undefined, after, controller.signal, place, limit, { status, since }), pages.current * step);
            if (controller.signal.aborted) return undefined;
            setRuns(page.runs); setNext(page.next); setRunsError('');
            return true;
        } catch (reason) {
            if (controller.signal.aborted) return undefined;
            setRunsError(errorMessage(reason));
            return false;
        }
    }, [all, project, asked]); // eslint-disable-line react-hooks/exhaustive-deps

    const refresh = useCallback(async (): Promise<boolean | undefined> => {
        const [one, two] = await Promise.all([refreshFlows(), refreshRuns()]);
        return one === false || two === false ? false : one && two;
    }, [refreshFlows, refreshRuns]);

    useEffect(() => { void refreshFlows(); return () => flowReads.current?.abort(); }, [refreshFlows]);
    useEffect(() => { void refreshRuns(); return () => runReads.current?.abort(); }, [refreshRuns]);

    // Runs that are going are watched; when one ends, the automations of its place are read again for their last run
    const going = useRef<FlowRun[]>([]);
    useEffect(() => {
        const now = (runs ?? []).filter(moving);
        const ended = runs ? going.current.filter(run => !now.some(other => other.run_id === run.run_id)) : [];
        going.current = now;
        if (ended.length) {
            const touched = all ? ended.flatMap(run => { const place = placeOfRun(run, places ?? []); return place ? [place.home] : []; }) : [project];
            if (touched.length) void refreshFlows([...new Set(touched)]);
        }
        if (!now.length) return;
        const timer = setTimeout(() => void refreshRuns(), WATCH_MS);
        return () => clearTimeout(timer);
    }, [runs, refreshRuns]); // eslint-disable-line react-hooks/exhaustive-deps

    const act = useCallback(async (key: string, home: Home | undefined, action: () => Promise<unknown>, done: string, ask?: (reason: unknown) => boolean) => {
        setBusy(key);
        try {
            await action();
            toast.success(done);
            await Promise.all([refreshFlows(home === undefined ? undefined : [home]), refreshRuns()]);
        } catch (reason) {
            if (!ask?.(reason)) toast.error(errorMessage(reason));
        } finally {
            setBusy(null);
        }
    }, [refreshFlows, refreshRuns]);

    const setEnabled = useCallback((flow: FlowSummary, enabled: boolean, yes: PermissionsYes = false) => {
        const ref = refOf(flow);
        const home = homeOfFlow(flow, project);
        const ask = (reason: unknown) => {
            const asked = enabled ? permissionsAsked(reason, yes) : null;
            if (asked) setConfirmation({ flow: ref, summary: flow, ...asked });
            return Boolean(asked);
        };
        return act(flowId(flow), home, () => enabled ? flowsApi.enable(ref, yes, undefined, home) : flowsApi.disable(ref, undefined, home),
            `${flow.name} ${enabled ? 'enabled' : 'disabled'}`, ask);
    }, [act, project]);

    const run = useCallback((flow: FlowSummary) =>
        act(flowId(flow), homeOfFlow(flow, project), () => flowsApi.run(refOf(flow), undefined, homeOfFlow(flow, project)), `${flow.name} started`), [act, project]);

    const remove = useCallback((flow: FlowSummary) =>
        act(flowId(flow), homeOfFlow(flow, project), () => flowsApi.remove(refOf(flow), undefined, homeOfFlow(flow, project)), `${flow.name} removed`), [act, project]);

    const rerunFrom = useCallback((record: FlowRun, step: string) =>
        act(record.run_id, all ? placeOfRun(record, places ?? [])?.home : project, () => flowsApi.rerunFrom(record.run_id, step), `${record.automation} started again from ${step}`), [act, all, project, places]);

    /** Stops a run that is still going: its Engine task is cancelled */
    const stop = useCallback((record: FlowRun) =>
        act(record.run_id, all ? placeOfRun(record, places ?? [])?.home : project, () => flowsApi.stop(record.task_id!), `${record.automation} stopped`), [act, all, project, places]);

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
        try { if (await refreshRuns() === false) pages.current = Math.max(1, pages.current - 1); } finally { setLoadingRuns(false); }
    }, [next, refreshRuns]);

    return { flows, readHomes, failedPlaces, placesToRead: homes?.length ?? 0, runs, error, runsError, busy, confirmation, refresh, refreshFlows, refreshRuns, stop, setEnabled, run, remove, rerunFrom, confirm,
        moreRuns: next ? loadOlderRuns : undefined, loadingRuns,
        cancelConfirmation: () => setConfirmation(null) };
}
