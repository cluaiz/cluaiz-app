import { BackButton } from '@cluaiz/ui/button';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { useChatStore } from '../../store/chat/useChatStore';

const VIEW_TITLES: Record<string, string> = {
    apis: 'APIs',
    toolkit: 'Models & Tools',
    'app-store': 'App Store',
    'app-studio': 'App SDK',
    library: 'Library',
    automation: 'Agents',
    notebook: 'Projects',
    extensions: 'Extension',
    profile: 'Profile',
};

/**
 * Phone layout: the bar above a page with Back to the list (the icon rail and the sidebar panel) and the page
 * name. The system Back gesture does the same (AppShell listens for popstate).
 */
export function MobilePageBar() {
    const activeView = useLayoutStore(state => state.activeView);
    const chatTitle = useChatStore(state => (state.activeSessionId ? state.sessions[state.activeSessionId]?.title : undefined));
    const title = activeView === 'chat' ? chatTitle || 'New chat' : VIEW_TITLES[activeView] ?? 'Cluaiz';
    const backLabel = activeView === 'chat' ? 'Chats' : VIEW_TITLES[activeView] ?? 'Back';
    return (
        <div className="h-11 shrink-0 flex items-center gap-md px-md border-b border-[var(--border-color)] bg-[var(--bg-secondary)] select-none">
            {/* A finger needs a bigger hit area: 12px around the arrow, still no box behind it */}
            <BackButton label={`Back to ${backLabel}`} onClick={() => useLayoutStore.getState().setMobilePane('list')} className="!-m-md !p-md" />
            <span className="min-w-0 flex-1 truncate text-base font-semibold text-[var(--text-primary)]">{title}</span>
        </div>
    );
}
