import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { projectsApi } from '../../api/engine/projects/projects.api';
import { fsApi } from '../../api/engine/fs';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { navigateTo } from '../../core/router';
import { usePanelStyle } from '../../core/panelStyle';
import { showPage } from '../../store/ui/useLayoutStore';
import { CluaizLogo } from '../../components/ui/CluaizLogo';
import { Button } from '@cluaiz/ui/button';
import { toast } from '@cluaiz/ui/feedback';
import { Badge } from '@cluaiz/ui/display';
import { PageBar } from '@cluaiz/ui/layout';
import type { Period } from '@cluaiz/ui/table';
import { Tabs } from '@cluaiz/ui/navigation';
import { PageAssetsProvider, type PageAssets } from '@cluaiz/page-builder';
import type { ExtensionViewProps } from '../../extensions/registry';
import type { JsonValue } from '../../extensions/storage';
import { useProfileAccess } from '../profile/ProfileAccessState';
import { useProfileQuery } from '../profile/useProfileQuery';
import { useProfileSection } from '../profile/ProfileNavigation';
import { openWorkRoute } from '../notebook/workNavigation';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import {
    DEFAULT_STUDIO_CONFIG,
    mergeStudioConfig,
    type SavedReply,
    type WidgetStudioConfig,
} from './studio/types';
import {
    WIDGET_SCHEMA_VERSION,
    createDefaultWidgetDoc,
    keepDraftCopy,
    parseAndValidateWidgetJson,
    readWidgetJsonFromDisk,
    rememberProject,
    resolveWidgetBaseDir,
    serializeWidgetJson,
    widgetJsonPath,
    writeWidgetJsonToDisk,
    type WidgetJsonDocument,
} from './studio/widgetFileStore';
import { resolveWidgetAssetUrl, saveImageFileAsAsset, subscribeWidgetAssets } from './studio/widgetAssets';
import { WidgetRuntimeContext, type WidgetSaveStatus } from './studio/widgetRuntimeContext';
import { playNotificationSound } from './studio/notifSound';
import { FIXED_POPUP_STAY_SECS, INITIAL_NOTIF_SIM, type NotifSimState } from './studio/NotifBubble';
import { StudioEditor } from './studio/StudioEditor';
import { AiBehaviourPage } from './pages/AiBehaviourPage';
import { WINDOW_BUILDER_TABS } from './studio/WindowStudioEditor';
import { WidgetPageBuilder } from './studio/window/pageBuilderHost';
import type { InlineCardKey, PreviewHighlight, PreviewHighlightZone, WindowSubTabId } from './studio/window/windowTypes';
import { LiveWidgetPreview } from './studio/LiveWidgetPreview';
import { OverviewPage } from './pages/overview/OverviewPage';
import { setupTodo } from './pages/overview/overviewText.ts';
import { KnowledgePage, type ProjectWorkArea } from './pages/KnowledgePage';
import { InboxPage, type InboxStart } from './pages/inbox/InboxPage';
import { LeadsPage } from './pages/LeadsPage';
import type { PageView as LeadsView } from './pages/leads/leadsQuery.ts';
import { InstallPage } from './pages/InstallPage';
import { AnalyticsPage } from './pages/analytics/AnalyticsPage';
import type { Target } from './pages/reports/measures.ts';
import { ReportsPage } from './pages/reports/ReportsPage';
import { readAnalytics } from './data/analyticsRecords.ts';
import { SettingsPage } from './pages/settings/SettingsPage';
import { WidgetSetup } from './pages/setup/WidgetSetup';
import { alertStore } from './alerts/alertSettings.ts';
import { previewAsked, sampleShown } from './data/widgetSource.ts';
import { ServerNotice } from './server/ServerNotice';
import { saveWords } from './server/saveWords.ts';
import { useWidgetServer } from './server/useWidgetServer';
import { AskAi } from './shared/AskAi';
import { NotConnected } from './shared/NotConnected';
import {
    WIDGET_PAGES,
    WIDGET_STUDIO_TABS,
    useWidgetNavStore,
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

/** Pages that fill the room under the bar and scroll inside; the others are a readable column. */
const FULL_PAGES: ReadonlySet<string> = new Set(['overview', 'inbox', 'leads', 'analytics', 'reports', 'settings']);
/** What each of them shows, for the page without a widget */
const SHOWN: Partial<Record<string, string>> = { overview: 'Chats and leads', inbox: 'Chats', leads: 'Leads', analytics: 'Website numbers', reports: 'Reports' };

const STUDIO_TABS = WIDGET_STUDIO_TABS.map(({ id, label }) => ({ id, label }));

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
            orgName={org.name || org.id}
            orgRole={org.role}
            userId={identity.user.id}
            userName={identity.user.name || identity.user.id}
            engineBaseUrl={endpoint}
            readOnly={org.role === 'viewer'}
        />
    );
}

function WidgetWorkspace({
    sdk,
    scope,
    orgId,
    orgName,
    orgRole,
    userId,
    userName,
    engineBaseUrl,
    readOnly,
}: ExtensionViewProps & {
    scope: string;
    orgId: string;
    orgName: string;
    orgRole: string;
    userId: string;
    userName: string;
    engineBaseUrl: string;
    readOnly: boolean;
}) {
    const { page, studioTab, setStudioTab, openStudioTab, setPage } = useWidgetNavStore();
    const [windowSubTab, setWindowSubTab] = useState<WindowSubTabId>('theme');
    const [focusPageId, setFocusPageId] = useState<string | null>(null);
    const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
    const [previewVisible, setPreviewVisible] = useState(true);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [highlight, setHighlight] = useState<PreviewHighlight | null>(null);
    const highlightTimerRef = useRef<number | null>(null);
    const [notifSim, setNotifSim] = useState<NotifSimState>(INITIAL_NOTIF_SIM);
    const [notifPaused, setNotifPaused] = useState(false);
    const { floating, panelClass, panelStyle } = usePanelStyle();
    const [settings, setSettings] = useState<WidgetJsonDocument>(() => createDefaultWidgetDoc());
    const [workspaceRoot, setWorkspaceRoot] = useState('');
    const [saveStatus, setSaveStatus] = useState<WidgetSaveStatus>('loading');
    const [saveError, setSaveError] = useState('');
    const saveTimerRef = useRef<number | null>(null);
    const latestDocRef = useRef<WidgetJsonDocument>(settings);
    const baseDirRef = useRef<string>('');
    /** The folder whose draft is shown; null until it was read */
    const [loadedDir, setLoadedDir] = useState<string | null>(null);
    const hydratedKeyRef = useRef<string>('');
    const activeStudioConfig = settings.studioConfig;
    const syncLiveContext = useWidgetNavStore(state => state.syncLiveContext);
    const [error, setError] = useState('');
    /** A lead's chat, opened from Leads. Leaving the Inbox forgets it, so the Inbox from the sidebar opens as always. */
    const [inboxChatId, setInboxChatId] = useState<string>();
    /** What the Inbox begins with: the view, label and days of a number on another page */
    const [inboxStart, setInboxStart] = useState<InboxStart>();
    /** What Leads begins with: the lead of a chat, or a view asked for on another page, with its days, form and filters */
    const [leadsStart, setLeadsStart] = useState<{ lead?: string; view?: LeadsView; with?: Partial<Pick<Extract<Target, { to: 'leads' }>, 'form' | 'period' | 'filters'>> }>({});
    /** What Analytics begins with: one page of the website, or the choice of the level */
    const [analyticsStart, setAnalyticsStart] = useState<{ page?: string; level?: boolean; period?: Period }>({});
    useEffect(() => { if (page !== 'inbox') { setInboxChatId(undefined); setInboxStart(undefined); } if (page !== 'leads') setLeadsStart({}); if (page !== 'analytics') setAnalyticsStart({}); }, [page]);
    const openLeads = (start: typeof leadsStart) => { setLeadsStart(start); setPage('leads'); };
    const openAnalytics = (start: typeof analyticsStart) => { setAnalyticsStart(start); setPage('analytics'); };
    /** Every number of the Overview and of a report leads to what it counts */
    const openTarget = (target: Target) => {
        if (target.to === 'inbox') { setInboxStart(target); setPage('inbox'); }
        else if (target.to === 'leads') { const { view, form, period, filters } = target; openLeads({ view, with: { ...(form && { form }), ...(period && { period }), ...(filters && { filters }) } }); }
        else if (target.to === 'knowledge') openStudioTab('knowledge');
        else openAnalytics({ period: target.period, ...(target.to === 'page' && { page: target.page }) });
    };
    const openChat = (sessionId: string) => { setInboxChatId(sessionId); setPage('inbox'); };
    /** Where the button of an alert leads. An open Inbox stays as it is, with what was typed there, and only changes the chat */
    const askedPlace = useWidgetNavStore(state => state.asked);
    useEffect(() => {
        if (!askedPlace) return;
        useWidgetNavStore.getState().ask(null);
        const chat = askedPlace.to === 'chat' ? askedPlace.id : askedPlace.to === 'waiting' && page === 'inbox' ? askedPlace.first : null;
        if (chat) { if (page === 'inbox' && chat === inboxChatId) toast.info('Choose the chat in the list. It was opened from here before.'); else openChat(chat); }
        else if (askedPlace.to === 'lead') openLeads({ lead: askedPlace.id });
        else if (askedPlace.to === 'leads') openTarget(askedPlace);
        else openTarget({ to: 'inbox', ...(askedPlace.to === 'waiting' && { view: 'needs_person' as const }) });
    }, [askedPlace]); // eslint-disable-line react-hooks/exhaustive-deps
    /** The first visit on this computer switches the usual alerts on; from then on they come on every page of the App */
    useEffect(() => { alertStore.begin(userId, readOnly); }, [userId, readOnly]);
    const isFixedMode = activeStudioConfig.launcher.triggerMode === 'fixed';
    const notifBudget = isFixedMode
        ? Math.max(1, activeStudioConfig.launcher.notificationBudget || 2)
        : 3;

    latestDocRef.current = settings;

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
    const baseDir = workspaceRoot ? resolveWidgetBaseDir(linkedProject, workspaceRoot) : '';
    const filePath = baseDir ? widgetJsonPath(baseDir) : '';
    baseDirRef.current = baseDir;

    // Fetch Engine workspace root once.
    useEffect(() => {
        let cancelled = false;
        fsApi.getWorkspace()
            .then(res => {
                if (!cancelled) setWorkspaceRoot(res.workspace);
            })
            .catch(err => {
                if (!cancelled) {
                    const msg = err instanceof Error ? err.message : 'Could not reach Engine filesystem.';
                    setSaveStatus('error');
                    setSaveError(msg);
                    setError(msg);
                    setLoadedDir('');
                }
            });
        return () => { cancelled = true; };
    }, []);

    // Load widget.json from project folder via Engine fs.read (one-time migration from legacy localStorage).
    useEffect(() => {
        if (!baseDir || hydratedKeyRef.current === baseDir) return;
        let cancelled = false;
        hydratedKeyRef.current = baseDir;
        setSaveStatus('loading');
        setSaveError('');

        (async () => {
            try {
                const found = await readWidgetJsonFromDisk(baseDir);
                if (cancelled) return;
                // A file in the folder of a project belongs to that project, whatever it says
                const diskDoc = found && linkedProject ? { ...found, projectId: linkedProject.id } : found;
                if (diskDoc) {
                    setSettings(diskDoc);
                    latestDocRef.current = diskDoc;
                    setSaveStatus('saved');
                    setError('');
                    return;
                }

                // One-time migration from legacy localStorage if present.
                const all = sdk.storage.get(STORAGE_KEY) as Record<string, JsonValue> | null;
                const legacyRaw = all?.[scope];
                if (legacyRaw && typeof legacyRaw === 'object') {
                    const legacy = readSettings(legacyRaw);
                    const migrated: WidgetJsonDocument = {
                        schemaVersion: WIDGET_SCHEMA_VERSION,
                        projectId: legacy.projectId,
                        scriptUrl: legacy.scriptUrl,
                        studioConfig: legacy.studioConfig,
                        savedReplies: legacy.savedReplies,
                        updatedAt: new Date().toISOString(),
                    };
                    const written = await writeWidgetJsonToDisk(baseDir, migrated);
                    if (cancelled) return;
                    setSettings(written);
                    latestDocRef.current = written;
                    // Remove legacy localStorage entry ONLY after confirmed disk write.
                    const rest = { ...(all ?? {}) };
                    delete rest[scope];
                    if (Object.keys(rest).length === 0) sdk.storage.remove(STORAGE_KEY);
                    else sdk.storage.set(STORAGE_KEY, rest);
                    setSaveStatus('saved');
                    setError('');
                    return;
                }

                // Fresh empty widget.json: keep clean defaults until first save.
                setSaveStatus('idle');
            } catch (err) {
                if (!cancelled) {
                    const msg = err instanceof Error ? err.message : 'Failed to load widget.json.';
                    setSaveStatus('load-error');
                    setSaveError(msg);
                    setError(msg);
                }
            } finally {
                if (!cancelled) setLoadedDir(baseDir);
            }
        })();

        return () => { cancelled = true; };
    }, [baseDir, sdk, scope]);

    // Auto-open the live Chat preview whenever entering the Chat UI tab.
    useEffect(() => {
        if (page === 'studio' && studioTab === 'window' && windowSubTab === 'chat') {
            const chatPage = activeStudioConfig.window.rich.pages.find(p => p.kind === 'chat');
            setPreviewVisible(true);
            setPreviewOpen(true);
            setFocusPageId(chatPage?.id ?? 'chat');
        }
    }, [page, studioTab, windowSubTab]);

    const triggerHighlight = useCallback((zone: PreviewHighlightZone, label: string, cardKey?: InlineCardKey) => {
        setPreviewVisible(true);
        setPreviewOpen(true);
        setHighlight({ zone, label, cardKey });
        if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = window.setTimeout(() => {
            highlightTimerRef.current = null;
            setHighlight(null);
        }, 2200);
    }, []);

    useEffect(() => () => {
        if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
    }, []);

    useEffect(() => {
        syncLiveContext({
            widgetId: 'default-widget',
            linkedProjectName: linkedProject?.name ?? null,
            liveConfig: activeStudioConfig,
        });
    }, [syncLiveContext, linkedProject?.name, activeStudioConfig]);

    const flushSave = useCallback(async (overrideDoc?: WidgetJsonDocument, overrideDir?: string) => {
        if (readOnly) return;
        const targetDir = overrideDir || baseDirRef.current;
        if (!targetDir) return;
        const toWrite = overrideDoc ?? latestDocRef.current;
        setSaveStatus('saving');
        try {
            const written = await writeWidgetJsonToDisk(targetDir, toWrite);
            setSaveStatus('saved');
            setSaveError('');
            setError('');
            // Sync back any extracted relative asset paths without losing newer edits.
            if (written.updatedAt && !overrideDoc) {
                setSettings(curr => ({
                    ...curr,
                    studioConfig: {
                        ...curr.studioConfig,
                        window: {
                            ...curr.studioConfig.window,
                            rich: {
                                ...curr.studioConfig.window.rich,
                                about: {
                                    ...curr.studioConfig.window.rich.about,
                                    logoUrl: written.studioConfig.window.rich.about.logoUrl,
                                },
                                home: {
                                    ...curr.studioConfig.window.rich.home,
                                    banners: written.studioConfig.window.rich.home.banners,
                                },
                            },
                        },
                    },
                }));
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : 'Could not save widget.json.';
            setSaveStatus('error');
            setSaveError(msg);
            setError(msg);
        }
    }, [readOnly]);

    const scheduleAutoSave = useCallback((nextDoc: WidgetJsonDocument) => {
        if (readOnly) return;
        if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
        setSaveStatus('saving');
        saveTimerRef.current = window.setTimeout(() => {
            saveTimerRef.current = null;
            void flushSave(nextDoc);
        }, 450);
    }, [flushSave, readOnly]);

    // Flush pending debounced save on unmount or window close.
    useEffect(() => {
        const onUnload = () => {
            if (saveTimerRef.current !== null) {
                window.clearTimeout(saveTimerRef.current);
                saveTimerRef.current = null;
                void flushSave(latestDocRef.current);
            }
        };
        window.addEventListener('beforeunload', onUnload);
        return () => {
            window.removeEventListener('beforeunload', onUnload);
            onUnload();
        };
    }, [flushSave]);

    const persist = (patch: Partial<StoredSettings & { serverAddress: string }>) => {
        if (readOnly) return;
        const curr = latestDocRef.current;
        const nextDoc: WidgetJsonDocument = {
            ...curr,
            schemaVersion: WIDGET_SCHEMA_VERSION,
            projectId: patch.projectId ?? curr.projectId,
            scriptUrl: patch.scriptUrl ?? curr.scriptUrl,
            studioConfig: patch.studioConfig ?? curr.studioConfig,
            savedReplies: patch.savedReplies ?? curr.savedReplies,
            serverAddress: patch.serverAddress ?? curr.serverAddress,
            updatedAt: new Date().toISOString(),
        };
        latestDocRef.current = nextDoc;
        setSettings(nextDoc);
        scheduleAutoSave(nextDoc);
    };

    const patchStudio = (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => {
        if (readOnly) return;
        setSettings(curr => {
            const nextConfig = updater(structuredClone(curr.studioConfig));
            const nextDoc: WidgetJsonDocument = {
                ...curr,
                schemaVersion: WIDGET_SCHEMA_VERSION,
                studioConfig: nextConfig,
                updatedAt: new Date().toISOString(),
            };
            latestDocRef.current = nextDoc;
            scheduleAutoSave(nextDoc);
            return nextDoc;
        });
    };

    const saveOrigins = (nextOrigins: string[]) => {
        patchStudio(c => {
            c.behavior.allowedOrigins = nextOrigins;
            return c;
        });
    };

    const saveAssetFile = useCallback(async (prefix: string, file: File): Promise<string> => {
        if (!baseDirRef.current) throw new Error('Engine filesystem is not ready yet.');
        return saveImageFileAsAsset(baseDirRef.current, prefix, file);
    }, []);
    /* The page builder's pictures live in the widget's own assets folder */
    const pageAssets = useMemo<PageAssets>(() => ({
        url: resolveWidgetAssetUrl,
        subscribe: subscribeWidgetAssets,
        upload: file => saveAssetFile('media', file),
    }), [saveAssetFile]);

    const exportJson = () => {
        const text = serializeWidgetJson(latestDocRef.current);
        const blob = new Blob([text], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'widget.json';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    };

    const importJson = async (rawText: string) => {
        // Throws before mutating state so invalid files NEVER break the existing design.
        const imported = parseAndValidateWidgetJson(rawText);
        const nextDoc: WidgetJsonDocument = {
            ...imported,
            projectId: imported.projectId || latestDocRef.current.projectId,
            // The file brings a design. Which widget it is saved to stays as it was.
            serverAddress: latestDocRef.current.serverAddress,
            server: latestDocRef.current.server,
        };
        latestDocRef.current = nextDoc;
        setSettings(nextDoc);
        await flushSave(nextDoc);
    };

    const resetAll = () => {
        patchStudio(() => structuredClone(DEFAULT_STUDIO_CONFIG));
    };

    const openWork = (area?: ProjectWorkArea, trail?: string[], file?: string) => {
        if (!linkedProject) return;
        navigateTo({ view: 'notebook' });
        openWorkRoute({ viewId: 'all', projectId: linkedProject.id, area, trail, file });
        showPage();
    };

    const openAutomations = () => {
        if (!linkedProject) return;
        const from = window.location.pathname + window.location.search;
        const url = new URL('/automation', window.location.origin);
        url.searchParams.set('s', 'workflows');
        url.searchParams.set('home', linkedProject.id);
        window.history.pushState({ view: 'automation', from }, '', url.pathname + url.search);
        useLayoutStore.getState().setActiveView('automation');
    };

    const connectProject = useCallback(async (nextProjectId: string) => {
        if (readOnly) return;
        const target = projectList.find(item => item.id === nextProjectId);
        const nextDir = workspaceRoot ? resolveWidgetBaseDir(target, workspaceRoot) : '';
        const nextDoc: WidgetJsonDocument = {
            ...latestDocRef.current,
            projectId: nextProjectId,
            updatedAt: new Date().toISOString(),
        };
        if (saveTimerRef.current !== null) {
            window.clearTimeout(saveTimerRef.current);
            saveTimerRef.current = null;
        }
        latestDocRef.current = nextDoc;
        setSettings(nextDoc);
        if (nextDir) {
            // Preserve current design by copying widget.json into the selected project folder before loader runs.
            hydratedKeyRef.current = nextDir;
            baseDirRef.current = nextDir;
            setLoadedDir(nextDir);
            await flushSave(nextDoc, nextDir);
            if (target) await rememberProject(workspaceRoot, target.id).catch(() => undefined);
        }
    }, [flushSave, projectList, readOnly, workspaceRoot]);

    const showDoc = (doc: WidgetJsonDocument) => {
        latestDocRef.current = doc;
        setSettings(doc);
        scheduleAutoSave(doc);
    };
    const projectIds = useMemo(() => projects.data ? projects.data.projects.map(one => one.id) : projects.error ? [] : null, [projects.data, projects.error]);
    const server = useWidgetServer({
        current: () => latestDocRef.current,
        ready: loadedDir !== null && loadedDir === baseDir,
        baseDir, projectIds, readOnly,
        engineAddress: engineBaseUrl,
        show: showDoc,
        openProject: projectId => {
            if (saveTimerRef.current !== null) { window.clearTimeout(saveTimerRef.current); saveTimerRef.current = null; void flushSave(latestDocRef.current); }
            const doc = { ...latestDocRef.current, projectId };
            // Or every start would find the draft without a project again, and copy it again
            if (!readOnly && workspaceRoot) void rememberProject(workspaceRoot, projectId).catch(() => undefined);
            latestDocRef.current = doc;
            setSettings(doc);
        },
        keepCopy: doc => baseDirRef.current ? keepDraftCopy(baseDirRef.current, doc) : Promise.reject(new Error('The draft on this computer could not be copied, so it was not replaced.')),
    });
    const words = saveWords(saveStatus, server.state, server.same);
    // With somebody else's version in the way the notice asks which one to keep
    const canSave = !server.state.newer && (server.state.phase === 'empty' || (server.state.widget !== null && !server.same));
    const sampleAsked = useSyncExternalStore(sampleShown.subscribe, sampleShown.get);
    const sample = import.meta.env.DEV && sampleAsked || previewAsked(window.location.search, import.meta.env.DEV);
    const chooseProject = () => openStudioTab('knowledge');
    /** Reports and the cards of the Overview are kept for each widget */
    const keepIn = `${orgId}:${server.state.widget?.id ?? 'widget'}`;
    const notice = (always: boolean, onSettings = false) => <ServerNotice always={always} onSettings={onSettings} view={server} readOnly={readOnly} hasProject={Boolean(settings.projectId)} onChooseProject={chooseProject} />;

    return (
        <WidgetRuntimeContext.Provider
            value={{
                doc: settings,
                filePath,
                baseDir,
                saveStatus,
                saveError,
                saveAssetFile,
                exportJson,
                importJson,
                resetAll,
            }}
        >
        <PageAssetsProvider assets={pageAssets}>
        <div
            className={`cw-widget-studio relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)] ${
                floating ? panelClass : ''
            }`}
            style={panelStyle}
        >
            {/* The Inbox has its own bar: on a phone it goes away while a chat is open */}
            {!FULL_PAGES.has(page) && <PageBar
                actions={<>
                    <Badge tone={words.tone} size="sm" title={saveError || undefined}>{words.text}</Badge>
                    {canSave && !readOnly && (server.state.widget ? <Button size="sm" disabled={server.state.saving} onClick={() => { if (settings.projectId) void server.save(); else chooseProject(); }}>Save</Button>
                        // Installation has this button in its first card, beside the reason
                        : studioTab !== 'install' && <Button size="sm" disabled={server.state.saving} onClick={() => { openStudioTab('install'); if (settings.projectId) void server.save(); }}>Create widget</Button>)}
                    <AskAi />
                </>}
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
            </PageBar>}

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
                <>
                {notice(false)}
                <WidgetPageBuilder
                    config={activeStudioConfig}
                    canEdit={!readOnly && saveStatus !== 'loading'}
                    onPatch={patchStudio}
                />
                </>
            ) : (
            <div className={`cw-workspace-split relative flex min-h-0 flex-1 overflow-hidden ${
                page === 'studio' && previewOpen && activeStudioConfig.window.layout === 'sidepanel' && activeStudioConfig.window.dockSide === 'left'
                    ? 'flex-row-reverse'
                    : 'flex-row'
            }`}>
                {FULL_PAGES.has(page) ? (
                /* The App's shell is the <main> of the page */
                <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
                    {server.nothingYet && !sample && page !== 'settings' ? <>
                        <PageBar title={WIDGET_PAGES.find(one => one.id === page)?.label} />
                        <NotConnected noWidget what={SHOWN[page] ?? 'Chats'} onOpenInstall={() => openStudioTab('install')} />
                    </> : <>
                    {page === 'overview' && (
                        <OverviewPage
                            userId={userId}
                            keepIn={keepIn}
                            paused={activeStudioConfig.status !== 'active'}
                            todo={server.state.phase === 'checking' || server.state.phase === 'problem' ? [] : setupTodo({ project: Boolean(settings.projectId), websites: activeStudioConfig.behavior.allowedOrigins.length, active: activeStudioConfig.status === 'active', onServer: server.state.widget !== null }, openStudioTab)}
                            onOpen={openTarget}
                            onOpenLevel={() => openAnalytics({ level: true })}
                            onOpenChat={openChat}
                            onOpenLead={lead => openLeads({ lead })}
                            onOpenInstall={() => openStudioTab('install')}
                        />
                    )}
                    {page === 'reports' && (
                        <ReportsPage
                            userId={userId}
                            keepIn={keepIn}
                            onOpen={openTarget}
                            onOpenLevel={() => openAnalytics({ level: true })}
                            onOpenInstall={() => openStudioTab('install')}
                        />
                    )}
                    {page === 'analytics' && (
                        <AnalyticsPage
                            settings={server.state.widget ? readAnalytics(server.state.widget.config.analytics) : null}
                            onSaveSettings={server.saveAnalytics}
                            readOnly={readOnly}
                            startPage={analyticsStart.page}
                            startLevel={analyticsStart.level}
                            startPeriod={analyticsStart.period}
                            onOpenInstall={() => openStudioTab('install')}
                        />
                    )}
                    {page === 'inbox' && (
                        <InboxPage
                            userId={userId}
                            userName={userName}
                            readOnly={readOnly}
                            admin={orgRole === 'owner' || orgRole === 'admin'}
                            replies={settings.savedReplies}
                            onSaveReplies={savedReplies => persist({ savedReplies })}
                            onOpenLead={lead => openLeads({ lead })}
                            onOpenInstall={() => openStudioTab('install')}
                            startChatId={inboxChatId}
                            startWith={inboxStart}
                        />
                    )}
                    {page === 'leads' && (
                        <LeadsPage
                            userId={userId}
                            readOnly={readOnly}
                            onOpenInstall={() => openStudioTab('install')}
                            onOpenChat={openChat}
                            startLeadId={leadsStart.lead}
                            startView={leadsStart.view}
                            startWith={leadsStart.with}
                        />
                    )}
                    {page === 'settings' && (
                        <SettingsPage
                            server={server}
                            userId={userId}
                            admin={orgRole === 'owner' || orgRole === 'admin'}
                            readOnly={readOnly}
                            replies={settings.savedReplies}
                            onSaveReplies={savedReplies => persist({ savedReplies })}
                            onOpenStudio={openStudioTab}
                            onOpenLevel={() => openAnalytics({ level: true })}
                            onOpenBlocked={() => openTarget({ to: 'inbox', view: 'blocked' })}
                            notice={notice(false, true)}
                        />
                    )}
                    </>}
                </div>
                ) : (
                <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
                    <div className="mx-auto flex max-w-6xl flex-col gap-lg p-lg">
                        {error && (
                            <p role="alert" className="text-sm text-[var(--status-error)]">
                                {error}
                            </p>
                        )}

                        {page === 'studio' && <div className="mx-auto w-full max-w-4xl empty:hidden">{notice(studioTab === 'install')}</div>}
                        {page === 'studio' && (
                            studioTab === 'install' ? (
                                <>
                                    <InstallPage
                                        widgetId={server.state.widget?.id ?? null}
                                        saved={server.same}
                                        serverAddress={server.serverAddress}
                                        studioConfig={activeStudioConfig}
                                        readOnly={readOnly}
                                        onSaveServerAddress={serverAddress => persist({ serverAddress })}
                                        onSaveOrigins={saveOrigins}
                                    />
                                    <WidgetSetup
                                        config={activeStudioConfig}
                                        projectId={settings.projectId}
                                        projects={projectList}
                                        projectsLoading={!projects.data && !projects.error}
                                        projectsError={Boolean(projects.error)}
                                        readOnly={readOnly}
                                        onRetryProjects={() => setRevision(r => r + 1)}
                                        onSelectProject={projectId => { void connectProject(projectId); }}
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
                                        onOpenProject={() => openWork()}
                                        onManageTeam={() => {
                                            useProfileSection.getState().select('organizations');
                                            navigateTo({ view: 'profile' });
                                            showPage();
                                        }}
                                        onOpenTab={openStudioTab}
                                    />
                                </>
                            ) : studioTab === 'knowledge' ? (
                                <KnowledgePage
                                    projects={projectList}
                                    linkedProject={linkedProject}
                                    projectsLoading={!projects.data && !projects.error}
                                    projectsError={Boolean(projects.error)}
                                    readOnly={readOnly}
                                    onRetryProjects={() => setRevision(r => r + 1)}
                                    onSelectProject={projectId => connectProject(projectId)}
                                    onOpenWork={openWork}
                                    onOpenAutomations={openAutomations}
                                />
                            ) : studioTab === 'behavior' ? (
                                <AiBehaviourPage
                                    config={activeStudioConfig}
                                    canEdit={!readOnly && saveStatus !== 'loading'}
                                    onPatch={patchStudio}
                                />
                            ) : (
                                <StudioEditor
                                    tab={studioTab}
                                    windowSubTab={windowSubTab}
                                    config={activeStudioConfig}
                                    readOnly={readOnly}
                                    saving={saveStatus === 'loading'}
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
                                    onHighlight={triggerHighlight}
                                    onPatch={patchStudio}
                                />
                            )
                        )}

                    </div>
                </div>
                )}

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
                        highlight={highlight}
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
        </PageAssetsProvider>
        </WidgetRuntimeContext.Provider>
    );
}
