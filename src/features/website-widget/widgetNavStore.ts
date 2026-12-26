import { create } from 'zustand';
import type { AlertPlace } from './alerts/alertWatch.ts';
import type { WidgetStudioConfig } from './studio/types';

export type WidgetPageId =
    | 'overview'
    | 'inbox'
    | 'leads'
    | 'analytics'
    | 'reports'
    | 'studio'
    | 'settings';
export type StudioTabId = 'install' | 'knowledge' | 'launcher' | 'window' | 'behavior';
export type CrmTabId = 'leads' | 'replies';
export type WidgetSidebarMode = 'menu' | 'chat';

/** Daily work, and one row for the Studio. What the Studio holds (knowledge, behaviour, installation) has no row of its own. */
export const WIDGET_PAGES: ReadonlyArray<{ id: WidgetPageId; label: string; summary: string }> = [
    { id: 'overview', label: 'Overview', summary: 'Your own dashboard: the work of today, numbers, team and AI.' },
    { id: 'inbox', label: 'Inbox', summary: 'Live conversations, human handoff queue, and saved replies.' },
    { id: 'leads', label: 'Leads', summary: 'Captured visitor leads, pipeline filters, search, and CSV export.' },
    { id: 'analytics', label: 'Analytics', summary: 'Visits, pages, sources, and where attention goes on the website.' },
    { id: 'reports', label: 'Reports', summary: 'Own reports from blocks, with filters, print, and export.' },
    { id: 'studio', label: 'Widget Studio', summary: 'Launcher, chat window, knowledge, behavior, and installation.' },
    { id: 'settings', label: 'Settings', summary: 'Pause, time zone, alerts, saved replies, labels, privacy, and limits.' },
];

export const WIDGET_STUDIO_TABS: ReadonlyArray<{ id: StudioTabId; label: string; summary: string }> = [
    { id: 'launcher', label: 'Launcher', summary: 'Bubble icon, shape, size, brand color, notifications, per-behavior SMS pools, and motion.' },
    { id: 'window', label: 'Chat window', summary: 'Layout mode (floating/sidepanel), theme, header style, size, and start view.' },
    { id: 'knowledge', label: 'Knowledge', summary: 'Connect one project whose sources, agent files, and notes power AI answers.' },
    { id: 'behavior', label: 'Behavior', summary: 'What the AI asks and avoids, AI/human mode, handover, and AI return window.' },
    { id: 'install', label: 'Installation', summary: 'Embed snippet, framework tabs, script endpoint, trusted domains, and checklist.' },
];

export const WIDGET_CRM_TABS: ReadonlyArray<{ id: CrmTabId; label: string }> = [
    { id: 'leads', label: 'Leads pipeline' },
    { id: 'replies', label: 'Saved replies' },
];

const PAGE_PARAM = 'wpage';
/** Addresses of pages that are Studio tabs. */
const STUDIO_ADDRESSES: Partial<Record<string, StudioTabId>> = { knowledge: 'knowledge', 'ai-behavior': 'behavior' };

function readInitialPage(): { page: WidgetPageId; studioTab?: StudioTabId } {
    if (typeof window === 'undefined') return { page: 'overview' };
    const raw = new URLSearchParams(window.location.search).get(PAGE_PARAM);
    if (raw && WIDGET_PAGES.some(p => p.id === raw)) return { page: raw as WidgetPageId };
    const studioTab = raw === 'knowledge' || raw === 'ai-behavior' ? STUDIO_ADDRESSES[raw] : undefined;
    if (studioTab) return { page: 'studio', studioTab };
    return { page: 'overview' };
}

function writePageToUrl(page: WidgetPageId): void {
    if (typeof window === 'undefined') return;
    try {
        const url = new URL(window.location.href);
        if (url.searchParams.get(PAGE_PARAM) === page) return;
        url.searchParams.set(PAGE_PARAM, page);
        window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    } catch {
        /* ignore restricted history contexts */
    }
}

interface WidgetNavState {
    page: WidgetPageId;
    studioTab: StudioTabId;
    crmTab: CrmTabId;
    sidebarMode: WidgetSidebarMode;
    widgetId: string;
    linkedProjectName: string | null;
    liveConfig: WidgetStudioConfig | null;
    /** A place that an alert asked for; the workspace opens it and forgets it */
    asked: AlertPlace | null;
    ask: (place: AlertPlace | null) => void;
    setPage: (page: WidgetPageId) => void;
    setStudioTab: (tab: StudioTabId) => void;
    setCrmTab: (tab: CrmTabId) => void;
    setSidebarMode: (mode: WidgetSidebarMode) => void;
    openStudioTab: (tab: StudioTabId) => void;
    openCrmTab: (tab: CrmTabId) => void;
    syncLiveContext: (patch: {
        widgetId?: string;
        linkedProjectName?: string | null;
        liveConfig?: WidgetStudioConfig | null;
    }) => void;
}

export const useWidgetNavStore = create<WidgetNavState>(set => ({
    studioTab: 'launcher',
    ...readInitialPage(),
    crmTab: 'leads',
    sidebarMode: 'menu',
    widgetId: 'default-widget',
    linkedProjectName: null,
    liveConfig: null,
    asked: null,
    ask: asked => set({ asked }),
    setPage: page => {
        writePageToUrl(page);
        set({ page });
    },
    setStudioTab: studioTab => set({ studioTab }),
    setCrmTab: crmTab => set({ crmTab }),
    setSidebarMode: sidebarMode => set({ sidebarMode }),
    openStudioTab: studioTab => {
        writePageToUrl('studio');
        set({ page: 'studio', studioTab });
    },
    openCrmTab: crmTab => {
        const page: WidgetPageId = crmTab === 'replies' ? 'inbox' : 'leads';
        writePageToUrl(page);
        set({ page, crmTab });
    },
    syncLiveContext: patch => set(patch),
}));

if (typeof window !== 'undefined') {
    window.addEventListener('popstate', () => {
        useWidgetNavStore.setState(readInitialPage());
    });
}
