import { useState } from 'react';
import { projectsApi } from '../../api/engine/projects/projects.api';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { navigateTo } from '../../core/router';
import { usePanelStyle } from '../../core/panelStyle';
import { showPage } from '../../store/ui/useLayoutStore';
import { PageBar, Sidebar, type SidebarSection } from '@cluaiz/ui/layout';
import * as Icons from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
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
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">Website Chat Widget</h1>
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
    const { floating, islands, panelClass, sidebarCardClass, panelStyle, frameStyle } = usePanelStyle();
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
            id: 'customize',
            title: 'Customize',
            items: DESIGNER_SECTIONS.map(item => ({
                id: `customize:${item.id}`,
                label: item.label,
                icon: item.icon,
            })),
        },
        {
            id: 'setup',
            title: 'Install',
            items: [{ id: 'install', label: 'Embed & JSON', icon: Icons.Code }],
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

    const sidebarClass = floating
        ? `${islands ? sidebarCardClass : 'rounded-[var(--radius-lg)]'} !border-0`
        : '';

    return <div
        className={`flex h-full min-h-0 overflow-hidden text-[var(--text-primary)] ${
            floating ? 'gap-sm bg-[var(--frame-bg)] p-sm' : 'bg-[var(--bg-primary)]'
        }`}
        style={frameStyle}
    >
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
            className={sidebarClass}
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
        <div
            className={`flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-primary)] ${
                floating ? panelClass : ''
            }`}
            style={panelStyle}
        >
            <PageBar title={pageTitle} />
            <main className="min-h-0 flex-1 overflow-y-auto">
                <div className="mx-auto max-w-6xl space-y-lg p-lg">
                    {error && <p role="alert" className="text-sm text-[var(--status-error)]">{error}</p>}
                    {tab === 'dashboard' && <div className="grid gap-lg md:grid-cols-2">
                        <Card padding="md">
                            <CardHeader>
                                <CardTitle>Work project</CardTitle>
                                <CardDescription>Choose where to manage the files and chats for this widget.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-md">
                                {projects.error ? <Button variant="outline" size="sm" onClick={() => setRevision(current => current + 1)}>Retry loading projects</Button>
                                    : !projects.data ? <PageSkeleton variant="cards" count={4} label="Loading projects" />
                                    : <Dropdown disabled={readOnly} size="sm" value={settings.projectId}
                                        options={[{ value: '', label: 'No project' }, ...projects.data.projects.map(item => ({ value: item.id, label: item.name }))]}
                                        onChange={projectId => { try { save({ projectId }); } catch { /* Error shown above. */ } }} />}
                                {project && <Button variant="outline" size="sm" onClick={() => openWork()}>Open in Work</Button>}
                            </CardContent>
                        </Card>
                        <Card padding="md">
                            <CardHeader>
                                <CardTitle>Team access</CardTitle>
                                <CardDescription>Use the active organization to manage users and their permissions.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Button variant="outline" size="sm" onClick={() => {
                                    useProfileSection.getState().select('organizations');
                                    navigateTo({ view: 'profile' });
                                    showPage();
                                }}>Manage organization</Button>
                            </CardContent>
                        </Card>
                    </div>}
                    {tab === 'customize' && <WidgetDesigner saved={settings.widgetConfig} readOnly={readOnly}
                        section={section} onSectionChange={setSection} hideTabs
                        onSave={widgetConfig => save({ widgetConfig })} />}
                    {tab === 'install' && <WidgetInstall orgId={orgId} scriptUrl={settings.scriptUrl}
                        design={settings.widgetConfig} readOnly={readOnly} onSave={scriptUrl => save({ scriptUrl })} />}
                    {tab === 'chats' && <Card padding="md">
                        <CardHeader>
                            <CardTitle>Project chats</CardTitle>
                            <CardDescription>
                                {project ? `Open the shared Chat workspace for ${project.name}.` : 'Link a Work project in Dashboard to manage chats.'}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {project ? (
                                <div className="flex flex-wrap gap-sm">
                                    <Button variant="outline" size="sm" onClick={() => openWork('chats')}>Open project chats</Button>
                                    {!readOnly && <Button size="sm" onClick={() => openWork('chats', true)}>New project chat</Button>}
                                </div>
                            ) : <Button variant="outline" size="sm" onClick={() => setTab('dashboard')}>Choose a Work project</Button>}
                        </CardContent>
                    </Card>}
                </div>
            </main>
        </div>
    </div>;
}
