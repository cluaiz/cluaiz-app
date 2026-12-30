import { useEffect, useRef, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { FolderUp, Terminal, X } from '@cluaiz/ui/icon';
import { projectsApi } from '../../../api/engine/projects/projects.api';
import { useProjectStore } from '../../../store/workspace/useProjectStore';
import { openCode } from '../../notebook/openProjectIde';
import { RecentWorkspaces } from './RecentWorkspaces';
import { WorkspaceTerminal } from './WorkspaceTerminal';

type Recent = { id: string; name: string; path: string };

export function CodeLanding({ embedded, onClose }: { embedded?: boolean; onClose?: () => void }) {
    const [recent, setRecent] = useState<Recent[]>();
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [terminal, setTerminal] = useState(false);
    const alive = useRef(false);
    useEffect(() => {
        let current = true;
        alive.current = true;
        projectsApi.list().then(({ projects }) => {
            if (current) setRecent(projects.filter(p => p.opened && p.work_dir)
                .sort((a,b) => Date.parse(b.opened!) - Date.parse(a.opened!)).slice(0,5)
                .map(p => ({ id: p.id, name: p.name, path: p.work_dir })));
        }).catch(() => { if (current) setError('Could not load recent projects.'); });
        return () => { current = false; alive.current = false; };
    }, []);
    async function select(id?: string) {
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            if (!id) {
                const path = await projectsApi.pickFolder();
                if (!alive.current) return;
                if (!path) { setError('Folder selection cancelled.'); return; }
                id = (await projectsApi.link(path)).project.id;
            }
            if (!alive.current) return;
            if (embedded) await useProjectStore.getState().openEngineProject(id, () => alive.current);
            else openCode(id);
        } catch (e) {
            if (alive.current) setError(e instanceof Error ? e.message : 'Could not open this folder.');
        } finally { if (alive.current) setBusy(false); }
    }
    return <div className="flex h-full min-h-0 w-full flex-col bg-[var(--bg-primary)] text-[var(--text-primary)]">
        <header className="hidden sm:flex h-10 shrink-0 items-center justify-between border-b border-[var(--border-color)] bg-[var(--bg-secondary)] px-md">
            <h1 className="text-sm font-semibold">Code</h1>
            {onClose && <IconButton size="sm" aria-label="Close Code" onClick={onClose}><X /></IconButton>}
        </header>
        <div className="flex min-h-0 flex-1 overflow-y-auto p-xl">
            <div className="mx-auto my-auto flex w-full max-w-sm flex-col gap-sm">
                <Button disabled={busy} onClick={() => void select()}><FolderUp />{busy ? 'Opening Folder…' : 'Open Folder'}</Button>
                <Button variant="secondary" onClick={() => setTerminal(true)}><Terminal />Open Terminal</Button>
                {error && <p role="alert">{error}</p>}
                {recent && <RecentWorkspaces workspaces={recent} openingPath={null} onOpen={id => void select(id)} />}
            </div>
        </div>
        {terminal && <WorkspaceTerminal isOpen onClose={() => setTerminal(false)} files={{}} projectName="terminal" rootPath="" />}
    </div>;
}
