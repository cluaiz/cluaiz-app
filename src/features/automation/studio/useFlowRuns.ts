import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../../../api/client/errors';
import { type EditorFlows, type FlowRun, type RunDetail } from '../../../api/engine/automation';
import { toast } from '@cluaiz/ui/feedback';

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
    const paged = useRef(false);
    const list = useCallback(async () => {
        if (!name) return;
        try {
            const page = await api.runsPage({ name });
            const fresh = new Set(page.runs.map(item => item.run_id));
            // Older pages added by hand stay under the newest page
            setRuns(shown => paged.current ? [...page.runs, ...shown.filter(item => !fresh.has(item.run_id))] : page.runs);
            if (!paged.current) setNext(page.next);
        } catch { /* the list stays as it was */ }
    }, [name, api]);
    const more = useCallback(async () => {
        if (!name || !next) return;
        try {
            const page = await api.runsPage({ name }, next);
            paged.current = true;
            setRuns(shown => { const known = new Set(shown.map(item => item.run_id)); return [...shown, ...page.runs.filter(item => !known.has(item.run_id))]; });
            setNext(page.next);
        } catch (reason) { toast.error(errorMessage(reason)); }
    }, [name, next, api]);

    useEffect(() => { setRuns([]); setNext(null); paged.current = false; setShown(null); setDetail(null); void list(); }, [list]);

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

    /** A new run: again from a step of an earlier run, of a copy of the file (`copy`, the editor's "run up to here"), or of
     * the saved automation; `mocks` are the pinned outputs, `saved` its name when it was saved just now */
    const start = useCallback(async (from?: { run: string; step: string }, mocks?: Record<string, unknown>, copy?: Record<string, unknown>, saved = name) => {
        if (!saved) return;
        setStarting(true);
        try {
            const id = from ? await api.rerunFrom(from.run, from.step) : copy ? await api.runCopy(copy, mocks) : await api.run({ name: saved, mocks });
            setLive(id); setShown(id);
            void list();
        } catch (reason) { toast.error(errorMessage(reason)); }
        finally { setStarting(false); }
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

    return { runs, shown, setShown, detail, starting, start, stop, stopping, canStop: Boolean(detail?.run.task_id && moving(detail.run)),
        refresh: list, live: Boolean(shown && shown === live), more: next ? more : undefined };
}
