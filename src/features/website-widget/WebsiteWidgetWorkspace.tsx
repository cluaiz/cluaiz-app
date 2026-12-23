import { useState } from 'react';
import { projectsApi } from '../../api/engine/projects/projects.api';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { navigateTo } from '../../core/router';
import { showPage } from '../../store/ui/useLayoutStore';
import { PageBar, Sidebar, type SidebarSection } from '@cluaiz/ui/layout';
import * as Icons from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { Dropdown } from '@cluaiz/ui/select';
import type { ExtensionViewProps } from '../../extensions/registry';
import type { JsonValue } from '../../extensions/storage';
import { useProfileAccess } from '../profile/ProfileAccessState';
import { useProfileQuery } from '../profile/useProfileQuery';
import { useProfileSection } from '../profile/ProfileNavigation';
import { openWorkRoute } from '../notebook/workNavigation';
import { defaultConfig, type WidgetConfig } from './design';
import { DESIGNER_SECTIONS, WidgetDesigner, type DesignerSection } from './WidgetDesigner';
import { WidgetInstall } from './WidgetInstall';

type PageId = 'dashboard' | 'customize' | 'install' | 'chats';
const PAGE_TITLES: Record<PageId, string> = {
    dashboard: 'Dashboard',
    customize: 'Customize',
    install: 'Install',
    chats: 'Chats',
};
type Settings = { projectId: string; scriptUrl: string; widgetConfig: WidgetConfig };
const empty: Settings = { projectId: '', scriptUrl: '', widgetConfig: defaultConfig };
const storageKey = 'website-widget-settings';

export function WebsiteWidgetWorkspace({ sdk }: ExtensionViewProps) {
    const identity = useProfileAccess(state => state.identity);
    const endpoint = useConnectionStore(state => state.getBaseUrl());
    const org = identity?.orgs.find(item => item.id === identity.working_org);
    if (!identity || !org) return <section className="p-xl">
        <h1 className="text-2xl font-bold">Website Chat Widget</h1>
        <p role="status" className="mt-sm text-base text-[var(--text-secondary)]">Connect to the Engine to open your widget workspace.</p>
    </section>;
    const scope = JSON.stringify([endpoint, identity.user.id, org.id]);
    return <WidgetWorkspace key={scope} sdk={sdk} scope={scope} orgId={org.id}
        orgName={org.personal ? 'Personal' : org.name} readOnly={org.role === 'viewer'} />;
}

function WidgetWorkspace({ sdk, scope, orgId, orgName, readOnly }: ExtensionViewProps & {
    scope: string; orgId: string; orgName: string; readOnly: boolean;
}) {
    const [tab, setTab] = useState<PageId>('dashboard');
    const [section, setSection] = useState<DesignerSection>('identity');
    const [collapsed, setCollapsed] = useState(false);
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
    const sidebarSections: SidebarSection[] = [
        {
            id: 'main',
            title: 'Main',
            items: [{ id: 'dashboard', label: 'Dashboard', icon: Icons.LayoutDashboard }],
        },
        {
            id: 'widget',
            title: 'Widget',
            items: [
                {
                    id: 'customize',
                    label: 'Customize',
                    icon: Icons.Palette,
                    children: DESIGNER_SECTIONS.map(item => ({
                        id: `customize:${item.id}`,
                        label: item.label,
                        icon: item.icon,
                    })),
                },
                { id: 'install', label: 'Install', icon: Icons.Code },
            ],
        },
        {
            id: 'operations',
            title: 'Operations',
            items: [{ id: 'chats', label: 'Chats', icon: Icons.MessageSquare }],
        },
    ];
    const activeId = tab === 'customize' ? `customize:${section}` : tab;
    const handleSelect = (id: string) => {
        if (id.startsWith('customize:')) {
            setSection(id.slice('customize:'.length) as DesignerSection);
            setTab('customize');
            return;
        }
        setTab(id as PageId);
    };
    const sectionLabel = DESIGNER_SECTIONS.find(item => item.id === section)?.label ?? 'Identity';
    const pageTitle = tab === 'customize' ? `Customize — ${sectionLabel}` : PAGE_TITLES[tab];

    return <div className="flex h-full min-h-0 overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)]">
        <Sidebar
            sections={sidebarSections}
            activeId={activeId}
            onSelect={handleSelect}
            collapsed={collapsed}
            onCollapsedChange={setCollapsed}
            defaultWidth={260}
            minWidth={260}
            storageKey="cluaiz.website-widget.sidebar"
            aria-label="Website widget"
            header={collapsed
                ? <Icons.MessageSquare size={18} aria-hidden="true" />
                : <div className="flex min-w-0 items-center gap-sm">
                    <Icons.MessageSquare size={18} aria-hidden="true" />
                    <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">Website Chat Widget</div>
                        <div className="truncate text-xs text-[var(--text-secondary)]">{orgName}</div>
                    </div>
                </div>}
        />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <PageBar title={pageTitle} />
            <main className="min-h-0 flex-1 overflow-y-auto">
                <div className="mx-auto max-w-6xl space-y-5 p-lg sm:p-xl">
                    {error && <p role="alert" className="text-base">{error}</p>}
                    {tab === 'dashboard' && <div className="grid gap-lg md:grid-cols-2">
                        <Card className="space-y-md p-5">
                            <h2 className="text-lg font-semibold">Work project</h2>
                            <p className="text-base text-[var(--text-secondary)]">Choose where to manage the files and chats for this widget.</p>
                            {projects.error ? <Button variant="outline" onClick={() => setRevision(current => current + 1)}>Retry loading projects</Button>
                                : !projects.data ? <PageSkeleton variant="cards" count={4} label="Loading projects" />
                                : <Dropdown disabled={readOnly} value={settings.projectId}
                                    options={[{ value: '', label: 'No project' }, ...projects.data.projects.map(item => ({ value: item.id, label: item.name }))]}
                                    onChange={projectId => { try { save({ projectId }); } catch { /* Error shown above. */ } }} />}
                            {project && <Button variant="outline" onClick={() => openWork()}>Open in Work</Button>}
                        </Card>
                        <Card className="space-y-md p-5">
                            <h2 className="text-lg font-semibold">Team access</h2>
                            <p className="text-base text-[var(--text-secondary)]">Use the active organization to manage users and their permissions.</p>
                            <Button variant="outline" onClick={() => {
                                useProfileSection.getState().select('organizations');
                                navigateTo({ view: 'profile' });
                                showPage();
                            }}>Manage organization</Button>
                        </Card>
                    </div>}
                    {tab === 'customize' && <WidgetDesigner saved={settings.widgetConfig} readOnly={readOnly}
                        section={section} onSectionChange={setSection} hideTabs
                        onSave={widgetConfig => save({ widgetConfig })} />}
                    {tab === 'install' && <WidgetInstall orgId={orgId} scriptUrl={settings.scriptUrl}
                        design={settings.widgetConfig} readOnly={readOnly} onSave={scriptUrl => save({ scriptUrl })} />}
                    {tab === 'chats' && <Card className="space-y-md p-5">
                        <h2 className="text-lg font-semibold">Project chats</h2>
                        {project ? <>
                            <p className="text-base text-[var(--text-secondary)]">Open the shared Chat workspace for {project.name}.</p>
                            <div className="flex flex-wrap gap-sm">
                                <Button variant="outline" onClick={() => openWork('chats')}>Open project chats</Button>
                                {!readOnly && <Button onClick={() => openWork('chats', true)}>New project chat</Button>}
                            </div>
                        </> : <Button variant="outline" onClick={() => setTab('dashboard')}>Choose a Work project</Button>}
                    </Card>}
                </div>
            </main>
        </div>
    </div>;
}
