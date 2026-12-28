import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { errorMessage } from '../../../api/client/errors';
import { helperAgentsApi } from '../../../api/engine/agents/agents.api';
import type { SessionHeader } from '../../../api/engine/chat/chatHistory.api';
import { helpersFrom } from './helpers';

/** The helper agents of every chat, read in one call and only while they are needed (`on`) */
export function useHelpers(on: boolean) {
    const [page, setPage] = useState<{ sessions: SessionHeader[]; total: number } | null>(null), [error, setError] = useState('');
    const reading = useRef<AbortController | null>(null);
    const reload = useCallback(async () => {
        reading.current?.abort();
        const controller = reading.current = new AbortController();
        try { const answer = await helperAgentsApi.sessions(controller.signal); if (!controller.signal.aborted) { setPage(answer); setError(''); } }
        catch (reason) { if (!controller.signal.aborted) setError(errorMessage(reason)); }
    }, []);
    useEffect(() => { if (on) void reload(); }, [on, reload]);
    useEffect(() => () => reading.current?.abort(), []);
    const found = useMemo(() => page && helpersFrom(page.sessions), [page]);
    return { helpers: found?.helpers ?? null, chats: found?.chats ?? null, /** Sessions the answer has no room for */ left: page ? Math.max(0, page.total - page.sessions.length) : 0, error, reload };
}
