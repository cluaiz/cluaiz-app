import { useViewport } from '../../core/viewport';
import { useLayoutStore } from '../../store/ui/useLayoutStore';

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
    const hideAppsPanel = activeView === 'app-store';
    const collapsed = viewport === 'phone' ? false : hideAppsPanel ? true : viewport === 'tablet' ? !drawerOpen : saved;
    const setCollapsed = (value: boolean) => {
        if (hideAppsPanel) return;
        if (viewport === 'tablet') useLayoutStore.getState().setDrawerOpen(!value);
        else if (viewport === 'desktop') useLayoutStore.getState().setSidebarCollapsed(value);
    };
    return { viewport, collapsed, setCollapsed };
}
