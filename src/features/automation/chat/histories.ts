import { useEffect } from 'react';
import { create } from 'zustand';
import type { Home } from '../../../api/engine/automation';
import { chatRecordsApi, type SessionHeader } from '../../../api/engine/chat/chatHistory.api';
import { useChatStore } from '../../../store/chat/useChatStore';
import { homeOfSession } from './agentsChats';

/** What an automation has done so far. The Engine keeps it as a session of kind `automation`, `auto_<key of its folder>_<name>`,
 *  with one session of kind `run` for each run below it. It has no messages: `last_seq` is 0. */
export interface AutomationHistory {
    id: string; name: string; home: Home; runs: number;
    /** The newest run; none: it never ran */
    last?: { status: string; at: string };
    /** When something happened last */
    at: number;
}

const newest = (a?: string, b?: string) => (b ?? '') > (a ?? '');

/** One entry for each automation, newest first; a run whose automation has no session of its own still names it */
export function historiesFrom(sessions: SessionHeader[]): AutomationHistory[] {
    const found = new Map<string, AutomationHistory>();
    const entry = (id: string, header: SessionHeader, name: string) => {
        const old = found.get(id);
        if (old) return old;
        const made: AutomationHistory = { id, name, home: homeOfSession(header.project_id), runs: 0, at: 0 };
        found.set(id, made);
        return made;
    };
    for (const header of sessions) if (header.kind === 'automation') {
        const one = entry(header.id, header, header.automation || header.title || header.id);
        one.at = Math.max(one.at, Date.parse(header.updated ?? header.created ?? '') || 0);
    }
    for (const header of sessions) if (header.kind === 'run' && header.automation) {
        const one = entry(header.parent || header.id.split('/runs/')[0], header, header.automation);
        const run = header.run ?? {}, at = [run.finished_at, run.started_at, run.created_at, header.updated, header.created].find((time): time is string => typeof time === 'string') ?? '';
        one.runs++;
        if (!one.last || newest(one.last.at, at)) one.last = { status: typeof run.status === 'string' ? run.status : '', at };
        one.at = Math.max(one.at, Date.parse(at) || 0);
    }
    return [...found.values()].sort((a, b) => b.at - a.at || a.name.localeCompare(b.name));
}

interface Histories { list: AutomationHistory[] | null; error: boolean }
export const useHistoryStore = create<Histories>(() => ({ list: null, error: false }));

let reading: Promise<void> | null = null;
export const readHistories = () => reading ??= chatRecordsApi.automations().then(
    sessions => useHistoryStore.setState({ list: historiesFrom(sessions), error: false }),
    () => useHistoryStore.setState({ error: true }),
).finally(() => { reading = null; });

/** The histories, read while a list shows them: at the start, when the window is looked at again and when an answer ends (it may have run one) */
export function useHistories(shown: boolean): Histories {
    const hydrated = useChatStore(state => state.isHydrated), answering = useChatStore(state => state.streamingSessionId !== null);
    useEffect(() => { if (shown && hydrated && !answering) void readHistories(); }, [shown, hydrated, answering]);
    useEffect(() => {
        if (!shown) return;
        const again = () => void readHistories();
        window.addEventListener('focus', again);
        return () => window.removeEventListener('focus', again);
    }, [shown]);
    return useHistoryStore();
}
