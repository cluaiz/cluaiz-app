import { useState } from 'react';
import { projectsApi } from '../../api/engine/projects/projects.api';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { navigateTo } from '../../core/router';
import { usePanelStyle } from '../../core/panelStyle';
import { showPage } from '../../store/ui/useLayoutStore';
import { PageBar } from '@cluaiz/ui/layout';
import { Button } from '@cluaiz/ui/button';
import { Tabs } from '@cluaiz/ui/navigation';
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
import { StudioEditor } from './studio/StudioEditor';
import { LiveWidgetPreview } from './studio/LiveWidgetPreview';
import { OverviewPage } from './pages/OverviewPage';
import { InboxPage } from './pages/InboxPage';
import { LeadsRepliesPage } from './pages/LeadsRepliesPage';
import { InstallPage } from './pages/InstallPage';
import { useWidgetNavStore, type CrmTabId, type StudioTabId } from './widgetNavStore';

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

const STUDIO_TABS: Array<{ id: StudioTabId; label: string }> = [
    { id: 'install', label: 'Installation' },
    { id: 'content', label: 'Content' },
    { id: 'launcher', label: 'Launcher' },
    { id: 'window', label: 'Chat window' },
    { id: 'behavior', label: 'Behavior' },
];

const CRM_TABS: Array<{ id: CrmTabId; label: string }> = [
    { id: 'leads', label: 'Leads pipeline' },
    { id: 'replies', label: 'Saved replies' },
];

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
            engineBaseUrl={endpoint}
            readOnly={org.role === 'viewer'}
        />
    );
}

function WidgetWorkspace({
    sdk,
    scope,
    orgId,
    engineBaseUrl,
    readOnly,
}: ExtensionViewProps & {
    scope: string;
    orgId: string;
    engineBaseUrl: string;
    readOnly: boolean;
}) {
    const { page, studioTab, crmTab, setStudioTab, setCrmTab, openStudioTab, openCrmTab, setPage } = useWidgetNavStore();
    const [studioDraft, setStudioDraft] = useState<WidgetStudioConfig | null>(null);
    const [studioSaving, setStudioSaving] = useState(false);
    const [previewVisible, setPreviewVisible] = useState(true);
    const [previewOpen, setPreviewOpen] = useState(false);
    const { floating, panelClass, panelStyle } = usePanelStyle();
    const [settings, setSettings] = useState(() => {
        const all = sdk.storage.get(STORAGE_KEY) as Record<string, unknown> | null;
        return readSettings(all?.[scope]);
    });
    const activeStudioConfig = studioDraft ?? settings.studioConfig;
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

    const openWork = (area?: 'chats') => {
        if (!linkedProject) return;
        navigateTo({ view: 'notebook' });
        openWorkRoute({ viewId: 'all', projectId: linkedProject.id, area });
        showPage();
    };

    const saveActions = page === 'studio' && studioDraft ? (
        <div className="flex items-center gap-sm">
            <Button variant="ghost" size="sm" disabled={studioSaving} onClick={() => setStudioDraft(null)}>
                Discard
            </Button>
            <Button size="sm" disabled={studioSaving} onClick={() => void saveStudioDraft()}>
                Save changes
            </Button>
        </div>
    ) : undefined;

    return (
        <div
            className={`relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)] ${
                floating ? panelClass : ''
            }`}
            style={panelStyle}
        >
            <PageBar
                title={page === 'overview' ? 'Overview' : page === 'inbox' ? 'Inbox' : undefined}
                actions={saveActions}
            >
                {page === 'studio' && (
                    <Tabs
                        variant="underline"
                        size="md"
                        value={studioTab}
                        onChange={val => setStudioTab(val as StudioTabId)}
                        aria-label="Widget Studio"
                        className="border-b-0"
                        items={STUDIO_TABS}
                    />
                )}
                {page === 'crm' && (
                    <Tabs
                        variant="underline"
                        size="md"
                        value={crmTab}
                        onChange={val => setCrmTab(val as CrmTabId)}
                        aria-label="Leads and replies"
                        className="border-b-0"
                        items={CRM_TABS}
                    />
                )}
            </PageBar>

            <div className="relative flex min-h-0 flex-1 overflow-hidden">
                <main className="min-h-0 flex-1 overflow-y-auto">
                    <div className="mx-auto flex max-w-6xl flex-col gap-lg p-lg">
                        {error && (
                            <p role="alert" className="text-sm text-[var(--status-error)]">
                                {error}
                            </p>
                        )}

                        {page === 'overview' && (
                            <OverviewPage
                                config={activeStudioConfig}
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
                                                ...activeStudioConfig,
                                                status: activeStudioConfig.status === 'active' ? 'paused' : 'active',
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
                                onNavigate={(nextPage, nextTab) => {
                                    if (nextPage === 'studio') openStudioTab(nextTab ?? 'install');
                                    else setPage(nextPage);
                                }}
                            />
                        )}

                        {page === 'studio' && (
                            studioTab === 'install' ? (
                                <div className="max-w-4xl pb-2xl">
                                    <InstallPage
                                        orgId={orgId}
                                        scriptUrl={settings.scriptUrl}
                                        engineBaseUrl={engineBaseUrl}
                                        studioConfig={activeStudioConfig}
                                        readOnly={readOnly}
                                        onSaveScriptUrl={scriptUrl => persist({ scriptUrl })}
                                        onPatchConfig={patchStudio}
                                    />
                                </div>
                            ) : (
                                <StudioEditor
                                    tab={studioTab}
                                    config={activeStudioConfig}
                                    readOnly={readOnly}
                                    saving={studioSaving}
                                    onPreviewOpenChange={setPreviewOpen}
                                    onPreviewVisibleChange={setPreviewVisible}
                                    onPatch={patchStudio}
                                />
                            )
                        )}

                        {page === 'inbox' && (
                            <InboxPage
                                projectName={linkedProject?.name}
                                onOpenProjectChats={linkedProject ? () => openWork('chats') : undefined}
                                onOpenStudio={() => openStudioTab('window')}
                                onOpenReplies={() => openCrmTab('replies')}
                            />
                        )}

                        {page === 'crm' && (
                            <LeadsRepliesPage
                                replies={settings.savedReplies}
                                readOnly={readOnly}
                                activeTab={crmTab}
                                hideTabs
                                onSaveReplies={savedReplies => persist({ savedReplies })}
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
    );
}
