import { IconButton } from '@cluaiz/ui/button';
import { Sparkles } from '@cluaiz/ui/icon';
import { useViewport } from '../../../core/viewport';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { useWidgetNavStore } from '../widgetNavStore';

/**
 * Opens and closes the chat with the AI in the sidebar. The chat knows the page that is open.
 * The last thing at the right end of a page bar: `<PageBar title="Leads" actions={<>{others}<AskAi /></>} />`
 */
export function AskAi() {
    const viewport = useViewport(), chat = useWidgetNavStore(state => state.sidebarMode === 'chat'), setMode = useWidgetNavStore(state => state.setSidebarMode);
    // On a phone the sidebar and the page are never seen together
    const seen = useLayoutStore(state => (viewport === 'desktop' ? state.sidebarOpen && !state.sidebarCollapsed : viewport === 'tablet' && state.drawerOpen));
    const open = chat && seen, says = open ? 'Close the AI chat' : 'Ask AI about this page';
    const press = () => {
        if (open) { setMode('menu'); if (viewport === 'tablet') useLayoutStore.getState().setDrawerOpen(false); return; }
        setMode('chat');
        if (viewport === 'phone') useLayoutStore.getState().setMobilePane('list');
        else if (viewport === 'tablet') useLayoutStore.getState().setDrawerOpen(true);
        else useLayoutStore.setState({ sidebarOpen: true, sidebarCollapsed: false });
    };
    return <IconButton size="sm" iconSize={16} active={open} aria-label={says} title={says} onClick={press}><Sparkles size={16} aria-hidden="true" /></IconButton>;
}
