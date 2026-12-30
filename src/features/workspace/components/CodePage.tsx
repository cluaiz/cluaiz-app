import { createPortal } from 'react-dom';
import { Code2, MessageSquare } from '@cluaiz/ui/icon';
import { useViewport } from '../../../core/viewport';
import { useLayoutEffect, useEffect, useState, useSyncExternalStore } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ResizableDivider } from '@cluaiz/ui/layout';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { useProjectStore } from '../../../store/workspace/useProjectStore';
import { useConnectionStore } from '../../../store/engine/useConnectionStore';
import { codeEvent, openCode } from '../../notebook/openProjectIde';
import { useProfileAccess, isProfileViewer } from '../../profile/ProfileAccessState';
import { CodeLanding } from './CodeLanding';
import { CodeChat } from './CodeChat';
import { WorkspaceEditorPane } from './WorkspaceEditorPane';

function subscribe(update: () => void) {
    window.addEventListener(codeEvent, update);
    window.addEventListener('popstate', update);
    return () => {
        window.removeEventListener(codeEvent, update);
        window.removeEventListener('popstate', update);
    };
}

export default function CodePage() {
    const search = useSyncExternalStore(subscribe, () => location.search);
    const params = new URLSearchParams(search);
    const id = params.get('codeProject');
    const { identity, credentialEpoch, identityPending } = useProfileAccess();
    const host = useConnectionStore(s => s.getBaseUrl());
    const scope = JSON.stringify([host, credentialEpoch, identity?.user.id, identity?.working_org]);
    if (identityPending) return <p role="status">Opening Code…</p>;
    if (!id) return <CodeLanding key={scope} />;
    if (isProfileViewer(identity)) return <Failure message="You need edit access to open this project in Code." />;
    return <Project key={JSON.stringify([scope,id])} id={id} chat={params.get('codeChat')} scope={scope} org={identity?.working_org} personal={identity?.orgs.some(o => o.id === identity.working_org && o.personal)} />;
}

function Failure({ message }: { message: string }) {
    return <div className="m-auto space-y-md"><p role="alert">{message}</p>
        <Button onClick={() => openCode()}>Back to Code</Button></div>;
}

function Project({ id, chat, org, scope, personal }: { scope: string; personal?: boolean; id: string; chat: string | null; org?: string | null }) {
    const [ready, setReady] = useState(false);
    const [failed, setFailed] = useState(false);
    const [width, setWidth] = useState(36);
    const [mobileChat, setMobileChat] = useState(false);
    const max = useLayoutStore(s => s.workspaceMaximized);
    const active = useProjectStore(s => s.activeProjectId);
    const root = useProjectStore(s => s.projects[id]?.rootPath);
    useEffect(() => {
        let live = true;
        const current = () => live && useLayoutStore.getState().activeView === 'code'
            && new URLSearchParams(location.search).get('codeProject') === id;
        const store = useProjectStore.getState();
        store.openEngineProject(id, current).then(() => {
            if (current()) setReady(true);
        }).catch(() => { if (current()) setFailed(true); });
        return () => {
            live = false;
            if (useProjectStore.getState().activeProjectId === id) store.closeWorkspace();
            useLayoutStore.getState().setWorkspaceMaximized(false);
        };
    }, [id]);
    const viewport = useViewport();
    const [header, setHeader] = useState<HTMLElement | null>(null);
    useLayoutEffect(() => {
        setHeader(document.getElementById('code-mobile-actions'));
    }, [viewport]);
    const label = mobileChat ? 'Show editor' : 'Project chat';
    const Icon = mobileChat ? Code2 : MessageSquare;
    const toggle = <button type="button" aria-label={label} title={label}
        className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center border-0 bg-transparent p-0 text-[var(--text-primary)] hover:bg-transparent active:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4" onClick={() => setMobileChat(value => !value)}>
        <Icon size={20} aria-hidden="true" />
    </button>;
    if (failed || (ready && active !== id)) return <Failure message="Could not open this project. Check its location and access." />;
    if (!ready || !root) return <p className="m-auto" role="status">Opening project…</p>;
    return <section className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label="Code">
        {header ? createPortal(toggle, header) : viewport !== 'phone' &&
            <div className="flex justify-end px-sm lg:hidden">{toggle}</div>}
        <div className="flex min-h-0 flex-1 overflow-hidden">
            <div className={`min-w-0 flex-1 ${mobileChat ? 'hidden lg:block' : ''}`}><WorkspaceEditorPane code /></div>
            {!max && <div className="hidden lg:flex">
                <ResizableDivider title="Resize project chat" onMouseDown={e => {
                    const box = e.currentTarget.parentElement!.parentElement!.getBoundingClientRect();
                    const move = (event: MouseEvent) => setWidth(Math.max(28, Math.min(55, (box.right - event.clientX) * 100 / box.width)));
                    window.addEventListener('mousemove', move);
                    window.addEventListener('mouseup', () => window.removeEventListener('mousemove', move), { once: true });
                }} />
            </div>}
            <aside style={{ '--code-chat': width + '%' } as React.CSSProperties}
                className={`min-w-0 flex-col overflow-hidden border-l border-[var(--border-color)] lg:w-[var(--code-chat)] ${mobileChat ? 'flex w-full' : 'hidden'} ${max ? 'lg:hidden' : 'lg:flex'}`}>
                <CodeChat scope={scope} personal={personal} id={id} root={root} chat={chat} org={org ?? undefined} />
            </aside>
        </div>
    </section>;
}
