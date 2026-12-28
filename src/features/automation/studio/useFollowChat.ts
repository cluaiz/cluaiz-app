import { useEffect } from 'react';
import { useChatStore } from '../../../store/chat/useChatStore';

const LOOK_MS = 2_000;

/** While the chat beside the open automation answers, its file is read again, so what the chat changes shows on the canvas; the runs are read when the answer ends */
export function useFollowChat(chat: boolean, reread: () => Promise<void>, runs: () => unknown) {
    const answering = useChatStore(state => chat && state.streamingSessionId !== null && state.streamingSessionId === state.activeSessionId);
    useEffect(() => {
        if (!answering) return;
        const timer = setInterval(() => void reread(), LOOK_MS);
        return () => { clearInterval(timer); void reread(); void runs(); };
    }, [answering, reread]); // eslint-disable-line react-hooks/exhaustive-deps
}
