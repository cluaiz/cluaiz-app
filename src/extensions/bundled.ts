import { WorkspaceExtensionRegistry } from './registry';

/** This allowlist is code shipped with the App, never a downloaded catalogue's trust flag. */
export const workspaceExtensions = new WorkspaceExtensionRegistry();

workspaceExtensions.registerBundled({
    manifest: { hub_type: 'extension', id: 'cluaiz.notebook', name: 'Notebook', version: '0.1.0',
        host_api: 1, capabilities: [], contributes: { views: [{ id: 'main', title: 'Notebook', slot: 'workspace' }] } },
    grants: [],
    builtIn: true,
    load: async () => {
        const { NotebookHub } = await import('../features/notebook/NotebookHub');
        return { views: { main: NotebookHub } };
    },
});

workspaceExtensions.registerBundled({
    manifest: { hub_type: 'extension', id: 'cluaiz.library', name: 'Library', version: '0.1.0',
        host_api: 1, capabilities: [], contributes: { views: [{ id: 'main', title: 'Library', slot: 'workspace' }] } },
    grants: [],
    builtIn: true,
    load: async () => {
        const { LibraryHub } = await import('../features/library');
        return { views: { main: LibraryHub } };
    },
});

workspaceExtensions.registerBundled({
    manifest: { hub_type: 'extension', id: 'cluaiz.website-widget', name: 'Website Widget', version: '0.1.0',
        host_api: 1, capabilities: ['storage.read', 'storage.write'],
        contributes: { views: [{ id: 'main', title: 'Website Widget', slot: 'workspace' }] } },
    grants: ['storage.read', 'storage.write'],
    chats: {
        owns: chat => Boolean(chat.widget),
        open: async (chat, replace) => (await import('../features/website-widget/widgetChats')).openWidgetChat(chat.id, replace),
    },
    load: async () => {
        const { WebsiteWidgetWorkspace } = await import('../features/website-widget/WebsiteWidgetWorkspace');
        return { views: { main: WebsiteWidgetWorkspace } };
    },
});

/** Legacy route aliases remain stable while mounting uses the same contribution host. */
export const bundledWorkspaceRoutes = {
    notebook: { extensionId: 'cluaiz.notebook', viewId: 'main' },
    library: { extensionId: 'cluaiz.library', viewId: 'main' },
} as const;
