import { useCallback, useEffect, useState } from 'react';
import { EVERY_PLACE, flowsApi, type FlowRun, type RunStatus } from '../../../api/engine/automation';
import { moving } from '../useFlows';

const LIVE: RunStatus[] = ['queued', 'running', 'waiting'];
const WATCH_MS = 4_000;
/** One call of the Engine's largest page */
const MOST = 200;

/** The runs that go on or wait in every place, whatever the page is narrowed to: the sidebar's counts, Approvals and Overview. Of every
 *  place, because a request says its place only through its run. Read at the start and after an action (`busy` ends), and again and again only while one of them runs. */
export function useLiveRuns(busy: string | null) {
    const [runs, setRuns] = useState<FlowRun[]>([]);
    const [round, setRound] = useState(0);
    const free = busy === null;
    useEffect(() => {
        if (!free) return;
        const controller = new AbortController();
        let timer: ReturnType<typeof setTimeout> | undefined;
        flowsApi.runsPage(undefined, undefined, controller.signal, EVERY_PLACE, MOST, { status: LIVE }).then(page => {
            if (controller.signal.aborted) return;
            setRuns(page.runs);
            if (page.runs.some(moving)) timer = setTimeout(() => setRound(now => now + 1), WATCH_MS);
        }).catch(() => { /* the page's own list says what is wrong */ });
        return () => { controller.abort(); clearTimeout(timer); };
    }, [free, round]);
    return { live: runs, refreshLive: useCallback(() => setRound(now => now + 1), []) };
}
