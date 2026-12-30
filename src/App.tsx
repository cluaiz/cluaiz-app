import { lazy, Suspense, useState, useEffect, useLayoutEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { ThemeProvider } from './core/ThemeProvider';
import { AppShell } from './components/layout/AppShell';
import { CODE_WORKSPACE_ENABLED } from './store/workspace/useProjectStore';
const CodePage = lazy(() => import('./features/workspace/components/CodePage'));
import { ChatWorkspace } from './features/chat/components/ChatWorkspace';
import { SidebarContent } from './components/layout/SidebarContent';
import { BubbleLauncher } from './components/layout/BubbleLauncher';
import { SettingsOverlay } from './features/settings/SettingsOverlay';
import { AuthTokenModal } from './features/settings/components/AuthTokenModal';
import { EngineLaunchGate } from './features/settings/components/EngineLaunchGate';
import { Cpu, Database, Maximize2 } from '@cluaiz/ui/icon';

import { useThemeStore, isThemeDark } from './store/ui/useThemeStore';
import { showPage, useLayoutStore } from './store/ui/useLayoutStore';
import { ExtensionWorkspaceHost } from './features/extensions/ExtensionWorkspaceHost';
import { BrowserBridge } from './features/browser';
import { ExtensionActivities } from './features/extensions/ExtensionActivities';
import { DesktopLifecycleBootstrap } from './core/DesktopLifecycleBootstrap';
import { loadBuiltInPagesWhenIdle } from './extensions/builtInPages';
import { bundledWorkspaceRoutes } from './extensions/bundled';
import { ApiWorkspace } from './features/api/ApiWorkspace';
import { AutomationWorkspace } from './features/automation';
import { AssetPreviewModal } from './features/library';
import { LibraryOpening } from './features/library/components/LibraryOpening';
import { ProjectsOpening } from './features/notebook/ProjectsOpening';
import { StorePage } from './features/store/StorePage';
import { openDeveloper } from './features/developer/openDeveloper';
import { AppStudio } from './features/extensions/AppStudio';
import { isEngineOwner, profileApi } from './api/engine/profile/profile.api';
import { isProfileViewer, useProfileAccess } from './features/profile/ProfileAccessState';
import { ElasticSlider } from '@cluaiz/ui/choice';
import { openChat, sendToItsPlace } from './features/chat/origins/openChat';
import { parseCurrentRoute, pushSettingsRoute, pushViewRoute, pushChatRoute, SettingsTabId, VALID_SETTINGS_TABS } from './core/router';
import { startChatHistory, useChatStore } from './store/chat/useChatStore';
import { useConnectionStore } from './store/engine/useConnectionStore';
import { useEngineStore } from './store/engine/useEngineStore';
import { useSystemEventsStore } from './store/engine/useSystemEventsStore';
import { watchEngine } from './store/engine/engineWatch';
import { startApprovalExpiry } from './features/chat/approvals';
import { startTaskAlerts } from './features/tasks/taskAlerts';
import { startSavingAnswers } from './features/chat/utils/saveAnswer';
import { ToastContainer, toast } from '@cluaiz/ui/feedback';
import { ZoomPopup } from './components/ui/ZoomControl';
import { LaunchSplash } from './components/ui/LaunchSplash';
import { closeTopDialog } from '@cluaiz/ui/overlay';

function MainAppContent() {
    useEffect(() => { startChatHistory(); }, []);
    const engineEndpoint = useConnectionStore(state => state.getBaseUrl());
    const engineProtocol = useConnectionStore(state => state.protocol);
    // The launch splash waits for this: the first Engine check answered (connected, offline or asks for a token)
    const engineAnswered = useEngineStore(state => state.fetchStatus !== 'idle' && state.fetchStatus !== 'loading');
    // The Engine is started here, so every page gets it and not only the chat
    const fetchStatus = useEngineStore(state => state.fetchStatus);
    useEffect(() => {
        const engine = useEngineStore.getState();
        if (engine.fetchStatus === 'idle') void engine.initEngineSettings();
    }, [fetchStatus]);
    // It may be ready after the first question who the user is, which then failed: ask once more
    const identityMissing = useProfileAccess(state => !state.identity && !state.identityPending);
    const askedAgain = useRef(false);
    const [identityRequest, setIdentityRequest] = useState(0);
    useEffect(() => {
        if (fetchStatus !== 'success') { askedAgain.current = false; return; }
        if (!identityMissing || askedAgain.current) return;
        askedAgain.current = true;
        // Pending from here on: what waits for the answer does not go out between the two questions
        useProfileAccess.setState({ identityPending: true });
        setIdentityRequest(count => count + 1);
    }, [fetchStatus, identityMissing]);
    useLayoutEffect(() => {
        let request: AbortController | undefined;
        const refreshIdentity = () => {
            request?.abort();
            const current = new AbortController();
            request = current;
            useProfileAccess.setState(state => ({
                identity: undefined, identityPending: true, credentialEpoch: state.credentialEpoch + 1,
            }));
            void profileApi.identity(current.signal).then(identity => {
                if (!current.signal.aborted) useProfileAccess.setState({ identity, identityPending: false });
            }, () => {
                if (!current.signal.aborted) useProfileAccess.setState({ identityPending: false });
            });
        };
        refreshIdentity();
        window.addEventListener('engine-credential-changed', refreshIdentity);
        return () => { request?.abort(); window.removeEventListener('engine-credential-changed', refreshIdentity); };
    }, [engineEndpoint, engineProtocol, identityRequest]);
    // Settings sync can fail independently of Chat and system.events on the same Engine.
    useEffect(() => useSystemEventsStore.getState().startWatching(), [engineEndpoint, engineProtocol]);
    useEffect(() => watchEngine(), []);
    useEffect(() => useSystemEventsStore.subscribe((state, previous) => {
        const alert = state.securityAlert;
        const identity = useProfileAccess.getState().identity;
        if (alert && alert !== previous.securityAlert && isEngineOwner(identity?.user.id)
            && !isProfileViewer(identity) && typeof alert.data.message === 'string') {
            toast.warning(alert.data.message, { title: 'Engine security alert' });
        }
    }), []);

    const initialRoute = parseCurrentRoute();
    const [isLauncherOpen, setIsLauncherOpen] = useState(false);
    const [launcherCoords, setLauncherCoords] = useState<{x: number, y: number} | null>(null);
    const [settingsState, setSettingsState] = useState<{isOpen: boolean, tab: SettingsTabId}>({
        isOpen: initialRoute.isSettingsOpen,
        tab: initialRoute.settingsTab
    });
    const { theme, darkAccent, lightAccent } = useThemeStore();
    const { activeView, activeExtension, previewModalAsset, setPreviewModalAsset } = useLayoutStore();
    const activeAccent = isThemeDark(theme) ? darkAccent : lightAccent;

    // The rail's Settings button reads this to show itself active and to close Settings on a second click
    useEffect(() => { useLayoutStore.setState({ settingsOpen: settingsState.isOpen }); }, [settingsState.isOpen]);

    const handleOpenSettings = (tab?: string) => {
        // No tab asked for (the rail's Settings button): reopen the tab used last time
        const targetTab = (tab as SettingsTabId) || readLastSettingsTab();
        rememberSettingsTab(targetTab);
        setIsLauncherOpen(false);
        setSettingsState({ isOpen: true, tab: targetTab });
        pushSettingsRoute(targetTab);
    };

    const handleCloseSettings = () => {
        setSettingsState(prev => ({ ...prev, isOpen: false }));
        const activeChatId = useChatStore.getState().activeSessionId;
        if (activeView === 'chat' && activeChatId) {
            pushChatRoute(activeChatId);
        } else {
            pushViewRoute(activeView);
        }
    };

    const handleSettingsTabChange = (newTab: SettingsTabId) => {
        rememberSettingsTab(newTab);
        setSettingsState(prev => ({ ...prev, tab: newTab }));
        pushSettingsRoute(newTab);
    };

    const startChatFromShortcut = (privateChat: boolean, orgId?: string) => {
        if (activeView !== 'chat') {
            // Mount the chat composer before dispatching its new-draft event.
            flushSync(() => useLayoutStore.getState().setActiveView('chat'));
        }
        if (settingsState.isOpen) setSettingsState(previous => ({ ...previous, isOpen: false }));
        setIsLauncherOpen(false);
        showPage();
        document.dispatchEvent(new CustomEvent(privateChat ? 'start-new-private-chat' : 'start-new-chat', { detail: { orgId } }));
    };

    const closeShortcutOverlay = () => {
        if (isLauncherOpen) setIsLauncherOpen(false);
        else if (previewModalAsset) setPreviewModalAsset(null);
        else if (closeTopDialog()) return true;
        else if (settingsState.isOpen) handleCloseSettings();
        else return false;
        return true;
    };

    useEffect(() => loadBuiltInPagesWhenIdle(), []);
    useEffect(() => startApprovalExpiry(), []);
    useEffect(() => startSavingAnswers(), []);
    useEffect(() => startTaskAlerts(), []);

    // The App starts at the address of a chat that belongs to a section or an app
    const chatsRead = useChatStore(state => state.isHydrated);
    useEffect(() => {
        const route = parseCurrentRoute();
        if (chatsRead && route.view === 'chat' && !route.isSettingsOpen && route.activeChatId) sendToItsPlace(route.activeChatId);
    }, [chatsRead]);

    // Synchronize browser URL when activeView changes after user interaction
    const prevRouteSyncRef = useRef<{ activeView: string; activeExtension: unknown; isSettingsOpen: boolean } | null>(null);
    useEffect(() => {
        const prev = prevRouteSyncRef.current;
        prevRouteSyncRef.current = { activeView, activeExtension, isSettingsOpen: settingsState.isOpen };
        // On initial mount (including React 18 StrictMode double-invocation where state has not changed),
        // honor the exact entered browser URL and never overwrite ?c= before ChatStore finishes hydrating!
        if (!prev || (
            prev.activeView === activeView &&
            prev.activeExtension === activeExtension &&
            prev.isSettingsOpen === settingsState.isOpen
        )) {
            const currentRoute = parseCurrentRoute();
            if (!currentRoute.isSettingsOpen && (currentRoute.view === 'app-store' || currentRoute.view === 'app-studio')) showPage();
            if (!currentRoute.isSettingsOpen && currentRoute.view === 'extensions') {
                useLayoutStore.getState().setActiveExtension(currentRoute.extension || null);
            }
            if (currentRoute.isSettingsOpen) {
                pushSettingsRoute(currentRoute.settingsTab, true);
            } else if (currentRoute.view === 'chat') {
                pushChatRoute(currentRoute.activeChatId || null, true);
            } else {
                pushViewRoute(currentRoute.view, true);
            }
            if (!currentRoute.isSettingsOpen && currentRoute.view && currentRoute.view !== useLayoutStore.getState().activeView) {
                useLayoutStore.getState().setActiveView(currentRoute.view);
            }
            return;
        }

        if (!settingsState.isOpen) {
            if (activeView === 'chat') {
                const { activeSessionId, isHydrated } = useChatStore.getState();
                pushChatRoute(isHydrated ? activeSessionId : (parseCurrentRoute().activeChatId ?? activeSessionId));
            } else {
                pushViewRoute(activeView);
            }
        }
    }, [activeView, activeExtension, settingsState.isOpen]);

    useEffect(() => {

        const handleOpenLauncher = (e: any) => {
            if (e.detail && typeof e.detail.x === 'number') {
                setLauncherCoords({ x: e.detail.x, y: e.detail.y });
            } else {
                setLauncherCoords(null);
            }
            // The title bar sits above the menu's backdrop, so a second click on its Menu button
            // reaches the button, not the backdrop; `toggle` lets that click close the menu.
            if (e.detail?.toggle) setIsLauncherOpen(open => !open);
            else setIsLauncherOpen(true);
        };
        document.addEventListener('open-launcher', handleOpenLauncher);
        const openApis = () => openDeveloper('apis');
        document.addEventListener('open-apis', openApis);

        // Popstate handler for browser back/forward buttons
        const handlePopState = () => {
            const route = parseCurrentRoute();
            setSettingsState({
                isOpen: route.isSettingsOpen,
                tab: route.settingsTab
            });
            if (!route.isSettingsOpen && route.view) {
                if (route.view === 'extensions') useLayoutStore.getState().setActiveExtension(route.extension || null);
                else useLayoutStore.getState().setActiveView(route.view);
            }
            if (route.view !== 'notebook' && route.activeChatId !== undefined) {
                const currentActive = useChatStore.getState().activeSessionId;
                if (currentActive !== route.activeChatId) {
                    useChatStore.getState().switchSession(route.activeChatId, false);
                }
                if (route.view === 'chat' && !route.isSettingsOpen && route.activeChatId) sendToItsPlace(route.activeChatId);
            }
        };
        window.addEventListener('popstate', handlePopState);

        const handleOpenSettingsEvent = (e: any) => {
            const requestedTab = e?.detail?.tab;
            handleOpenSettings(requestedTab);
        };
        document.addEventListener('open-settings', handleOpenSettingsEvent);

        // A click on the icon rail (which stays visible next to Settings) closes Settings first.
        const handleCloseSettingsEvent = () => {
            setSettingsState(prev => (prev.isOpen ? { ...prev, isOpen: false } : prev));
        };
        document.addEventListener('close-settings', handleCloseSettingsEvent);

        // Prevent default browser right-click menu
        const handleContextMenu = (e: MouseEvent) => {
            const target = e.target as HTMLElement;
            // Allow right click on input fields, textareas, and contenteditable elements (like the editor)
            if (
                target.tagName === 'INPUT' || 
                target.tagName === 'TEXTAREA' || 
                target.isContentEditable ||
                target.closest('.ProseMirror')
            ) {
                return;
            }
            e.preventDefault();
        };
        document.addEventListener('contextmenu', handleContextMenu);

        // With Tauri dragDropEnabled=false for HTML5 drag-and-drop, keep drops outside dropzones from navigating the WebView.
        const preventWindowDrop = (e: DragEvent) => { e.preventDefault(); };
        window.addEventListener('dragover', preventWindowDrop);
        window.addEventListener('drop', preventWindowDrop);

        return () => {
            document.removeEventListener('open-launcher', handleOpenLauncher);
            document.removeEventListener('open-apis', openApis);
            document.removeEventListener('contextmenu', handleContextMenu);
            window.removeEventListener('dragover', preventWindowDrop);
            window.removeEventListener('drop', preventWindowDrop);
            window.removeEventListener('popstate', handlePopState);
            document.removeEventListener('open-settings', handleOpenSettingsEvent);
            document.removeEventListener('close-settings', handleCloseSettingsEvent);
        };
    }, []);

    const [automationSidebar, setAutomationSidebar] = useState<HTMLDivElement | null>(null);
    const [automationFlyout, setAutomationFlyout] = useState<HTMLDivElement | null>(null);

    return (
        <>
            <AppShell
                onStartChat={startChatFromShortcut}
                onCloseOverlay={closeShortcutOverlay}
                sidebarContent={
                    <SidebarContent
                        automationSidebarRef={setAutomationSidebar}
                        automationFlyoutRef={setAutomationFlyout}
                        onOpenLauncher={(e) => {
                            if (e) {
                                const rect = e.currentTarget.getBoundingClientRect();
                                setLauncherCoords({ x: rect.left, y: rect.bottom + 8 });
                            } else {
                                setLauncherCoords(null);
                            }
                            setIsLauncherOpen(true);
                        }} 
                    />
                }
                mainContent={
                    activeView === 'app-store' ? (
                        <StorePage />
                    ) : activeView === 'app-studio' ? (
                        <AppStudio />
                    ) : activeView === 'notebook' ? (
                        <ExtensionWorkspaceHost {...bundledWorkspaceRoutes.notebook} opening={<ProjectsOpening />} />
                    ) : activeView === 'apis' ? (
                        <ApiWorkspace />
                    ) : activeView === 'automation' ? (
                        <AutomationWorkspace sidebar={automationSidebar} flyout={automationFlyout} />
                    ) : activeView === 'code' && CODE_WORKSPACE_ENABLED ? (
                        <Suspense fallback={<div role="status">Opening Code…</div>}><CodePage /></Suspense>
                    ) : activeView === 'library' ? (
                        <ExtensionWorkspaceHost {...bundledWorkspaceRoutes.library} opening={<LibraryOpening />} />
                    ) : activeView === 'extensions' ? (
                        <ExtensionWorkspaceHost extensionId={activeExtension?.extensionId || ''} viewId={activeExtension?.viewId || ''} />
                    ) : (
                        <ChatWorkspace />
                    )
                }
            />

            {/* Launcher overlay containing the staggered bubbles and aesthetic controls */}
            <BubbleLauncher 
                isOpen={isLauncherOpen} 
                coords={launcherCoords}
                onClose={() => setIsLauncherOpen(false)} 
                onOpenSettings={handleOpenSettings}
            />

            {/* Custom Premium Settings Modal */}
            <SettingsOverlay 
                isOpen={settingsState.isOpen} 
                initialTab={settingsState.tab}
                onClose={handleCloseSettings} 
                onTabChange={handleSettingsTabChange}
            />

            {/* Global Auth Disconnect Recovery Modal */}
            <AuthTokenModal />

            {/* Global Unified Asset & File Preview Modal (Shared across Library and Chat) */}
            <AssetPreviewModal
                asset={previewModalAsset}
                onClose={() => setPreviewModalAsset(null)}
                onJumpToChat={openChat}
            />

            {/* Global Notification & Toast Portal */}
            <ToastContainer />
            <BrowserBridge />
            <ZoomPopup />
            {/* Logo and name with a moving light on every start, above everything, until the first Engine check answers (1.5 to 6 seconds) */}
            <LaunchSplash ready={engineAnswered} />
        </>
    );
}

import React from 'react';

class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean, error: Error | null}> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 20, color: 'red', background: '#fff', height: '100vh' }}>
          <h2>React Runtime Crash:</h2>
          <pre style={{ whiteSpace: 'pre-wrap' }}>{this.state.error?.toString()}</pre>
          <pre style={{ whiteSpace: 'pre-wrap' }}>{this.state.error?.stack}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}


/** The Settings tab opened last, kept on this device so Settings reopens where the user left it */
const LAST_SETTINGS_TAB_KEY = 'cluaiz_settings_last_tab';
function readLastSettingsTab(): SettingsTabId {
    try {
        const saved = localStorage.getItem(LAST_SETTINGS_TAB_KEY);
        if (saved && VALID_SETTINGS_TABS.includes(saved as SettingsTabId)) return saved as SettingsTabId;
    } catch { /* storage blocked: fall back to General */ }
    return 'general';
}
function rememberSettingsTab(tab: SettingsTabId) {
    try { localStorage.setItem(LAST_SETTINGS_TAB_KEY, tab); } catch { /* not kept; nothing else depends on it */ }
}

export default function App() {
    return (
        <ErrorBoundary>
            <ThemeProvider>
                <DesktopLifecycleBootstrap />
                <EngineLaunchGate><MainAppContent /></EngineLaunchGate>
                <ExtensionActivities />
            </ThemeProvider>
        </ErrorBoundary>
    );
}

