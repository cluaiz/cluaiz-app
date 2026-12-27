import { useEffect, useState } from 'react';
import { flowsApi, type FlowSummary } from '../../../api/engine/automation';
import { fewAtOnce } from '../places/places';
import { homeOfFlow } from '../useFlows';

/** File texts already read, by path and file hash: each is read once per change */
const texts = new Map<string, string>();
const keyOf = (flow: FlowSummary) => `${flow.path}:${flow.hash ?? ''}`;
const READS_AT_ONCE = 4;

/** Whether an automation's file names the connection; `billing` is not found in `billing-api` */
export const namesConnection = (text: string, ref: string) => new RegExp(`${ref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_-])`).test(text);

/** Which automations use a connection, read from their files: the Engine has no list of it. `left`: files not read yet; `failed`: files that could not be read */
export function useConnectionUse(flows: FlowSummary[], needed: boolean) {
    const [state, setState] = useState({ left: 0, failed: 0 });
    useEffect(() => {
        if (!needed) return;
        const controller = new AbortController(), missing = flows.filter(flow => !flow.hash || !texts.has(keyOf(flow)));
        setState({ left: missing.length, failed: 0 });
        void fewAtOnce(missing, READS_AT_ONCE, async flow => {
            if (controller.signal.aborted) return;
            let failed = 0;
            try { texts.set(keyOf(flow), (await flowsApi.get({ name: flow.name }, controller.signal, homeOfFlow(flow, null))).text); } catch { failed = 1; }
            if (!controller.signal.aborted) setState(now => ({ left: now.left - 1, failed: now.failed + failed }));
        });
        return () => controller.abort();
    }, [flows, needed]);
    return { ...state, usedBy: (ref: string) => flows.filter(flow => namesConnection(texts.get(keyOf(flow)) ?? '', ref)) };
}
