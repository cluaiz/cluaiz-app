import { create } from 'zustand';
import { isTauri } from '../../core/tauri-api';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { CODE_WORKSPACE_ENABLED } from '../workspace';
import { useProjectStore } from '../../store/workspace/useProjectStore';

export interface InbuiltBrowserTab {
    id: string;
    url: string;
    title: string;
    surfaceLabel?: string;
}

function normalizeWebUrl(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/^(localhost|127\.0\.0\.1|\[::1\]):\d{1,5}(?:[/?#]|$)/i.test(trimmed)) {
        try { return new URL('http://' + trimmed).href; } catch { return null; }
    }
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (/^[a-z0-9.-]+\.[a-z]{2,}(?:\/.*)?$/i.test(trimmed)) return `https://${trimmed}`;
    return null;
}

function deriveTabTitle(url: string): string {
    try {
        const parsed = new URL(url);
        return parsed.host.replace(/^www\./i, '') || url;
    } catch {
        return url;
    }
}

export function isIdeProjectActiveAndOpen(): boolean {
    if (!CODE_WORKSPACE_ENABLED) return false;
    const { activeProjectId, projects, isWorkspaceOpen } = useProjectStore.getState();
    return Boolean(activeProjectId && projects[activeProjectId] && isWorkspaceOpen);
}

interface BrowserStoreState {
    tabs: InbuiltBrowserTab[];
    activeTabId: string | null;
    /** True when browser opened cleanly on the right without a linked IDE project. */
    standaloneOpen: boolean;

    openUrl: (rawUrl: string) => void;
    openBlankTab: (rawUrl?: string) => void;
    setActiveTab: (id: string | null) => void;
    updateTabNavigation: (id: string, url: string) => void;
    syncUrlFromSurface: (surfaceLabel: string, url: string) => void;
    setTabSurfaceLabel: (id: string, surfaceLabel: string | undefined) => void;
    closeTab: (id: string) => void;
    closeStandalone: () => void;
    dismissStandalone: () => void;
}

export const useBrowserStore = create<BrowserStoreState>((set, get) => ({
    tabs: [],
    activeTabId: null,
    standaloneOpen: false,

    openUrl: (rawUrl) => {
        const url = normalizeWebUrl(rawUrl);
        if (!url) return;

        // Dismiss modal previews (such as PDF/Markdown) so the right-side browser tab is immediately visible
        const layout = useLayoutStore.getState();
        if (layout.previewModalAsset) layout.setPreviewModalAsset(null);

        const existing = get().tabs.find((t) => t.url === url);
        const linkedIde = isIdeProjectActiveAndOpen();

        if (existing) {
            set({
                activeTabId: existing.id,
                standaloneOpen: linkedIde ? false : true,
            });
        } else {
            const id = `web-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            const tab: InbuiltBrowserTab = { id, url, title: deriveTabTitle(url) };
            set((state) => ({
                tabs: [...state.tabs, tab],
                activeTabId: id,
                standaloneOpen: linkedIde ? false : true,
            }));
        }

        // The pane stands beside the main chat. On any other page, and under Settings, the link would open out of sight.
        if (layout.activeView !== 'chat' && !(linkedIde && layout.activeView === 'code')) layout.setActiveView('chat');
        if (layout.settingsOpen) document.dispatchEvent(new CustomEvent('close-settings'));

        if (!linkedIde) {
            // Ensure right-side split pane is open when no IDE project is open
            if (layout.splitPaneWidth >= 100) {
                layout.setSplitPaneWidth(50);
            }
        }
    },

    openBlankTab: (rawUrl = 'https://duckduckgo.com') => {
        get().openUrl(rawUrl);
    },

    setActiveTab: (id) => {
        set({ activeTabId: id });
    },

    updateTabNavigation: (id, rawUrl) => {
        const url = normalizeWebUrl(rawUrl);
        if (!url) return;
        const tab = get().tabs.find((t) => t.id === id);
        if (!tab) return;

        set((state) => ({
            tabs: state.tabs.map((t) => (t.id === id ? { ...t, url, title: deriveTabTitle(url) } : t)),
        }));

        if (isTauri() && tab.surfaceLabel) {
            void import('@tauri-apps/api/core').then(({ invoke }) =>
                invoke('browser_surface_navigate', { label: tab.surfaceLabel, url }).catch(() => {})
            );
        }
    },

    syncUrlFromSurface: (surfaceLabel, url) => {
        set((state) => ({
            tabs: state.tabs.map((t) =>
                t.surfaceLabel === surfaceLabel ? { ...t, url, title: deriveTabTitle(url) } : t
            ),
        }));
    },

    setTabSurfaceLabel: (id, surfaceLabel) => {
        set((state) => ({
            tabs: state.tabs.map((t) => (t.id === id ? { ...t, surfaceLabel } : t)),
        }));
    },

    closeTab: (id) => {
        const target = get().tabs.find((t) => t.id === id);
        if (target?.surfaceLabel && isTauri()) {
            void import('@tauri-apps/api/core').then(({ invoke }) =>
                invoke('browser_surface_close', { label: target.surfaceLabel }).catch(() => {})
            );
        }

        const remaining = get().tabs.filter((t) => t.id !== id);
        const nextActive =
            get().activeTabId === id
                ? remaining[remaining.length - 1]?.id ?? null
                : get().activeTabId;
        const stillOpen = remaining.length > 0 ? get().standaloneOpen : false;

        set({
            tabs: remaining,
            activeTabId: nextActive,
            standaloneOpen: stillOpen,
        });

        if (remaining.length === 0 && !isIdeProjectActiveAndOpen()) {
            useLayoutStore.getState().setWorkspaceMaximized(false);
            useLayoutStore.getState().setSplitPaneWidth(100);
        }
    },

    closeStandalone: () => {
        const { tabs } = get();
        if (isTauri()) {
            for (const tab of tabs) {
                if (tab.surfaceLabel) {
                    void import('@tauri-apps/api/core').then(({ invoke }) =>
                        invoke('browser_surface_close', { label: tab.surfaceLabel }).catch(() => {})
                    );
                }
            }
        }
        set({ tabs: [], activeTabId: null, standaloneOpen: false });
        if (!isIdeProjectActiveAndOpen()) {
            useLayoutStore.getState().setWorkspaceMaximized(false);
            useLayoutStore.getState().setSplitPaneWidth(100);
        }
    },

    dismissStandalone: () => {
        if (get().standaloneOpen) {
            set({ standaloneOpen: false });
        }
    },
}));
