import { useState } from 'react';
import { projectsApi } from '../../api/engine/projects/projects.api';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { navigateTo } from '../../core/router';
import { showPage } from '../../store/ui/useLayoutStore';
import { Tabs } from '../../components/ui/Tabs';
import * as Icons from '../../../packages/sdk/src/icons/animated/named';
import { Button, Card, CustomDropdown } from '../../extensions/ui';
import type { ExtensionViewProps } from '../../extensions/registry';
import type { JsonValue } from '../../extensions/storage';
import { useProfileAccess } from '../profile/ProfileAccessState';
import { useProfileQuery } from '../profile/useProfileQuery';
import { useProfileSection } from '../profile/ProfileNavigation';
import { openWorkRoute } from '../notebook/workNavigation';
import { defaultConfig, type WidgetConfig } from './design';
import { WidgetDesigner } from './WidgetDesigner';
import { WidgetInstall } from './WidgetInstall';

const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: Icons.LayoutDashboard },
    { id: 'customize', label: 'Customize', icon: Icons.Palette },
    { id: 'install', label: 'Install', icon: Icons.Code },
    { id: 'chats', label: 'Chats', icon: Icons.MessageSquare },
] as const;
type Tab = typeof tabs[number]['id'];
type Settings = { projectId: string; scriptUrl: string; widgetConfig: WidgetConfig };
const empty: Settings = { projectId: '', scriptUrl: '', widgetConfig: defaultConfig };
const storageKey = 'website-widget-settings';

export function WebsiteWidgetWorkspace({ sdk }: ExtensionViewProps) {
    const identity = useProfileAccess(state => state.identity);
    const endpoint = useConnectionStore(state => state.getBaseUrl());
    const org = identity?.orgs.find(item => item.id === identity.working_org);
    if (!identity || !org) return <section className="p-6">
        <h1 className="text-xl font-bold">Website Chat Widget</h1>
        <p role="status" className="mt-2 text-sm text-[var(--text-secondary)]">Connect to the Engine to open your widget workspace.</p>
    </section>;
    const scope = JSON.stringify([endpoint, identity.user.id, org.id]);
    return <WidgetWorkspace key={scope} sdk={sdk} scope={scope} orgId={org.id}
        orgName={org.personal ? 'Personal' : org.name} readOnly={org.role === 'viewer'} />;
}

function WidgetWorkspace({ sdk, scope, orgId, orgName, readOnly }: ExtensionViewProps & {
    scope: string; orgId: string; orgName: string; readOnly: boolean;
}) {
    const [tab, setTab] = useState<Tab>('dashboard');
    const [settings, setSettings] = useState<Settings>(() =>
        (sdk.storage.get(storageKey) as Record<string, Settings> | null)?.[scope] ?? empty);
    const [error, setError] = useState('');
    const [revision, setRevision] = useState(0);
    const projects = useProfileQuery(projectsApi.list, revision);
    const project = projects.data?.projects.find(item => item.id === settings.projectId);
    function save(patch: Partial<Settings>) {
        if (readOnly) return;
        try {
            const existing = sdk.storage.get(storageKey) as Record<string, JsonValue> | null;
            const next = { ...settings, ...patch };
            const json: JsonValue = JSON.parse(JSON.stringify(next));
            sdk.storage.set(storageKey, { ...existing, [scope]: json });
            setSettings(next);
            setError('');
        } catch {
            setError('Could not save the widget settings on this device.');
            throw new Error('Could not save the widget settings on this device.');
        }
    }
    const openWork = (area?: 'chats', newChat = false) => {
        if (!project) return;
        navigateTo({ view: 'notebook' });
        openWorkRoute({ viewId: 'all', projectId: project.id, area, ...(newChat && { chatId: null }) });
        showPage();
    };
    return <main className="h-full overflow-y-auto">
        <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
            <header className="flex items-center gap-3">
                <Icons.MessageSquare size={25} />
                <div><h1 className="text-xl font-bold">Website Chat Widget</h1><p className="text-sm text-[var(--text-secondary)]">{orgName}</p></div>
            </header>
            <Tabs items={[...tabs]} value={tab} onChange={setTab} variant="underline" />
            {error && <p role="alert" className="text-sm">{error}</p>}
            {tab === 'dashboard' && <div className="grid gap-4 md:grid-cols-2">
                <Card className="space-y-3 p-5">
                    <h2 className="text-base font-semibold">Work project</h2>
                    <p className="text-sm text-[var(--text-secondary)]">Choose where to manage the files and chats for this widget.</p>
                    {projects.error ? <Button variant="outline" onClick={() => setRevision(current => current + 1)}>Retry loading projects</Button>
                        : !projects.data ? <p role="status">Loading projects…</p>
                        : <CustomDropdown floating disabled={readOnly} value={settings.projectId}
                            options={[{ value: '', label: 'No project' }, ...projects.data.projects.map(item => ({ value: item.id, label: item.name }))]}
                            onChange={projectId => { try { save({ projectId }); } catch { /* Error shown above. */ } }} />}
                    {project && <Button variant="outline" onClick={() => openWork()}>Open in Work</Button>}
                </Card>
                <Card className="space-y-3 p-5">
                    <h2 className="text-base font-semibold">Team access</h2>
                    <p className="text-sm text-[var(--text-secondary)]">Use the active organization to manage users and their permissions.</p>
                    <Button variant="outline" onClick={() => {
                        useProfileSection.getState().select('organizations');
                        navigateTo({ view: 'profile' });
                        showPage();
                    }}>Manage organization</Button>
                </Card>
            </div>}
            {tab === 'customize' && <WidgetDesigner saved={settings.widgetConfig} readOnly={readOnly} onSave={widgetConfig => save({ widgetConfig })} />}
            {tab === 'install' && <WidgetInstall orgId={orgId} scriptUrl={settings.scriptUrl}
                design={settings.widgetConfig} readOnly={readOnly} onSave={scriptUrl => save({ scriptUrl })} />}
            {tab === 'chats' && <Card className="space-y-3 p-5">
                <h2 className="text-base font-semibold">Project chats</h2>
                {project ? <>
                    <p className="text-sm text-[var(--text-secondary)]">Open the shared Chat workspace for {project.name}.</p>
                    <div className="flex flex-wrap gap-2">
                        <Button variant="outline" onClick={() => openWork('chats')}>Open project chats</Button>
                        {!readOnly && <Button onClick={() => openWork('chats', true)}>New project chat</Button>}
                    </div>
                </> : <Button variant="outline" onClick={() => setTab('dashboard')}>Choose a Work project</Button>}
            </Card>}
        </div>
    </main>;
}
