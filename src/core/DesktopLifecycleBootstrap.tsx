import { useEffect, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { ipc, isTauri } from '../api/client/ipc';
import { Dialog } from '@cluaiz/ui/overlay';
import { desktopLifecycle, desktopLifecycleAPI } from './desktopLifecycle';
import { effectiveEngineHost, useConnectionStore } from '../store/engine/useConnectionStore';
import { toast } from '@cluaiz/ui/feedback';

/** Native stays close-normally until this existing preference synchronizes. */
export function DesktopLifecycleBootstrap() {
    const [action, setAction] = useState<'stop' | 'quit' | null>(null);
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        void desktopLifecycle.initialize().catch(error => { toast.error('Background mode was not applied: ' + String(error)); });
        if (!isTauri()) return;
        let disposed = false;
        const syncConnection = () => {
            const { protocol, host, port } = useConnectionStore.getState();
            const endpoint = protocol === 'http' ? [effectiveEngineHost(host), port] : null;
            void ipc.invoke('desktop_tray_connection', { endpoint }).catch(error => {
                if (!disposed) toast.error(String(error));
            });
        };
        syncConnection();
        const unsubscribe = useConnectionStore.subscribe((next, previous) => {
            if (next.protocol !== previous.protocol || next.host !== previous.host || next.port !== previous.port) syncConnection();
        });
        const listeners = [
            listen<string>('cluaiz-tray-confirm', ({ payload }) => {
                if (disposed) return;
                if (payload === 'cluaiz.desktop.engine.stop') setAction('stop');
                else if (payload === 'cluaiz.desktop.quit') setAction('quit');
            }),
            listen<string>('cluaiz-tray-error', ({ payload }) => { if (!disposed) toast.error(payload); }),
            listen<number>('cluaiz-tray-quit', ({ payload: id }) => {
                if (disposed) return;
                void ipc.invoke<boolean>('desktop_tray_ack_quit', { id }).then(accepted => {
                    if (accepted && !disposed) setAction('quit');
                }).catch(error => { if (!disposed) toast.error(String(error)); });
            }),
        ];
        for (const listener of listeners) void listener.catch(error => { if (!disposed) toast.error(String(error)); });
        return () => {
            disposed = true;
            unsubscribe();
            for (const listener of listeners) void listener.then(remove => remove(), () => {});
        };
    }, []);
    async function confirm() {
        if (!action || busy) return;
        setBusy(true);
        try {
            if (action === 'quit') await desktopLifecycleAPI.quit();
            else await ipc.invoke('desktop_stop_engine');
            setAction(null);
        } catch (error) {
            toast.error(String(error));
        } finally {
            setBusy(false);
        }
    }
    return <Dialog open={action !== null} onClose={() => setAction(null)} dismissible={!busy} size="sm" tone="danger"
        title={action === 'quit' ? 'Quit Cluaiz?' : 'Stop Engine?'}
        description={action === 'quit'
            ? 'Quitting interrupts background tasks and closes open extension windows.'
            : 'Stopping the Engine interrupts chats and background tasks that use it. Extension windows stay open.'}
        actions={[
            { label: 'Cancel', disabled: busy, onClick: () => setAction(null) },
            { label: action === 'quit' ? 'Quit Cluaiz' : 'Stop Engine', danger: true, loading: busy, onClick: () => void confirm() },
        ]} />;
}
