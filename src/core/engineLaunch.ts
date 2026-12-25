import { client } from '../api/client/client';
import { ApiError } from '../api/client/errors';
import { ipc, isTauri } from '../api/client/ipc';
import { effectiveEngineHost, useConnectionStore } from '../store/engine/useConnectionStore';

export type LauncherStatus = { state: 'ready'; port: number } | { state: 'missing'; command: string };

/** A built App starts the Engine of this computer. In development the Engine is started by hand. */
export const launchesEngine = Boolean(import.meta.env?.PROD);

/** Asks the launcher for the Engine: one that answers on its port is taken as it is, one that does not run is started. `null`: there is no launcher. */
export async function launchEngine(install = false): Promise<LauncherStatus | null> {
    if (isTauri()) return ipc.invoke(install ? 'app_install_engine' : 'app_launch_engine');
    const response = await fetch('/__cluaiz/engine', install ? {
        method: 'POST', headers: { 'X-Cluaiz-Install': 'confirmed' },
    } : undefined);
    if (!install && !response.headers.get('content-type')?.includes('application/json')) return null;
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'Unable to start the Engine.');
    return body.state === 'ready' || body.state === 'missing' ? body : null;
}

/** False only when nothing takes the connection. An Engine that is slow or refuses the request is there. */
export async function isEngineThere(): Promise<boolean> {
    try { await client.get('/health', { skipAuth: true, timeoutMs: 1500 }); return true; }
    catch (error) { return !(error instanceof ApiError && error.statusText === 'OFFLINE'); }
}

/** The App is still connected to the Engine that its launcher gave. One at another address is not ours to start. */
export function isLaunchedEngine(): boolean {
    const { protocol, host, port, launcherPort } = useConnectionStore.getState();
    return protocol === 'http' && launcherPort !== undefined && port === launcherPort && effectiveEngineHost(host) === '127.0.0.1';
}
