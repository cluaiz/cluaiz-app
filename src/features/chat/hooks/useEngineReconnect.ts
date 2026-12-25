import { useRef, useState } from 'react';
import type { ChatOfflineNoticeProps } from '@cluaiz/ui/chat';
import { isEngineThere, isLaunchedEngine, launchEngine } from '../../../core/engineLaunch';
import { useConnectionStore } from '../../../store/engine/useConnectionStore';
import { useEngineStore } from '../../../store/engine/useEngineStore';

/**
 * The composer's offline line (ChatOfflineNotice) with Retry. When the App's launcher gave the Engine, the press starts
 * it again; one at another address is only asked again. It starts nothing without a press: the App cannot tell an
 * Engine that the user stopped from one that crashed, and one that crashes at its start would be started for ever.
 *
 * `ready` is for the press on a failed answer (Resume Generating, Retry Request): the same start, once, when the Engine
 * is off. False: it is still off, and the line says why, or another press is at it already.
 */
export function useEngineReconnect(): ChatOfflineNoticeProps & { ready(): Promise<boolean> } {
    const fetchStatus = useEngineStore(state => state.fetchStatus);
    const [retrying, setRetrying] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const busy = useRef(false);

    const retry = async () => {
        if (busy.current || useEngineStore.getState().fetchStatus === 'loading') return;
        busy.current = true;
        setRetrying(true);
        setMessage(null);
        let reason: string | undefined;
        try {
            if (isLaunchedEngine()) {
                const status = await launchEngine().catch(error => {
                    // Why it could not start: a text from the desktop App, an Error from the web launcher. A TypeError is a launcher that was not reached
                    reason = typeof error === 'string' ? error : error instanceof TypeError ? undefined : (error as Error).message;
                    throw error;
                });
                if (status?.state === 'missing') {
                    setMessage('The Engine is no longer on this computer. Open the App again to install it.');
                    return;
                }
                if (status) useConnectionStore.getState().useLauncherPort(status.port);
            }
            await useEngineStore.getState().initEngineSettings();
            const state = useEngineStore.getState();
            if (state.fetchStatus === 'auth_required') {
                setMessage('Engine needs authentication. Enter your session token.');
            } else if (state.fetchStatus !== 'success' || !state.permissions) {
                setMessage('Engine is still offline. Check the connection and retry.');
            }
        } catch {
            setMessage(reason ?? 'Could not connect to the Engine. Please retry.');
        } finally {
            busy.current = false;
            setRetrying(false);
        }
    };

    const ready = async () => {
        if (busy.current) return false;
        const before = useEngineStore.getState().fetchStatus;
        // An Engine that ended a moment ago still counts as connected: the App needs two lost reads to see it
        if (before === 'success' && !await isEngineThere() && useEngineStore.getState().fetchStatus === 'success') useEngineStore.setState({ fetchStatus: 'error' });
        if (busy.current) return false;
        if (useEngineStore.getState().fetchStatus === 'error') await retry();
        return useEngineStore.getState().fetchStatus !== 'error';
    };

    return { ready, loading: retrying || fetchStatus === 'loading', message: message ?? (isLaunchedEngine() ? 'Cluaiz Engine is off. Press to start it.' : null), onRetry: retry };
}
