import { useState, useSyncExternalStore } from 'react';
import { desktopLifecycle, desktopLifecycleAPI } from '../../core/desktopLifecycle';
import { SettingItem } from './SharedComponents';
import { Button } from '@cluaiz/ui/button';

export function DesktopBackgroundSetting() {
    const [quitError, setQuitError] = useState('');
    const state = useSyncExternalStore(desktopLifecycle.subscribe, desktopLifecycle.getSnapshot, desktopLifecycle.getSnapshot);
    return <section aria-label="Desktop background settings">
        <SettingItem label="Run in background" description={state.available
            ? 'Closing the main window keeps Cluaiz and its active extensions running. Restore or quit from the tray.'
            : 'Available in the desktop App. Closing a browser tab ends this App session.'}
            toggle active={state.enabled} disabled={!state.available || !state.trayReady || !state.ready} loading={state.busy}
            onToggle={() => { void desktopLifecycle.setEnabled(!state.enabled).catch(() => {}); }} />
        {state.error && <div className="p-lg space-y-sm"><p role="alert" className="text-sm text-[var(--text-secondary)]"><strong className="font-semibold text-[var(--text-primary)]">Background mode unavailable.</strong> {state.error}</p>
            <Button size="sm" disabled={state.busy} onClick={() => { void desktopLifecycle.initialize().catch(() => {}); }}>Retry</Button></div>}
        {state.available && <div className="p-lg"><Button variant="outline" onClick={() => {
            setQuitError(''); void desktopLifecycleAPI.quit().catch(error => setQuitError(String(error)));
        }}>Quit Cluaiz</Button></div>}
        {quitError && <p role="alert" className="px-lg pb-lg text-base">Could not quit Cluaiz: {quitError}</p>}
    </section>;
}
