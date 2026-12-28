import { BackButton } from '@cluaiz/ui/button';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { useChatStore } from '../../store/chat/useChatStore';
import { backToList } from './useSidebarPanel';
import { useExtensionName } from './useExtensionName';

const VIEW_TITLES: Record<string, string> = {
    apis: 'Developer',
    'app-store': 'Cluaiz Store',
    'app-studio': 'Developer',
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
    const extensionName = useExtensionName(useLayoutStore(state => (state.activeView === 'extensions' ? state.activeExtension?.extensionId : undefined)));
    const place = extensionName ?? VIEW_TITLES[activeView];
    const title = activeView === 'chat' ? chatTitle || 'New chat' : place ?? 'Cluaiz';
    const backLabel = activeView === 'chat' || activeView === 'library' ? 'Chats' : place ?? 'Back';
    return (
        <div className="h-11 shrink-0 flex items-center gap-md px-md border-b border-[var(--border-color)] bg-[var(--bg-secondary)] select-none">
            {/* A finger needs a bigger hit area: 12px around the arrow, still no box behind it */}
            <BackButton label={`Back to ${backLabel}`} onClick={backToList} className="!-m-md !p-md" />
            <span className="min-w-0 flex-1 truncate text-base font-semibold text-[var(--text-primary)]">{title}</span>
        </div>
    );
}
