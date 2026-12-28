import React, { lazy, Suspense, useEffect, useState } from 'react';
import { ExtensionChatWorkspace } from './ExtensionChatWorkspace';
import { workspaceExtensions } from '../../extensions/bundled';
import { builtInPage, isBuiltInPage, loadBuiltInPage } from '../../extensions/builtInPages';
import { createExtensionSession } from '../../extensions/sdk';
import { extensionServices } from '../../extensions/services';
import type { ExtensionModule, ExtensionViewProps, WorkspaceExtensionRegistry } from '../../extensions/registry';
import type { ExtensionSDK, ExtensionServices } from '../../extensions/sdk';
import type { StateStorage } from '../../extensions/storage';
import { documentStateStorage } from '../../extensions/storage';
import type { ExtensionRoute } from '../../extensions/routes';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { Button } from '@cluaiz/ui/button';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { InstalledExtensionWorkspace } from './InstalledExtensionWorkspace';

interface Props extends ExtensionRoute {
    registry?: WorkspaceExtensionRegistry;
    services?: ExtensionServices;
    stateStorage?: StateStorage;
    /** For a page of the App itself: its own frame, drawn while its code is loaded for the first time */
    opening?: React.ReactNode;
}
interface Ready { View: React.ComponentType<ExtensionViewProps>; sdk: ExtensionSDK; withChat: boolean; }
const DeveloperExtensionWorkspace = lazy(() => import('./DeveloperExtensionWorkspace'));

export function ExtensionWorkspaceHost({ extensionId, viewId, registry = workspaceExtensions, services, stateStorage, opening }: Props) {
    if (extensionId === 'developer.preview' && viewId === 'main' && import.meta.env.DEV) {
        return <Suspense fallback={<PageSkeleton variant="workspace" label="Opening extension developer preview" />}><DeveloperExtensionWorkspace /></Suspense>;
    }
    return <ViewFailureBoundary key={`${extensionId}/${viewId}`}>
        {registry === workspaceExtensions && isBuiltInPage(extensionId) ? <BuiltInPage extensionId={extensionId} viewId={viewId} opening={opening} />
            : registry === workspaceExtensions && !registry.get(extensionId)
            ? <InstalledExtensionWorkspace extensionId={extensionId} viewId={viewId} services={services} stateStorage={stateStorage} />
            : <MountedWorkspace extensionId={extensionId} viewId={viewId} registry={registry} services={services} stateStorage={stateStorage} />}
    </ViewFailureBoundary>;
}

/** Projects or the Library: drawn at once when its code is there. It is a part of the App, so it gets no session and no rights to end. */
function BuiltInPage({ extensionId, viewId, opening = null }: Pick<Props, 'extensionId' | 'viewId' | 'opening'>) {
    const [loaded, setLoaded] = useState(() => ({ Page: builtInPage(extensionId, viewId), error: '' }));
    const { Page, error } = loaded, missing = !Page;
    useEffect(() => {
        if (!missing) return;
        let here = true;
        loadBuiltInPage(extensionId, viewId).then(page => { if (here) setLoaded({ Page: page, error: '' }); },
            reason => { if (here) setLoaded({ Page: undefined, error: reason instanceof Error ? reason.message : 'The page could not be loaded.' }); });
        return () => { here = false; };
    }, [extensionId, viewId, missing]);
    return error ? <WorkspaceFailure message={error} /> : Page ? <Page /> : <>{opening}</>;
}

function MountedWorkspace({ extensionId, viewId, registry = workspaceExtensions, services = extensionServices, stateStorage }: Props) {
    const [ready, setReady] = useState<Ready | null>(null);
    const [error, setError] = useState<string | null>(null);
    useEffect(() => {
        let active = true;
        let disposeSession: (() => void) | undefined;
        let disposeModule: (() => void) | undefined;
        setReady(null);
        setError(null);
        registry.loadView(extensionId, viewId).then(async ({ entry, module, View }) => {
            if (!active) return;
            // Lazy storage access: unavailable storage becomes a real SDK operation error, not a render crash.
            const storage = stateStorage || documentStateStorage(window);
            const session = createExtensionSession(entry.manifest, entry.grants, services, storage);
            disposeSession = session.dispose;
            const cleanup: Awaited<ReturnType<NonNullable<ExtensionModule['activate']>>> = await module.activate?.(session.sdk);
            if (!active) {
                if (typeof cleanup === 'function') cleanup();
                session.dispose();
                return;
            }
            disposeModule = typeof cleanup === 'function' ? cleanup : undefined;
            setReady({ View, sdk: session.sdk, withChat: entry.manifest.contributes.views.find(view => view.id === viewId)?.layout === 'with-chat' });
        }).catch(reason => {
            disposeSession?.();
            if (active) setError(reason instanceof Error ? reason.message : 'Workspace activation failed.');
        });
        return () => {
            active = false;
            disposeSession?.();
            try { disposeModule?.(); } catch (reason) { console.error('Workspace cleanup failed', reason); }
        };
    }, [extensionId, viewId, registry, services, stateStorage]);
    if (error) return <WorkspaceFailure message={error} />;
    if (!ready) return <PageSkeleton variant="workspace" label="Opening workspace" />;
    const workspace = <ready.View sdk={ready.sdk} />;
    return ready.withChat ? <ExtensionChatWorkspace View={ready.View} sdk={ready.sdk} /> : workspace;
}

function WorkspaceFailure({ message }: { message: string }) {
    return <div className="flex h-full flex-col items-center justify-center gap-md p-xl text-[var(--text-primary)]" role="alert">
        <p>Workspace could not open.</p>
        <p className="max-w-lg text-base text-[var(--text-secondary)]">{message}</p>
        <Button onClick={() => useLayoutStore.getState().setActiveView('chat')}>Back to chat</Button>
    </div>;
}

class ViewFailureBoundary extends React.Component<{ children: React.ReactNode }, { error: string | null }> {
    state: { error: string | null } = { error: null };
    static getDerivedStateFromError(error: unknown) { return { error: error instanceof Error ? error.message : 'Workspace failed.' }; }
    render() { return this.state.error ? <WorkspaceFailure message={this.state.error} /> : this.props.children; }
}
