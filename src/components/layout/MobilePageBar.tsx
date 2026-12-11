import { Icons as AnimatedIcons } from '../animate-ui/icons';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { useChatStore } from '../../store/chat/useChatStore';
const { ArrowLeft } = AnimatedIcons;

const VIEW_TITLES: Record<string, string> = {
    apis: 'APIs',
    toolkit: 'Models & Tools',
    'app-store': 'App Store',
    'app-studio': 'App Studio',
    library: 'Library',
    automation: 'Automation',
    notebook: 'Work',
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
        <div className="h-11 shrink-0 flex items-center gap-1 px-1.5 border-b border-[var(--border-color)] bg-[var(--bg-secondary)] select-none">
            <button
                type="button"
                onClick={() => useLayoutStore.getState().setMobilePane('list')}
                aria-label={`Back to ${backLabel}`}
                className="h-9 min-w-9 px-2 flex items-center gap-1 rounded-lg text-[var(--text-primary)] active:bg-[var(--bg-tertiary)] cursor-pointer"
            >
                <ArrowLeft size={18} />
            </button>
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--text-primary)]">{title}</span>
        </div>
    );
}
