import { useEffect, useRef, useState } from 'react';
import { projectsApi } from '../../api/engine/projects/projects.api';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { navigateTo } from '../../core/router';
import { usePanelStyle } from '../../core/panelStyle';
import { showPage } from '../../store/ui/useLayoutStore';
import { PageBar } from '@cluaiz/ui/layout';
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
import { INITIAL_NOTIF_SIM, type NotifSimState } from './studio/NotifBubble';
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
    const [studioSaving] = useState(false);
    const [previewVisible, setPreviewVisible] = useState(true);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [notifSim, setNotifSim] = useState<NotifSimState>(INITIAL_NOTIF_SIM);
    const notifTickRef = useRef<number | null>(null);
    const stopNotifTick = () => {
        if (notifTickRef.current !== null) {
            window.clearInterval(notifTickRef.current);
            notifTickRef.current = null;
        }
    };
    useEffect(() => () => stopNotifTick(), []);
    const { floating, panelClass, panelStyle } = usePanelStyle();
    const [settings, setSettings] = useState(() => {
        const all = sdk.storage.get(STORAGE_KEY) as Record<string, unknown> | null;
        return readSettings(all?.[scope]);
    });
    const activeStudioConfig = studioDraft ?? settings.studioConfig;
    const [error, setError] = useState('');

    useEffect(() => {
        if (!activeStudioConfig.launcher.showTeaser) {
            stopNotifTick();
            setNotifSim(INITIAL_NOTIF_SIM);
        }
    }, [activeStudioConfig.launcher.showTeaser]);

    const triggerNotifNow = () => {
        if (!activeStudioConfig.launcher.showTeaser) return;
        stopNotifTick();
        const budget = Math.max(1, activeStudioConfig.launcher.notificationBudget || 2);
        const staySecs = activeStudioConfig.launcher.teaserDurationSecs ?? 8;
        setNotifSim(prev => {
            if (prev.sentCount >= budget) return { ...prev, phase: 'exhausted' };
            const previewSecs = staySecs === 0 ? 0 : Math.min(staySecs, 10);
            if (previewSecs > 0) {
                notifTickRef.current = window.setInterval(() => {
                    setNotifSim(curr => {
                        if (curr.secsLeft <= 1) {
                            stopNotifTick();
                            const nextUnread = activeStudioConfig.launcher.showUnreadBadge !== false
                                ? Math.min(budget, curr.unreadCount + 1)
                                : curr.unreadCount;
                            return { ...curr, phase: 'folded', unreadCount: nextUnread, secsLeft: 0 };
                        }
                        return { ...curr, secsLeft: curr.secsLeft - 1 };
                    });
                }, 1000);
            }
            return { ...prev, phase: 'showing', sentCount: prev.sentCount + 1, secsLeft: previewSecs };
        });
    };

    const dismissNotifPopup = () => {
        stopNotifTick();
        const budget = Math.max(1, activeStudioConfig.launcher.notificationBudget || 2);
        setNotifSim(curr => ({
            ...curr,
            phase: 'folded',
            unreadCount: activeStudioConfig.launcher.showUnreadBadge !== false ? Math.min(budget, curr.unreadCount + 1) : curr.unreadCount,
            secsLeft: 0,
        }));
    };

    const clearNotifSim = () => {
        stopNotifTick();
        setNotifSim(INITIAL_NOTIF_SIM);
    };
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

    const saveOrigins = (nextOrigins: string[]) => {
        const nextConfig = structuredClone(activeStudioConfig);
        nextConfig.behavior.allowedOrigins = nextOrigins;
        try {
            persist({ studioConfig: nextConfig });
            setStudioDraft(curr => {
                if (!curr) return null;
                const copy = structuredClone(curr);
                copy.behavior.allowedOrigins = nextOrigins;
                return copy;
            });
        } catch {
            /* error shown above */
        }
    };

    const openWork = (area?: 'chats') => {
        if (!linkedProject) return;
        navigateTo({ view: 'notebook' });
        openWorkRoute({ viewId: 'all', projectId: linkedProject.id, area });
        showPage();
    };

    return (
        <div
            className={`relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)] ${
                floating ? panelClass : ''
            }`}
            style={panelStyle}
        >
            <PageBar
                title={page === 'overview' ? 'Overview' : page === 'inbox' ? 'Inbox' : undefined}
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
                                <InstallPage
                                    orgId={orgId}
                                    scriptUrl={settings.scriptUrl}
                                    engineBaseUrl={engineBaseUrl}
                                    studioConfig={activeStudioConfig}
                                    readOnly={readOnly}
                                    onSaveScriptUrl={scriptUrl => persist({ scriptUrl })}
                                    onSaveOrigins={saveOrigins}
                                />
                            ) : (
                                <StudioEditor
                                    tab={studioTab}
                                    config={activeStudioConfig}
                                    readOnly={readOnly}
                                    saving={studioSaving}
                                    notifSim={notifSim}
                                    onTriggerNow={triggerNotifNow}
                                    onDismissPopup={dismissNotifPopup}
                                    onClearNotif={clearNotifSim}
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
                        notifSim={notifSim}
                        onDismissNotif={dismissNotifPopup}
                        onOpenChange={nextOpen => {
                            if (nextOpen) clearNotifSim();
                            setPreviewOpen(nextOpen);
                        }}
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
