import { useEffect, useState } from 'react';
import * as Icons from '../../../packages/sdk/src/icons/animated/named';
import { Button } from '@cluaiz/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { openInstalledExtensionWorkspace } from '../../extensions/navigation';
import { installedExtensions } from '../../extensions/packages/store';
import type { InstalledExtensionRecord } from '../../extensions/packages/records';
import { ExtensionPackageImport } from './ExtensionPackageImport';

const PIPELINE_STEPS = [
    { step: '1. Create', cmd: 'npx cluaiz-extension create ./my-app', desc: 'Generate starter files from template' },
    { step: '2. Check', cmd: 'npm run check', desc: 'Validate TypeScript & manifest' },
    { step: '3. Build & Pack', cmd: 'npm run build && npm run pack', desc: 'Produce installable .tgz package' },
    { step: '4. Install & Launch', cmd: 'Choose .tgz below', desc: 'Approve permissions & run in Cluaiz' },
];

/** Build pipeline overview, .tgz package importer, and Chrome-style installed apps manager. */
export function AppStudioLaunchTab() {
    const [installed, setInstalled] = useState<InstalledExtensionRecord[]>([]);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        const reload = () => {
            void installedExtensions.list()
                .then(records => { if (active) { setInstalled(records); setError(''); } })
                .catch(() => { if (active) setError('Could not load installed apps.'); });
        };
        const unsubscribe = installedExtensions.subscribe(reload);
        reload();
        return () => { active = false; unsubscribe(); };
    }, []);

    async function launchApp(record: InstalledExtensionRecord) {
        setBusyId(record.id); setError('');
        try {
            const saved = await installedExtensions.read(record.id);
            const view = saved?.document.contract.contributes.views[0];
            if (!saved?.record.enabled || !view) throw new Error('App is disabled or has no view.');
            await openInstalledExtensionWorkspace({ extensionId: record.id, viewId: view.id });
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not launch app.');
        } finally {
            setBusyId(null);
        }
    }

    async function toggleEnabled(record: InstalledExtensionRecord) {
        setBusyId(record.id); setError('');
        try {
            await installedExtensions.configure(record.id, record.revision, record.grants, !record.enabled);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not update app state.');
        } finally {
            setBusyId(null);
        }
    }

    async function removeApp(record: InstalledExtensionRecord) {
        setBusyId(record.id); setError('');
        try {
            await installedExtensions.uninstall(record.id, record.revision);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Could not uninstall app.');
        } finally {
            setBusyId(null);
        }
    }

    return (
        <div className="mx-auto w-full max-w-5xl space-y-5 p-xl">
            <div className="grid gap-md sm:grid-cols-2 lg:grid-cols-4">
                {PIPELINE_STEPS.map(item => (
                    <div key={item.step} className="rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-md">
                        <p className="text-sm font-semibold text-[var(--text-primary)]">{item.step}</p>
                        <p className="mt-xs truncate font-mono text-[11px] text-[var(--accent-color)]">{item.cmd}</p>
                        <p className="mt-xs text-[11px] text-[var(--text-secondary)]">{item.desc}</p>
                    </div>
                ))}
            </div>

            <ExtensionPackageImport />

            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>Installed Apps ({installed.length})</CardTitle>
                        <p className="mt-xs text-sm text-[var(--text-secondary)]">
                            Manage local packages, inspect granted permissions, enable/disable, or launch directly.
                        </p>
                    </div>
                </CardHeader>
                <CardContent className="space-y-md">
                    {error && <p role="alert" className="text-sm text-[var(--status-error)]">{error}</p>}
                    {installed.length === 0 ? (
                        <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--border-color)] p-xl text-center text-sm text-[var(--text-muted)]">
                            No custom apps installed yet. Create a project in the Create tab or upload a .tgz package above.
                        </div>
                    ) : (
                        <div className="grid gap-md md:grid-cols-2">
                            {installed.map(record => {
                                const busy = busyId === record.id;
                                return (
                                    <div key={record.id} className="flex flex-col justify-between gap-md rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] p-lg">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between gap-sm">
                                                <div className="flex items-center gap-sm min-w-0">
                                                    <Icons.Package className="h-4 w-4 shrink-0 text-[var(--accent-color)]" />
                                                    <span className="truncate text-base font-semibold text-[var(--text-primary)]">{record.name}</span>
                                                </div>
                                                <span className={`rounded-full px-sm py-0.5 text-[10px] font-medium ${
                                                    record.enabled
                                                        ? 'bg-[var(--accent-color)]/15 text-[var(--accent-color)]'
                                                        : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)]'
                                                }`}>
                                                    {record.enabled ? 'Enabled' : 'Disabled'}
                                                </span>
                                            </div>
                                            <p className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                                                {record.id} · v{record.version}
                                            </p>
                                            <div className="flex flex-wrap gap-xs pt-xs">
                                                {record.grants.length > 0 ? record.grants.map(cap => (
                                                    <span key={cap} className="rounded-sm border border-[var(--border-color)] bg-[var(--bg-secondary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                                                        {cap}
                                                    </span>
                                                )) : (
                                                    <span className="text-[11px] text-[var(--text-muted)]">No capabilities granted</span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-sm border-t border-[var(--border-color)]/60 pt-md">
                                            <Button size="sm" disabled={!record.enabled || busy} onClick={() => void launchApp(record)}>
                                                Launch
                                            </Button>
                                            <Button size="sm" variant="outline" disabled={busy} onClick={() => void toggleEnabled(record)}>
                                                {record.enabled ? 'Disable' : 'Enable'}
                                            </Button>
                                            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void removeApp(record)} className="ml-auto text-[var(--status-error)] hover:brightness-125">
                                                Remove
                                            </Button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
