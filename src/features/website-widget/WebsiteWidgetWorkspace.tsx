import { useState } from 'react';
import { projectsApi } from '../../api/engine/projects/projects.api';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { navigateTo } from '../../core/router';
import { usePanelStyle } from '../../core/panelStyle';
import { showPage } from '../../store/ui/useLayoutStore';
import { PageBar, Sidebar, type SidebarSection } from '@cluaiz/ui/layout';
import { Button } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import * as Icons from '@cluaiz/ui/icon';
import type { ExtensionViewProps } from '../../extensions/registry';
import type { JsonValue } from '../../extensions/storage';
import { useProfileAccess } from '../profile/ProfileAccessState';
import { useProfileQuery } from '../profile/useProfileQuery';
import { useProfileSection } from '../profile/ProfileNavigation';
import { openWorkRoute } from '../notebook/workNavigation';
import {
    DEFAULT_STUDIO_CONFIG,
    mergeStudioConfig,
    type SavedReply,
    type WidgetStudioConfig,
} from './studio/types';
import { StudioEditor, type StudioTab } from './studio/StudioEditor';
import { LiveWidgetPreview } from './studio/LiveWidgetPreview';
import { OverviewPage, type WorkspacePage } from './pages/OverviewPage';
import { InboxPage } from './pages/InboxPage';
import { LeadsRepliesPage, type CrmTab } from './pages/LeadsRepliesPage';
import { InstallPage } from './pages/InstallPage';

const PAGE_TITLES: Record<WorkspacePage, string> = {
    overview: 'Overview',
    studio: 'Widget Studio',
    inbox: 'Inbox',
    crm: 'Leads & replies',
    install: 'Install',
};

interface StoredSettings {
    projectId: string;
    scriptUrl: string;
    studioConfig?: WidgetStudioConfig;
    savedReplies?: SavedReply[];
}

const STORAGE_KEY = 'website-widget-settings';

function readSettings(raw: unknown): {
    projectId: string;
    scriptUrl: string;
    studioConfig: WidgetStudioConfig;
    savedReplies: SavedReply[];
} {
    const rec = (raw && typeof raw === 'object' ? raw : {}) as Partial<StoredSettings>;
    return {
        projectId: typeof rec.projectId === 'string' ? rec.projectId : '',
        scriptUrl: typeof rec.scriptUrl === 'string' ? rec.scriptUrl : '',
        studioConfig: rec.studioConfig ? mergeStudioConfig(rec.studioConfig) : structuredClone(DEFAULT_STUDIO_CONFIG),
        savedReplies: Array.isArray(rec.savedReplies) ? rec.savedReplies : [],
    };
}

export function WebsiteWidgetWorkspace({ sdk }: ExtensionViewProps) {
    const identity = useProfileAccess(state => state.identity);
    const endpoint = useConnectionStore(state => state.getBaseUrl());
    const org = identity?.orgs.find(item => item.id === identity.working_org);
    if (!identity || !org) {
        return (
            <section className="p-xl">
                <h1 className="text-xl font-semibold text-[var(--text-primary)]">Website Chat Widget</h1>
                <p role="status" className="mt-sm text-base text-[var(--text-secondary)]">
                    Connect to the Engine to open your widget workspace.
                </p>
            </section>
        );
    }
    const scope = JSON.stringify([endpoint, identity.user.id, org.id]);
    return (
        <WidgetWorkspace
            key={scope}
            sdk={sdk}
            scope={scope}
            orgId={org.id}
            orgName={org.personal ? 'Personal' : org.name}
            readOnly={org.role === 'viewer'}
        />
    );
}

function WidgetWorkspace({
    sdk,
    scope,
    orgId,
    orgName,
    readOnly,
}: ExtensionViewProps & {
    scope: string;
    orgId: string;
    orgName: string;
    readOnly: boolean;
}) {
    const [page, setPage] = useState<WorkspacePage>('studio');
    const [studioTab, setStudioTab] = useState<StudioTab>('window');
    const [crmTab, setCrmTab] = useState<CrmTab>('leads');
    const [studioDraft, setStudioDraft] = useState<WidgetStudioConfig | null>(null);
    const [studioSaving, setStudioSaving] = useState(false);
    const [previewVisible, setPreviewVisible] = useState(true);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const { floating, islands, panelClass, sidebarCardClass, panelStyle, frameStyle } = usePanelStyle();
    const [settings, setSettings] = useState(() => {
        const all = sdk.storage.get(STORAGE_KEY) as Record<string, unknown> | null;
        return readSettings(all?.[scope]);
    });
    const activeStudioConfig = studioDraft ?? settings.studioConfig;
    const patchStudio = (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => {
        if (readOnly || studioSaving) return;
        setStudioDraft(curr => updater(structuredClone(curr ?? settings.studioConfig)));
    };
    const saveStudioDraft = async () => {
        if (!studioDraft || readOnly) return;
        setStudioSaving(true);
        try {
            persist({ studioConfig: studioDraft });
            setStudioDraft(null);
        } catch {
            /* error shown above */
        } finally {
            setStudioSaving(false);
        }
    };
    const [error, setError] = useState('');
    const [revision, setRevision] = useState(0);
    const projects = useProfileQuery(projectsApi.list, revision);
    const projectList = projects.data?.projects ?? [];
    const linkedProject = projectList.find(item => item.id === settings.projectId);

    const persist = (patch: Partial<StoredSettings>) => {
        if (readOnly) return;
        try {
            const all = sdk.storage.get(STORAGE_KEY) as Record<string, JsonValue> | null;
            const prev = (all?.[scope] && typeof all[scope] === 'object' ? all[scope] : {}) as Record<string, JsonValue>;
            const nextStudio = patch.studioConfig ?? settings.studioConfig;
            const nextReplies = patch.savedReplies ?? settings.savedReplies;
            const nextProjectId = patch.projectId ?? settings.projectId;
            const nextScriptUrl = patch.scriptUrl ?? settings.scriptUrl;
            const storedRecord: JsonValue = JSON.parse(
                JSON.stringify({
                    ...prev,
                    projectId: nextProjectId,
                    scriptUrl: nextScriptUrl,
                    studioConfig: nextStudio,
                    savedReplies: nextReplies,
                }),
            );
            sdk.storage.set(STORAGE_KEY, { ...all, [scope]: storedRecord });
            setSettings({
                projectId: nextProjectId,
                scriptUrl: nextScriptUrl,
                studioConfig: nextStudio,
                savedReplies: nextReplies,
            });
            setError('');
        } catch {
            setError('Could not save widget settings on this device.');
            throw new Error('Could not save widget settings on this device.');
        }
    };

    const openWork = (area?: 'chats') => {
        if (!linkedProject) return;
        navigateTo({ view: 'notebook' });
        openWorkRoute({ viewId: 'all', projectId: linkedProject.id, area });
        showPage();
    };

    const goTo = (nextPage: WorkspacePage, nextStudioTab?: StudioTab) => {
        if (nextStudioTab) setStudioTab(nextStudioTab);
        setPage(nextPage);
    };

    const sidebarSections: SidebarSection[] = [
        {
            id: 'build',
            title: 'Widget',
            items: [
                { id: 'overview', label: 'Overview', icon: Icons.LayoutDashboard },
                { id: 'studio', label: 'Widget Studio', icon: Icons.Palette },
            ],
        },
        {
            id: 'operate',
            title: 'Operations',
            items: [
                { id: 'inbox', label: 'Inbox', icon: Icons.Inbox },
                { id: 'crm', label: 'Leads & replies', icon: Icons.Users },
            ],
        },
        {
            id: 'deploy',
            title: 'Deploy',
            items: [{ id: 'install', label: 'Install', icon: Icons.Code }],
        },
    ];

    const sidebarClass = floating
        ? `${islands ? sidebarCardClass : 'rounded-lg'} !border-0 overflow-visible [&>.ui-sidebar-resize]:!-right-[4px]`
        : '';

    return (
        <div
            className={`flex h-full min-h-0 overflow-hidden text-[var(--text-primary)] ${
                floating ? 'gap-sm bg-[var(--frame-bg)] p-sm' : 'bg-[var(--bg-primary)]'
            }`}
            style={frameStyle}
        >
            <Sidebar
                sections={sidebarSections}
                activeId={page}
                onSelect={id => setPage(id as WorkspacePage)}
                collapsed={collapsed}
                onCollapsedChange={setCollapsed}
                resizable={true}
                defaultWidth={248}
                minWidth={220}
                aria-label="Website widget"
                className={sidebarClass}
                header={
                    collapsed ? undefined : (
                        <div className="flex min-w-0 items-center gap-sm">
                            <Icons.MessageSquare size={16} aria-hidden="true" />
                            <div className="min-w-0">
                                <div className="truncate text-sm font-semibold">Website Widget</div>
                                <div className="truncate text-xs text-[var(--text-secondary)]">{orgName}</div>
                            </div>
                        </div>
                    )
                }
            />

            <div
                className={`relative flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-primary)] ${
                    floating ? panelClass : ''
                }`}
                style={panelStyle}
            >
                <PageBar
                    title={PAGE_TITLES[page]}
                    actions={
                        <div className="flex items-center gap-sm">
                            {page === 'studio' && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setPreviewVisible(v => !v)}
                                >
                                    {previewVisible ? 'Hide widget' : 'Show widget'}
                                </Button>
                            )}
                            <Badge tone={activeStudioConfig.status === 'active' ? 'success' : 'warning'} size="sm">
                                {activeStudioConfig.status === 'active' ? 'Active' : 'Paused'}
                            </Badge>
                        </div>
                    }
                />

                <div className="relative flex min-h-0 flex-1 overflow-hidden">
                <main className="min-h-0 flex-1 overflow-y-auto">
                    <div className="mx-auto flex max-w-7xl flex-col gap-lg p-lg">
                        {error && (
                            <p role="alert" className="text-sm text-[var(--status-error)]">
                                {error}
                            </p>
                        )}

                        {page === 'overview' && (
                            <OverviewPage
                                config={settings.studioConfig}
                                projectId={settings.projectId}
                                scriptUrl={settings.scriptUrl}
                                projects={projectList}
                                projectsLoading={!projects.data && !projects.error}
                                projectsError={Boolean(projects.error)}
                                readOnly={readOnly}
                                onRetryProjects={() => setRevision(r => r + 1)}
                                onSelectProject={projectId => {
                                    try { persist({ projectId }); } catch { /* shown above */ }
                                }}
                                onToggleStatus={() => {
                                    try {
                                        persist({
                                            studioConfig: {
                                                ...settings.studioConfig,
                                                status: settings.studioConfig.status === 'active' ? 'paused' : 'active',
                                            },
                                        });
                                    } catch { /* shown above */ }
                                }}
                                onOpenWork={() => openWork()}
                                onManageOrg={() => {
                                    useProfileSection.getState().select('organizations');
                                    navigateTo({ view: 'profile' });
                                    showPage();
                                }}
                                onNavigate={goTo}
                            />
                        )}

                        {page === 'studio' && (
                            <StudioEditor
                                key={studioTab}
                                config={activeStudioConfig}
                                dirty={studioDraft !== null}
                                readOnly={readOnly}
                                saving={studioSaving}
                                initialTab={studioTab}
                                onPreviewOpenChange={setPreviewOpen}
                                onPreviewVisibleChange={setPreviewVisible}
                                onPatch={patchStudio}
                                onSave={saveStudioDraft}
                                onDiscard={() => setStudioDraft(null)}
                            />
                        )}

                        {page === 'inbox' && (
                            <InboxPage
                                projectName={linkedProject?.name}
                                onOpenProjectChats={linkedProject ? () => openWork('chats') : undefined}
                                onOpenStudio={() => goTo('studio', 'window')}
                                onOpenReplies={() => {
                                    setCrmTab('replies');
                                    setPage('crm');
                                }}
                            />
                        )}

                        {page === 'crm' && (
                            <LeadsRepliesPage
                                key={crmTab}
                                replies={settings.savedReplies}
                                readOnly={readOnly}
                                initialTab={crmTab}
                                onSaveReplies={savedReplies => persist({ savedReplies })}
                            />
                        )}

                        {page === 'install' && (
                            <InstallPage
                                orgId={orgId}
                                scriptUrl={settings.scriptUrl}
                                studioConfig={settings.studioConfig}
                                readOnly={readOnly}
                                onSaveScriptUrl={scriptUrl => persist({ scriptUrl })}
                                onEditDomains={() => goTo('studio', 'behavior')}
                            />
                        )}
                    </div>
                </main>

                {page === 'studio' && (
                    <LiveWidgetPreview
                        config={activeStudioConfig}
                        open={previewOpen}
                        visible={previewVisible}
                        onOpenChange={setPreviewOpen}
                        onPositionChange={pos =>
                            patchStudio(c => {
                                c.launcher.horizontal = pos.horizontal;
                                c.launcher.vertical = pos.vertical;
                                c.launcher.offsetX = pos.offsetX;
                                c.launcher.offsetY = pos.offsetY;
                                return c;
                            })
                        }
                        onLayoutChange={layout =>
                            patchStudio(c => {
                                c.window.layout = layout;
                                return c;
                            })
                        }
                    />
                )}
                </div>
            </div>
        </div>
    );
}
