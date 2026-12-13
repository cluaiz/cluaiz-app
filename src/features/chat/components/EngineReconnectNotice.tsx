import { useRef, useState } from 'react';
import { ChatOfflineNotice } from '@cluaiz/ui/chat';
import { useEngineStore } from '../../../store/engine/useEngineStore';

/** Reuse settings initialization: native boot for FFI, reconnect for HTTP. */
export function EngineReconnectNotice() {
    const fetchStatus = useEngineStore(state => state.fetchStatus);
    const [retrying, setRetrying] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const busy = useRef(false);
    const loading = retrying || fetchStatus === 'loading';

    const retry = async () => {
        if (busy.current || useEngineStore.getState().fetchStatus === 'loading') return;
        busy.current = true;
        setRetrying(true);
        setMessage(null);
        try {
            await useEngineStore.getState().initEngineSettings();
            const state = useEngineStore.getState();
            if (state.fetchStatus === 'auth_required') {
                setMessage('Engine needs authentication. Enter your session token.');
            } else if (state.fetchStatus !== 'success' || !state.permissions) {
                setMessage('Engine is still offline. Check the connection and retry.');
            }
        } catch {
            setMessage('Could not connect to the Engine. Please retry.');
        } finally {
            busy.current = false;
            setRetrying(false);
        }
    };

    return <ChatOfflineNotice loading={loading} message={message} onRetry={retry} />;
}
