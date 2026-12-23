import { create } from 'zustand';
import type { WidgetStudioConfig } from './studio/types';

export type WidgetPageId = 'studio' | 'overview' | 'inbox' | 'crm';
export type StudioTabId = 'install' | 'content' | 'launcher' | 'window' | 'behavior';
export type CrmTabId = 'leads' | 'replies';
export type WidgetSidebarMode = 'menu' | 'chat';

export const WIDGET_PAGES: ReadonlyArray<{ id: WidgetPageId; label: string; summary: string }> = [
    { id: 'studio', label: 'Widget Studio', summary: 'Configure installation, content, launcher, chat window, and behavior.' },
    { id: 'overview', label: 'Overview', summary: 'Widget status, linked project, and launch readiness.' },
    { id: 'inbox', label: 'Inbox', summary: 'Live conversations and human handoff queue.' },
    { id: 'crm', label: 'Leads & replies', summary: 'Captured visitor leads pipeline and saved replies.' },
];

export const WIDGET_STUDIO_TABS: ReadonlyArray<{ id: StudioTabId; label: string; summary: string }> = [
    { id: 'install', label: 'Installation', summary: 'Embed snippet, framework tabs, script endpoint, trusted domains, and checklist.' },
    { id: 'content', label: 'Content', summary: 'Assistant identity, greeting, quick replies, FAQs, and lead form fields.' },
    { id: 'launcher', label: 'Launcher', summary: 'Bubble icon, shape, size, brand color, notifications, per-behavior SMS pools, and motion.' },
    { id: 'window', label: 'Chat window', summary: 'Layout mode (floating/footer), theme, header style, size, and start view.' },
    { id: 'behavior', label: 'Behavior', summary: 'AI/human mode, handoff timeout, and AI return window.' },
];

export const WIDGET_CRM_TABS: ReadonlyArray<{ id: CrmTabId; label: string }> = [
    { id: 'leads', label: 'Leads pipeline' },
    { id: 'replies', label: 'Saved replies' },
];

interface WidgetNavState {
    page: WidgetPageId;
    studioTab: StudioTabId;
    crmTab: CrmTabId;
    sidebarMode: WidgetSidebarMode;
    widgetId: string;
    linkedProjectName: string | null;
    liveConfig: WidgetStudioConfig | null;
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
    page: 'studio',
    studioTab: 'install',
    crmTab: 'leads',
    sidebarMode: 'menu',
    widgetId: 'default-widget',
    linkedProjectName: null,
    liveConfig: null,
    setPage: page => set({ page }),
    setStudioTab: studioTab => set({ studioTab }),
    setCrmTab: crmTab => set({ crmTab }),
    setSidebarMode: sidebarMode => set({ sidebarMode }),
    openStudioTab: studioTab => set({ page: 'studio', studioTab }),
    openCrmTab: crmTab => set({ page: 'crm', crmTab }),
    syncLiveContext: patch => set(patch),
}));
