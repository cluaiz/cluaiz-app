import { useEffect, useMemo, useState } from 'react';
import { flowsApi, type FlowRun } from '../../../api/engine/automation';
import { useListedChats } from '../../../store/chat/listedChats';
import { homeOfSession } from './agentsChats';
import { fewAtOnce, idIn } from '../places/places';

/** How many chats the steps of each automation keep, by `flowId`: the Engine writes the automation's name into such a chat */
export function useKeptChats(): ReadonlyMap<string, number> {
    const chats = useListedChats();
    return useMemo(() => {
        const out = new Map<string, number>();
        for (const chat of Object.values(chats)) if (chat.automation && !chat.archived) { const key = idIn(homeOfSession(chat.engineProjectId), chat.automation); out.set(key, (out.get(key) ?? 0) + 1); }
        return out;
    }, [chats]);
}

/** Newest runs looked at for the chat that started them: each needs a call of its own */
const RUNS = 20, AT_ONCE = 4;
/** The chat each run read so far was started from; null: none. A run's trigger never changes */
const known = new Map<string, string | null>();

/** The chats that started the newest runs of an automation, as the runs' own records name them */
export function useCallers(runs: FlowRun[]): ReadonlySet<string> {
    const [, setRead] = useState(0);
    const called = runs.filter(run => run.trigger?.kind === 'tool').slice(0, RUNS).map(run => run.run_id).join('\n');
    useEffect(() => {
        const wanted = called.split('\n').filter(id => id && !known.has(id));
        if (!wanted.length) return;
        const controller = new AbortController();
        void fewAtOnce(wanted, AT_ONCE, async id => {
            if (controller.signal.aborted) return;
            const caller = await flowsApi.runTrigger(id, controller.signal).then(trigger => trigger?.caller as { kind?: string; chat_id?: unknown } | undefined, () => null);
            if (caller !== null) known.set(id, caller?.kind === 'chat' && typeof caller.chat_id === 'string' ? caller.chat_id : null);
        }).then(() => { if (!controller.signal.aborted) setRead(count => count + 1); });
        return () => controller.abort();
    }, [called]);
    const found = called.split('\n').map(id => known.get(id)).filter((id): id is string => Boolean(id)).join('\n');
    return useMemo(() => new Set(found ? found.split('\n') : []), [found]);
}
