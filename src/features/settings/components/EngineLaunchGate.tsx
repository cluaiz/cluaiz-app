import { useEffect, useState, type ReactNode } from 'react';
import { AppShell } from '../../../components/layout/AppShell';
import { launchEngine, launchesEngine, type LauncherStatus } from '../../../core/engineLaunch';
import { useConnectionStore } from '../../../store/engine/useConnectionStore';

let startup: Promise<LauncherStatus | null> | undefined;

export function EngineLaunchGate({ children }: { children: ReactNode }) {
    const [ready, setReady] = useState(!launchesEngine);
    const [command, setCommand] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(launchesEngine);

    function apply(status: LauncherStatus | null) {
        if (status?.state === 'missing') setCommand(status.command);
        else {
            if (status?.state === 'ready') useConnectionStore.getState().useLauncherPort(status.port);
            setReady(true);
        }
    }

    useEffect(() => {
        if (!launchesEngine) return;
        let mounted = true;
        startup ??= launchEngine();
        startup.then(result => { if (mounted) apply(result); })
            .catch(reason => { if (mounted) setError(String(reason)); })
            .finally(() => { if (mounted) setBusy(false); });
        return () => { mounted = false; };
    }, []);

    async function retry(install: boolean) {
        setBusy(true);
        setError('');
        try { apply(await launchEngine(install)); }
        catch (reason) { setError(String(reason)); }
        finally { setBusy(false); }
    }

    if (ready) return children;
    return <AppShell mainContent={
        <main className="flex h-full flex-1 items-center justify-center p-xl text-[var(--text-primary)]">
            <div className="w-full max-w-lg space-y-lg rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-5">
                <h1 className="text-lg font-semibold">{command ? 'Install the Cluaiz Engine' : 'Connect to the Cluaiz Engine'}</h1>
                {command && <>
                    <p className="text-base text-[var(--text-secondary)]">Run the official install command or let the App run it for you.</p>
                    <pre className="select-text whitespace-pre-wrap break-all rounded-sm bg-[var(--bg-primary)] p-md text-sm">{command}</pre>
                </>}
                {error && <p role="alert" className="text-base text-[var(--status-error)]">{error}</p>}
                {busy ? <p role="status" className="text-base text-[var(--text-secondary)]">{command ? 'Waiting for the installer or Engine…' : 'Checking the Engine…'}</p> :
                    <div className="flex flex-wrap gap-sm">
                        {command && <button type="button" className="rounded-[var(--radius-md)] bg-[var(--accent-color)] px-md py-sm text-base text-black" onClick={() => void retry(true)}>Install for me</button>}
                        <button type="button" className="rounded-[var(--radius-md)] border border-[var(--border-color)] px-md py-sm text-base" onClick={() => void retry(false)}>Check again</button>
                    </div>}
            </div>
        </main>
    } />;
}
