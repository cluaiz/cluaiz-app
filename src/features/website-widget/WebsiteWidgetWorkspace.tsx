import { useEffect, useState } from 'react';
import { projectsApi } from '../../api/engine/projects/projects.api';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { navigateTo } from '../../core/router';
import { usePanelStyle } from '../../core/panelStyle';
import { showPage } from '../../store/ui/useLayoutStore';
import { CluaizLogo } from '../../components/ui/CluaizLogo';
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
import { playNotificationSound } from './studio/notifSound';
import { FIXED_POPUP_STAY_SECS, INITIAL_NOTIF_SIM, type NotifSimState } from './studio/NotifBubble';
import { StudioEditor } from './studio/StudioEditor';
import { WINDOW_BUILDER_TABS } from './studio/WindowStudioEditor';
import { ElementorStudio } from './studio/window/elementor/ElementorStudio';
import type { WindowSubTabId } from './studio/window/windowTypes';
import { LiveWidgetPreview } from './studio/LiveWidgetPreview';
import { OverviewPage } from './pages/OverviewPage';
import { InboxPage } from './pages/InboxPage';
import { LeadsRepliesPage } from './pages/LeadsRepliesPage';
import { InstallPage } from './pages/InstallPage';
import {
    WIDGET_CRM_TABS,
    WIDGET_STUDIO_TABS,
    useWidgetNavStore,
    type CrmTabId,
    type StudioTabId,
} from './widgetNavStore';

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

const STUDIO_TABS = WIDGET_STUDIO_TABS.map(({ id, label }) => ({ id, label }));
const CRM_TABS = WIDGET_CRM_TABS.map(({ id, label }) => ({ id, label }));

export function WebsiteWidgetWorkspace({ sdk }: ExtensionViewProps) {
    const identity = useProfileAccess(state => state.identity);
    const endpoint = useConnectionStore(state => state.getBaseUrl());
    const org = identity?.orgs.find(item => item.id === identity.working_org);
    if (!identity || !org) {
        return (
            <section
                className="flex h-full min-h-0 flex-1 flex-col items-center justify-center gap-md bg-[var(--bg-primary)] p-xl"
                role="status"
                aria-live="polite"
            >
                <CluaizLogo size={56} glow className="animate-pulse" />
                <p className="animate-pulse text-sm font-medium tracking-wide text-[var(--text-secondary)]">
                    Loading...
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
    const [windowSubTab, setWindowSubTab] = useState<WindowSubTabId>('theme');
    const [focusPageId, setFocusPageId] = useState<string | null>(null);
    const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
    const [previewVisible, setPreviewVisible] = useState(true);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [notifSim, setNotifSim] = useState<NotifSimState>(INITIAL_NOTIF_SIM);
    const [notifPaused, setNotifPaused] = useState(false);
    const { floating, panelClass, panelStyle } = usePanelStyle();
    const [settings, setSettings] = useState(() => {
        const all = sdk.storage.get(STORAGE_KEY) as Record<string, unknown> | null;
        return readSettings(all?.[scope]);
    });
    const activeStudioConfig = studioDraft ?? settings.studioConfig;
    const syncLiveContext = useWidgetNavStore(state => state.syncLiveContext);
    const [error, setError] = useState('');
    const isFixedMode = activeStudioConfig.launcher.triggerMode === 'fixed';
    const notifBudget = isFixedMode
        ? Math.max(1, activeStudioConfig.launcher.notificationBudget || 2)
        : 3;

    useEffect(() => {
        if (!activeStudioConfig.launcher.showTeaser) {
            setNotifPaused(false);
            setNotifSim(INITIAL_NOTIF_SIM);
        }
    }, [activeStudioConfig.launcher.showTeaser]);

    useEffect(() => {
        if (notifSim.phase !== 'showing' || notifPaused) return;
        const timer = window.setInterval(() => {
            setNotifSim(curr => {
                if (curr.phase !== 'showing') return curr;
                if (curr.secsLeft <= 1) {
                    const nextUnread = curr.unreadCount + 1;
                    const nextPhase = isFixedMode && curr.sentCount >= notifBudget ? 'exhausted' : 'folded';
                    return { ...curr, phase: nextPhase, unreadCount: nextUnread, secsLeft: 0 };
                }
                return { ...curr, secsLeft: curr.secsLeft - 1 };
            });
        }, 1000);
        return () => window.clearInterval(timer);
    }, [notifSim.phase, notifPaused, isFixedMode, notifBudget]);

    const triggerNotifNow = () => {
        if (!activeStudioConfig.launcher.showTeaser) return;
        setNotifPaused(false);
        playNotificationSound(activeStudioConfig.launcher.notificationSound ?? 'pulse');
        setNotifSim(prev => {
            const restarting = prev.sentCount >= notifBudget;
            return {
                phase: 'showing',
                sentCount: restarting ? 1 : prev.sentCount + 1,
                unreadCount: prev.unreadCount,
                secsLeft: FIXED_POPUP_STAY_SECS,
            };
        });
    };

    const dismissNotifPopup = () => {
        setNotifPaused(false);
        setNotifSim(curr => ({
            ...curr,
            phase: isFixedMode && curr.sentCount >= notifBudget ? 'exhausted' : 'folded',
            unreadCount: curr.unreadCount + 1,
            secsLeft: 0,
        }));
    };

    const clearNotifSim = () => {
        setNotifPaused(false);
        setNotifSim(INITIAL_NOTIF_SIM);
    };
    const [revision, setRevision] = useState(0);
    const projects = useProfileQuery(projectsApi.list, revision);
    const projectList = projects.data?.projects ?? [];
    const linkedProject = projectList.find(item => item.id === settings.projectId);
    useEffect(() => {
        syncLiveContext({
            widgetId: 'default-widget',
            linkedProjectName: linkedProject?.name ?? null,
            liveConfig: activeStudioConfig,
        });
    }, [syncLiveContext, linkedProject?.name, activeStudioConfig]);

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
            className={`cw-widget-studio relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)] ${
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

            {page === 'studio' && studioTab === 'window' && (
                <div className="flex shrink-0 items-center overflow-x-auto border-b border-[var(--border-color)] bg-[var(--bg-primary)] px-lg">
                    <Tabs
                        variant="underline"
                        size="md"
                        value={windowSubTab}
                        onChange={val => setWindowSubTab(val as WindowSubTabId)}
                        aria-label="Chat window builder"
                        className="border-b-0"
                        items={WINDOW_BUILDER_TABS}
                    />
                </div>
            )}

            {page === 'studio' && studioTab === 'window' && windowSubTab === 'pages' ? (
                <ElementorStudio
                    config={activeStudioConfig}
                    canEdit={!readOnly && !studioSaving}
                    onPatch={patchStudio}
                />
            ) : (
            <div className={`cw-workspace-split relative flex min-h-0 flex-1 overflow-hidden ${
                page === 'studio' && previewOpen && activeStudioConfig.window.layout === 'sidepanel' && activeStudioConfig.window.dockSide === 'left'
                    ? 'flex-row-reverse'
                    : 'flex-row'
            }`}>
                <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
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
                                    windowSubTab={windowSubTab}
                                    config={activeStudioConfig}
                                    readOnly={readOnly}
                                    saving={studioSaving}
                                    previewOpen={previewOpen}
                                    notifSim={notifSim}
                                    notifPaused={notifPaused}
                                    onNotifHoverChange={setNotifPaused}
                                    onTriggerNow={triggerNotifNow}
                                    onDismissPopup={dismissNotifPopup}
                                    onClearNotif={clearNotifSim}
                                    onPreviewOpenChange={setPreviewOpen}
                                    onPreviewVisibleChange={setPreviewVisible}
                                    onFocusPage={pageId => {
                                        setFocusPageId(pageId);
                                        setPreviewVisible(true);
                                        setPreviewOpen(true);
                                    }}
                                    selectedBlockId={selectedBlockId}
                                    onSelectBlock={setSelectedBlockId}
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
                        notifPaused={notifPaused}
                        onNotifHoverChange={setNotifPaused}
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
                        onDockSideChange={side =>
                            patchStudio(c => {
                                c.window.dockSide = side;
                                c.launcher.horizontal = side;
                                return c;
                            })
                        }
                        onResize={size =>
                            patchStudio(c => {
                                if (size.widthPx !== undefined) c.window.widthPx = size.widthPx;
                                if (size.heightPx !== undefined) c.window.heightPx = size.heightPx;
                                return c;
                            })
                        }
                        focusPageId={focusPageId}
                        selectedBlockId={windowSubTab === 'pages' ? selectedBlockId : null}
                        onSelectBlock={id => {
                            setSelectedBlockId(id);
                            setWindowSubTab('pages');
                            setPreviewVisible(true);
                            setPreviewOpen(true);
                        }}
                    />
                )}
            </div>
            )}
        </div>
    );
}
