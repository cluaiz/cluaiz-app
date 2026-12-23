import { create } from 'zustand';

export type WidgetPageId = 'studio' | 'overview' | 'inbox' | 'crm';
export type StudioTabId = 'install' | 'content' | 'launcher' | 'window' | 'behavior';
export type CrmTabId = 'leads' | 'replies';

interface WidgetNavState {
    page: WidgetPageId;
    studioTab: StudioTabId;
    crmTab: CrmTabId;
    setPage: (page: WidgetPageId) => void;
    setStudioTab: (tab: StudioTabId) => void;
    setCrmTab: (tab: CrmTabId) => void;
    openStudioTab: (tab: StudioTabId) => void;
    openCrmTab: (tab: CrmTabId) => void;
}

export const useWidgetNavStore = create<WidgetNavState>(set => ({
    page: 'studio',
    studioTab: 'install',
    crmTab: 'leads',
    setPage: page => set({ page }),
    setStudioTab: studioTab => set({ studioTab }),
    setCrmTab: crmTab => set({ crmTab }),
    openStudioTab: studioTab => set({ page: 'studio', studioTab }),
    openCrmTab: crmTab => set({ page: 'crm', crmTab }),
}));
