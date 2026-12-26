import { useEffect, useMemo } from 'react';
import { createAnimateIconsIcon } from '@cluaiz/ui/icon';
import * as NotebookIcons from '../icons';
import { Tooltip } from '@cluaiz/ui/feedback';
import { MAX_WORKSPACES, useWorkspaceStore } from '../../../store/notebook/useWorkspaceStore';
import { useNotebookStore } from '../../../store/notebook/useNotebookStore';
import { showPage } from '../../../store/ui/useLayoutStore';
import { WorkspaceRow, useWorkspaceUi } from './WorkspaceParts';
import { artifactOfView, artifactView, ARTIFACTS_VIEW, openWorkRoute, PERSONAL_VIEW, useWorkRoute } from '../workNavigation';
import { artifactsOffered, loadArtifacts, useArtifactItems } from '../../../store/library/useArtifactItems';
import { Lucide, User } from '@cluaiz/ui/icon';
import { PROJECT_MODES, projectModeView } from '../projectModes';
import { ClockIcon, LayoutGridIcon, ListChecksIcon } from '@animateicons/react/lucide';
import { Button } from '@cluaiz/ui/button';

const AllProjectsIcon = createAnimateIconsIcon(LayoutGridIcon);
const RecentlyOpenedIcon = createAnimateIconsIcon(ClockIcon);
const modeIcons = { code: NotebookIcons.Code, tasks: createAnimateIconsIcon(ListChecksIcon), artifacts: NotebookIcons.Layers, study: NotebookIcons.BookOpen };

const itemIcons = { page: Lucide.FileCode, drawing: Lucide.FileImage, document: Lucide.FileText, picture: Lucide.Image, table: Lucide.Table, slides: Lucide.FileText, file: Lucide.FileBox };

const navClass = (active: boolean) => `flex h-9 w-full items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${active
    ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]/60 hover:text-[var(--text-primary)]'}`;

const sectionClass = 'px-2.5 pb-1.5 pt-lg text-2xs font-semibold uppercase tracking-wider text-[var(--text-muted)]';

/**
 * The Work page's side panel, in the App sidebar where Chats normally is. Views on top (all projects, recently
 * opened, favorites, and the fixed Personal), then the person's workspaces: click one to see its projects, "⋯" edits or deletes it, "+" makes one.
 * It reads and writes the same store as the page, so the cards follow whatever is picked here.
 */
export function WorkSidebar() {
    const workspaces = useWorkspaceStore((store) => store.workspaces);
    const { viewId: activeId } = useWorkRoute();
    const { edit } = useWorkspaceUi();
    const notebooks = useNotebookStore((s) => s.notebooks);
    const { setCurrentFolderId, setActivePageId } = useNotebookStore();
    const roots = useMemo(() => Object.values(notebooks).filter((n) => n.parentId === null), [notebooks]);
    const ordered = useMemo(() => [...workspaces].sort((a, b) => b.usedAt - a.usedAt), [workspaces]);

    // With an Engine that keeps what the AI makes, Artifacts is a page of its own and no mode of the projects
    const { offered, items, epoch } = useArtifactItems();
    useEffect(() => { void artifactsOffered().then((found) => found ? loadArtifacts() : undefined); }, [epoch]);
    const kept = useMemo(() => Object.values(items).filter((item) => !item.deleted), [items]);
    const pinned = useMemo(() => kept.filter((item) => item.pinned).sort((a, b) => a.title.localeCompare(b.title)), [kept]);
    const openItem = artifactOfView(activeId);

    // Picking anything here returns the page to the project cards (on a phone it also switches to the page)
    const go = (id: string) => { openWorkRoute({ viewId: id }); setCurrentFolderId(null); setActivePageId(null); showPage(); };

    return <nav aria-label="Projects" className="px-sm pb-lg">
        <div className={sectionClass}>Views</div>
        <Button variant="bare" type="button" onClick={() => go('all')} className={navClass(activeId === 'all')}>
            <AllProjectsIcon className="h-4 w-4 shrink-0" /><span className="flex-1">All projects</span>
            <span className="tabular-nums text-[var(--text-muted)]">{roots.length}</span>
        </Button>
        <Button variant="bare" type="button" onClick={() => go('recent')} className={navClass(activeId === 'recent')}>
            <RecentlyOpenedIcon className="h-4 w-4 shrink-0" /><span className="flex-1">Recently opened</span>
        </Button>
        <Button variant="bare" type="button" onClick={() => go('favorites')} className={navClass(activeId === 'favorites')}>
            <NotebookIcons.Star className="h-4 w-4 shrink-0" /><span className="flex-1">Favorites</span>
            <span className="tabular-nums text-[var(--text-muted)]">{roots.filter((n) => n.favorite).length}</span>
        </Button>
        {/* Fixed: Personal's own agent files, used when a chat has no project; it cannot be removed */}
        <Button variant="bare" type="button" onClick={() => go(PERSONAL_VIEW)} className={navClass(activeId === PERSONAL_VIEW)}>
            <User className="h-4 w-4 shrink-0" /><span className="flex-1">Personal</span>
        </Button>

        {offered && <Button variant="bare" type="button" aria-current={openItem === null ? 'page' : undefined} onClick={() => go(ARTIFACTS_VIEW)} className={navClass(openItem === null)}>
            <NotebookIcons.Layers className="h-4 w-4 shrink-0" /><span className="flex-1">Artifacts</span>
            <span className="tabular-nums text-[var(--text-muted)]">{kept.length}</span>
        </Button>}
        {pinned.length > 0 && <div className="mt-sm border-t border-[var(--border-color)]/60">
            <div className={sectionClass}>Pinned</div>
            {pinned.map(({ id, title, type }) => {
                const Icon = itemIcons[type] ?? Lucide.FileBox;
                return <Button variant="bare" key={id} type="button" title={title} aria-current={openItem === id ? 'page' : undefined}
                    onClick={() => go(artifactView(id))} className={navClass(openItem === id)}>
                    <Icon className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1 truncate">{title}</span>
                </Button>;
            })}
        </div>}

        <div className="mt-sm border-t border-[var(--border-color)]/60">
            <div className={sectionClass}>Modes</div>
            {PROJECT_MODES.filter(({ id }) => !offered || id !== 'artifacts').map(({ id, label }) => {
                const view = projectModeView(id);
                const Icon = modeIcons[id];
                const count = roots.filter((project) => project.modes?.includes(id)).length;
                return <Button variant="bare" key={id} type="button" aria-current={activeId === view ? 'page' : undefined}
                    onClick={() => go(view)} className={navClass(activeId === view)}>
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1">{label}</span>
                    <span className="tabular-nums text-[var(--text-muted)]">{count}</span>
                </Button>;
            })}
        </div>
        <div className="mt-sm flex items-center justify-between border-t border-[var(--border-color)]/60 pr-xs">
            <div className={sectionClass}>Collections</div>
            {workspaces.length < MAX_WORKSPACES && <Tooltip title="New collection" position="bottom">
                <Button variant="bare" type="button" aria-label="New collection" onClick={() => edit('new', go)}
                    className="mt-md flex h-6 w-6 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors cursor-pointer hover:bg-[var(--state-hover)] hover:text-[var(--text-primary)]">
                    <NotebookIcons.Plus className="h-3.5 w-3.5" />
                </Button>
            </Tooltip>}
        </div>
        {ordered.length === 0
            ? <Button variant="bare" type="button" onClick={() => edit('new', go)} className={navClass(false)}>
                <NotebookIcons.Plus className="h-4 w-4 shrink-0" /><span>New collection</span>
            </Button>
            : ordered.map((ws) => <WorkspaceRow key={ws.id} ws={ws} chosen={ws.id === activeId} onPick={() => go(ws.id)} onDone={() => undefined} />)}
    </nav>;
}

/** The number of workspaces, small at the bottom right of the sidebar's "Work" title */
export function WorkspaceCount() {
    const count = useWorkspaceStore((s) => s.workspaces.length);
    return <span className="pb-0.5 text-2xs font-medium tabular-nums tracking-normal text-[var(--text-muted)]">{count}</span>;
}
