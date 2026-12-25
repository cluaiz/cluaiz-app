import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../../../api/client/errors';
import { permissionsAsked, yesTo, type EditorFlows, type FlowRun, type PermissionsAsked, type PermissionsYes, type RunDetail } from '../../../api/engine/automation';
import { toast } from '@cluaiz/ui/feedback';
import { RUNS_PER_PAGE, readRuns } from '../runPages';

/** How often a run still going is read again: often enough to see it move step by step */
const WATCH_MS = 400;
const moving = (run?: FlowRun | null) => run?.status === 'queued' || run?.status === 'running' || run?.status === 'waiting';

/** An automation's runs, and the one shown on the canvas, watched while it is still going */
/** `api`: the calls in the project the editor was opened in (`flowsIn`) */
export function useFlowRuns(name: string | undefined, api: EditorFlows) {
    const [runs, setRuns] = useState<FlowRun[]>([]);
    const [shown, setShown] = useState<string | null>(null);
    const [detail, setDetail] = useState<RunDetail | null>(null);
    const [starting, setStarting] = useState(false);
    /** The run started from here, which the canvas plays step by step; a run picked from the list is shown at once */
    const [live, setLive] = useState<string | null>(null);
    /** The cursor of the next older page of this automation's runs; none: every run is in the list */
    const [next, setNext] = useState<string | null>(null);
    /** How many pages are shown; every read takes that many runs again from the top (`readRuns`) */
    const pages = useRef(1);
    /** The newest read; an older answer (another automation, or a read overtaken by a later one) is dropped */
    const reading = useRef(0);
    /** Reads the shown runs again; false when the read failed */
    const list = useCallback(async (report = false): Promise<boolean | undefined> => {
        if (!name) return undefined;
        const ticket = ++reading.current;
        try {
            const page = await readRuns((after, limit) => api.runsPage({ name }, after, undefined, limit), pages.current * RUNS_PER_PAGE);
            if (ticket !== reading.current) return undefined;
            setRuns(page.runs);
            setNext(page.next);
            return true;
        } catch (reason) {
            if (ticket !== reading.current) return undefined;
            if (report) toast.error(errorMessage(reason));
            return false;
        }
    }, [name, api]);
    const more = useCallback(async () => {
        if (!name || !next) return;
        pages.current += 1;
        // A failed read takes the page back, so the next click adds one page, not two
        if (await list(true) === false) pages.current = Math.max(1, pages.current - 1);
    }, [name, next, list]);

    useEffect(() => { reading.current++; setRuns([]); setNext(null); pages.current = 1; setShown(null); setDetail(null); void list(); }, [list]);

    useEffect(() => {
        if (!shown) { setDetail(null); return; }
        let alive = true, timer: ReturnType<typeof setTimeout> | undefined;
        const read = async () => {
            try {
                const value = await api.runGet(shown);
                if (!alive) return;
                // The same answer again changes nothing: a new object redrew the whole canvas every 400 ms during a run
                setDetail(now => now && JSON.stringify(now) === JSON.stringify(value) ? now : value);
                if (moving(value.run)) timer = setTimeout(read, WATCH_MS);
                else void list();
            } catch (reason) { if (alive) toast.error(errorMessage(reason)); }
        };
        void read();
        return () => { alive = false; clearTimeout(timer); };
    }, [shown, list, api]);

    /** A copy whose run waits for the user's yes to what it asks */
    const [confirming, setConfirming] = useState<(PermissionsAsked & { copy: Record<string, unknown>; mocks?: Record<string, unknown> }) | null>(null);
    /** A new run: again from a step of an earlier run, of a copy of the file (`copy`, the editor's "run up to here"), or of
     * the saved automation; `mocks` are the pinned outputs, `saved` its name when it was saved just now */
    const start = useCallback(async (from?: { run: string; step: string }, mocks?: Record<string, unknown>, copy?: Record<string, unknown>, saved = name, yes: PermissionsYes = true) => {
        if (!saved) return;
        setStarting(true);
        try {
            const id = from ? await api.rerunFrom(from.run, from.step) : copy ? await api.runCopy(copy, mocks, undefined, yes) : await api.run({ name: saved, mocks });
            setLive(id); setShown(id);
            void list();
        } catch (reason) {
            const asked = copy && !from ? permissionsAsked(reason, yes) : null;
            if (asked) setConfirming({ ...asked, copy: copy!, mocks }); else toast.error(errorMessage(reason));
        } finally { setStarting(false); }
    }, [name, list, api]);

    const [stopping, setStopping] = useState(false);
    /** Stops the run shown while it goes (queued, running or waiting), as n8n's Stop button */
    const stop = useCallback(async () => {
        const task = detail?.run.task_id;
        if (!task || !moving(detail?.run)) return;
        setStopping(true);
        try { await api.stop(task); toast.success('The run is stopping'); }
        catch (reason) { toast.error(errorMessage(reason)); }
        finally { setStopping(false); }
    }, [detail, api]);

    const confirm = () => { const now = confirming; setConfirming(null); if (now) void start(undefined, now.mocks, now.copy, name, yesTo(now)); };

    return { confirming, confirm, cancelConfirm: () => setConfirming(null), runs, shown, setShown, detail, starting, start, stop, stopping, canStop: Boolean(detail?.run.task_id && moving(detail.run)),
        refresh: list, live: Boolean(shown && shown === live), more: next ? more : undefined };
}
