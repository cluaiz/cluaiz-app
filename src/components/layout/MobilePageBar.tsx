import { useEffect, useState } from 'react';
import { BackButton } from '@cluaiz/ui/button';
import { workspaceExtensions } from '../../extensions/bundled';
import { installedExtensions } from '../../extensions/packages/store';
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

/** What the open extension is called; one that was installed is looked up in the list of installed apps. */
function useExtensionName(id?: string): string | undefined {
    const own = id ? workspaceExtensions.get(id)?.manifest.name : undefined, [found, setFound] = useState<{ id: string; name: string }>();
    useEffect(() => {
        if (!id || own) return;
        let active = true;
        installedExtensions.list().then(records => { const name = records.find(record => record.id === id)?.name; if (active && name) setFound({ id, name }); }, () => undefined);
        return () => { active = false; };
    }, [id, own]);
    return own ?? (found?.id === id ? found?.name : undefined);
}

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
    const backLabel = activeView === 'chat' ? 'Chats' : place ?? 'Back';
    return (
        <div className="h-11 shrink-0 flex items-center gap-md px-md border-b border-[var(--border-color)] bg-[var(--bg-secondary)] select-none">
            {/* A finger needs a bigger hit area: 12px around the arrow, still no box behind it */}
            <BackButton label={`Back to ${backLabel}`} onClick={() => useLayoutStore.getState().setMobilePane('list')} className="!-m-md !p-md" />
            <span className="min-w-0 flex-1 truncate text-base font-semibold text-[var(--text-primary)]">{title}</span>
        </div>
    );
}
