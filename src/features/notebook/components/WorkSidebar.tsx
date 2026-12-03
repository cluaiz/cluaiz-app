import { useMemo } from 'react';
import { Icons } from '../../../components/animate-ui/icons';
import { Tooltip } from '../../../components/ui/tooltip';
import { MAX_WORKSPACES, useWorkspaceStore } from '../../../store/notebook/useWorkspaceStore';
import { useNotebookStore } from '../../../store/notebook/useNotebookStore';
import { showPage } from '../../../store/ui/useLayoutStore';
import { WorkspaceRow, useWorkspaceUi } from './WorkspaceParts';

const navClass = (active: boolean) => `flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-xs font-medium transition-colors cursor-pointer ${active
    ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]/60 hover:text-[var(--text-primary)]'}`;

const sectionClass = 'px-2.5 pb-1.5 pt-4 text-px-10 font-semibold uppercase tracking-wider text-[var(--text-muted)]';

/**
 * The Work page's side panel, in the App sidebar where Chats normally is. Views on top (all projects, recently
 * opened), then the person's workspaces: click one to see its projects, "⋯" edits or deletes it, "+" makes one.
 * It reads and writes the same store as the page, so the cards follow whatever is picked here.
 */
export function WorkSidebar() {
    const { workspaces, activeId, openWorkspace } = useWorkspaceStore();
    const { edit } = useWorkspaceUi();
    const notebooks = useNotebookStore((s) => s.notebooks);
    const { setCurrentFolderId, setActivePageId } = useNotebookStore();
    const roots = useMemo(() => Object.values(notebooks).filter((n) => n.parentId === null), [notebooks]);
    const ordered = useMemo(() => [...workspaces].sort((a, b) => b.usedAt - a.usedAt), [workspaces]);

    // Picking anything here returns the page to the project cards (on a phone it also switches to the page)
    const go = (id: string) => { openWorkspace(id); setCurrentFolderId(null); setActivePageId(null); showPage(); };

    return <nav aria-label="Work" className="px-2 pb-4">
        <div className={sectionClass}>Views</div>
        <button type="button" onClick={() => go('all')} className={navClass(activeId === 'all')}>
            <Icons.LayoutGrid className="h-4 w-4 shrink-0" /><span className="flex-1">All projects</span>
            <span className="tabular-nums text-[var(--text-muted)]">{roots.length}</span>
        </button>
        <button type="button" onClick={() => go('recent')} className={navClass(activeId === 'recent')}>
            <Icons.Clock className="h-4 w-4 shrink-0" /><span className="flex-1">Recently opened</span>
        </button>
        <button type="button" onClick={() => go('favorites')} className={navClass(activeId === 'favorites')}>
            <Icons.Star className="h-4 w-4 shrink-0" /><span className="flex-1">Favorites</span>
            <span className="tabular-nums text-[var(--text-muted)]">{roots.filter((n) => n.favorite).length}</span>
        </button>

        <div className="mt-2 flex items-center justify-between border-t border-[var(--border-color)]/60 pr-1">
            <div className={sectionClass}>Workspaces</div>
            {workspaces.length < MAX_WORKSPACES && <Tooltip title="New workspace" position="bottom">
                <button type="button" aria-label="New workspace" onClick={() => edit('new', go)}
                    className="mt-3 flex h-6 w-6 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors cursor-pointer hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]">
                    <Icons.Plus className="h-3.5 w-3.5" />
                </button>
            </Tooltip>}
        </div>
        {ordered.length === 0
            ? <button type="button" onClick={() => edit('new', go)} className={navClass(false)}>
                <Icons.Plus className="h-4 w-4 shrink-0" /><span>New workspace</span>
            </button>
            : ordered.map((ws) => <WorkspaceRow key={ws.id} ws={ws} chosen={ws.id === activeId} onPick={() => go(ws.id)} onDone={() => undefined} />)}
    </nav>;
}

/** The number of workspaces, small at the bottom right of the sidebar's "Work" title */
export function WorkspaceCount() {
    const count = useWorkspaceStore((s) => s.workspaces.length);
    return <span className="pb-0.5 text-px-10 font-medium tabular-nums tracking-normal text-[var(--text-muted)]">{count}</span>;
}
