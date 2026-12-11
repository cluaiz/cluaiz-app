import { lazy, Suspense, useEffect, useState } from 'react';
import type { MainViewId } from '../../core/router';
import { navigateTo } from '../../core/router';
import { openInstalledExtensionWorkspace } from '../../extensions/navigation';
import { installedExtensions, type InstalledExtensionRecord } from '../../extensions/packages/store';
import { showPage } from '../../store/ui/useLayoutStore';
import { Package } from '../../../packages/sdk/src/icons/animated/named';
import { APP_DESTINATIONS } from './appsIcons';
import { toolkitParam } from '../../features/extensions/toolkitNavigation';
import { useToolkitUrl } from '../../features/extensions/useToolkitUrl';

const SdkShowcaseNav = lazy(() => import('../../features/extensions/SdkShowcaseNav').then(m => ({ default: m.SdkShowcaseNav })));

/** The Apps sidebar: the UI SDK component list while App Studio's UI SDK tab is open, else the Apps directory. */
export function AppsSidebarBody(props: { activeView: MainViewId; activeExtensionId?: string; onNavigate: () => void }) {
    useToolkitUrl();
    if (props.activeView === 'app-studio' && toolkitParam('panel') === 'sdk') {
        return <Suspense fallback={<p role="status" className="px-4 text-xs text-[var(--text-muted)]">Loading components…</p>}>
            <SdkShowcaseNav onNavigate={props.onNavigate} />
        </Suspense>;
    }
    return <AppsDirectory {...props} />;
}

export function AppsDirectory({ activeView, activeExtensionId, onNavigate }: {
    activeView: MainViewId;
    activeExtensionId?: string;
    onNavigate: () => void;
}) {
    const [installed, setInstalled] = useState<InstalledExtensionRecord[]>([]);
    const [error, setError] = useState('');
    useEffect(() => {
        let active = true;
        const reload = () => {
            void installedExtensions.list().then(records => {
                if (active) { setInstalled(records); setError(''); }
            }).catch(() => { if (active) setError('Could not read installed apps.'); });
        };
        const unsubscribe = installedExtensions.subscribe(reload);
        reload();
        return () => { active = false; unsubscribe(); };
    }, []);

    const finish = () => { onNavigate(); showPage(); };
    const openInstalled = async (record: InstalledExtensionRecord) => {
        try {
            const saved = await installedExtensions.read(record.id);
            const view = saved?.document.contract.contributes.views[0];
            if (!saved?.record.enabled || !view) throw Error('Installed app is unavailable.');
            await openInstalledExtensionWorkspace({ extensionId: record.id, viewId: view.id });
            setError('');
            finish();
        } catch { setError('Could not open installed app.'); }
    };
    return <nav aria-label="Apps destinations" className="space-y-1 px-2">
        {APP_DESTINATIONS.map(({ view, label, icon: Icon }) => <button key={view} type="button"
            aria-current={activeView === view ? 'page' : undefined}
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-[var(--bg-tertiary)] aria-[current=page]:bg-[var(--bg-tertiary)]"
            onClick={() => { navigateTo({ view }); finish(); }}>
            <Icon size={14} aria-hidden="true" />{label}
        </button>)}
        {installed.length > 0 && <p className="px-3 pt-4 pb-1 text-xs text-[var(--text-muted)]">Installed apps</p>}
        {installed.map(record => <button key={record.id} type="button" disabled={!record.enabled}
            aria-current={activeExtensionId === record.id ? 'page' : undefined}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-[var(--bg-tertiary)] aria-[current=page]:bg-[var(--bg-tertiary)] disabled:cursor-not-allowed disabled:opacity-50 enabled:cursor-pointer"
            onClick={() => void openInstalled(record)}>
            <Package size={14} aria-hidden="true" />
            <span className="min-w-0 truncate">{record.name}</span>
            {!record.enabled && <span className="ml-auto text-xs text-[var(--text-muted)]">Off</span>}
        </button>)}
        {error && <p role="alert" className="px-3 py-2 text-xs text-[var(--text-secondary)]">{error}</p>}
    </nav>;
}
