import { useViewport } from '../../core/viewport';
import { navigateTo } from '../../core/router';
import { useLayoutStore } from '../../store/ui/useLayoutStore';

/** The Store and the Library are the page beside the icon rail and nothing else. The saved choice for the other pages stays as it is. */
export const hasNoPanel = (activeView: string) => activeView === 'code' || activeView === 'app-store' || activeView === 'library';

/** Phone: from the page to the list. The Library has no list, so its Back leads to the chats. */
export function backToList(): void {
    if (['code', 'library'].includes(useLayoutStore.getState().activeView)) navigateTo({ view: 'chat' });
    useLayoutStore.getState().setMobilePane('list');
}

/**
 * Whether the sidebar panel (the part next to the icon rail) is closed, for the current screen class:
 * - desktop: the saved `sidebarCollapsed` choice, as before;
 * - tablet: the drawer state (`drawerOpen`), closed by default, so the page keeps the width;
 * - phone: never closed; the list pane is the rail and the panel together, the page pane hides both.
 * `setCollapsed` changes the state that belongs to the current screen class only.
 */
export function useSidebarPanel() {
    const viewport = useViewport();
    const activeView = useLayoutStore(state => state.activeView);
    const saved = useLayoutStore(state => state.sidebarCollapsed);
    const drawerOpen = useLayoutStore(state => state.drawerOpen);
    const none = hasNoPanel(activeView);
    const collapsed = viewport === 'phone' ? false : none ? true : viewport === 'tablet' ? !drawerOpen : saved;
    const setCollapsed = (value: boolean) => {
        if (none) return;
        if (viewport === 'tablet') useLayoutStore.getState().setDrawerOpen(!value);
        else if (viewport === 'desktop') useLayoutStore.getState().setSidebarCollapsed(value);
    };
    return { viewport, collapsed, setCollapsed, none };
}
