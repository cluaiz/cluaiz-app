import React, { useState, useRef, useMemo, useEffect } from 'react';
import * as NotebookIcons from './icons';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ActionDropdown } from '../../components/ui/dropdown/ActionDropdown';
import { Tooltip } from '../../components/ui/tooltip';
import {
    useNotebookStore,
    Notebook,
    NotebookSortOption,
    COVER_THEMES
} from '../../store/notebook/useNotebookStore';
import { showPage, useLayoutStore } from '../../store/ui/useLayoutStore';
import { pushViewRoute } from '../../core/router';
import { NotebookCard } from './components/NotebookCard';
import { BookWorkspace } from './components/BookWorkspace';
import { PageEditorWorkspace } from './components/PageEditorWorkspace';
import { FilePreview } from './components/FilePreview';
import { NotebookIcon } from './components/NotebookIcon';
import { WorkspaceDialogs } from './components/WorkspaceParts';
import { AddProjectMenu } from './disk/AddProjectMenu';
import { errorText } from './disk/diskApi';
import { toast } from '../../components/ui/toast';
import { projectsApi } from '../../api/engine/projects/projects.api';
import { loadWorkProjects, rememberWorkProject, updateWorkProject } from '../../store/notebook/workProjects';
import { useWorkspaceStore } from '../../store/notebook/useWorkspaceStore';
import { openWorkRoute, useWorkRoute } from './workNavigation';
import { modeForWorkView, PROJECT_MODES } from './projectModes';

const cn = (...classes: (string | undefined | null | false)[]) => classes.filter(Boolean).join(' ');

export const NotebookHub: React.FC = () => {
    const {
        notebooks,
        currentFolderId: localFolderId,
        activePageId,
        setCurrentFolderId,
        setActivePageId,
        sortOption,
        setSortOption,
        searchQuery,
        setSearchQuery,
        getBreadcrumbs,
        getItem,
    } = useNotebookStore();

    const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
    const [isCreatingInline, setIsCreatingInline] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const reload = React.useCallback(async () => {
        setLoading(true);
        setLoadError(null);
        try { await Promise.all([loadWorkProjects(), useWorkspaceStore.getState().loadWorkspaces()]); }
        catch (error) { setLoadError(errorText(error)); }
        finally { setLoading(false); }
    }, []);
    useEffect(() => { void reload(); }, [reload]);
    const route = useWorkRoute();
    const workspaceId = route.viewId;
    const mode = modeForWorkView(workspaceId);
    const workspace = useWorkspaceStore((store) => store.workspaces.find((item) => item.id === workspaceId));
    const modeLabel = PROJECT_MODES.find(({ id }) => id === mode)?.label;
    const sortTriggerRef = useRef<HTMLButtonElement>(null);

    // Active item pointers
    const activePage = route.area === 'chats' ? undefined : getItem(activePageId);
    const localFolder = getItem(localFolderId);
    const currentFolderId = route.projectId ?? null;
    const project = getItem(currentFolderId);
    const currentBook = route.area !== 'chats' && project && !project.path && localFolder?.parentId ? localFolder : project;

    useEffect(() => {
        if (currentFolderId && (route.area !== 'chats' || route.chatId !== undefined)) showPage();
    }, [currentFolderId]); // The project sidebar owns pane changes between chat rows.

    useEffect(() => {
        if (loading || loadError || !currentFolderId || !useNotebookStore.getState().getItem(currentFolderId)) return;
        void projectsApi.open(currentFolderId).then((project) => {
            if (useNotebookStore.getState().getItem(project.id)) rememberWorkProject(project);
        }).catch((error) => toast.error(errorText(error)));
    }, [currentFolderId, loading, loadError]);

    // Breadcrumbs list
    const breadcrumbTargetId = activePageId || currentFolderId;
    const breadcrumbs = useMemo(() => {
        return getBreadcrumbs(breadcrumbTargetId);
    }, [breadcrumbTargetId, getBreadcrumbs]);

    // Root items on Shelf (parentId === null)
    const rootItems = useMemo(() => {
        let items = Object.values(notebooks).filter((n) => n.parentId === null);

        // Workspace: "all" shows every project, a workspace shows only its own
        if (workspaceId === 'favorites') items = items.filter((n) => n.favorite);
        if (mode) items = items.filter((n) => n.modes?.includes(mode));
        else if (workspace) items = items.filter((n) => n.workspaceId === workspace.id);
        // Recently opened: the last 12 touched, newest first, whatever sort is picked
        if (workspaceId === 'recent') items = items.filter((item) => item.openedAt).sort((a, b) => (b.openedAt ?? 0) - (a.openedAt ?? 0)).slice(0, 12);

        // Search query
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            // In search mode, search across all items or root
            items = items.filter((item) => item.title.toLowerCase().includes(q) || item.description.toLowerCase().includes(q));
        }

        if (workspaceId === 'recent') return items;

        // Sorting
        return items.sort((a, b) => {
            if (sortOption === 'updated') return b.updatedAt - a.updatedAt;
            if (sortOption === 'created') return b.createdAt - a.createdAt;
            if (sortOption === 'oldest') return a.createdAt - b.createdAt;
            if (sortOption === 'name') return a.title.localeCompare(b.title);
            if (sortOption === 'items') {
                const countA = (a.sources?.length || 0) + (a.chatSessionIds?.length || 0);
                const countB = (b.sources?.length || 0) + (b.chatSessionIds?.length || 0);
                return countB - countA;
            }
            return 0;
        });
    }, [notebooks, workspaceId, workspace, mode, searchQuery, sortOption]);

    // Navigation back handler
    const handleBack = () => {
        if (activePageId) {
            // If inside a page, return to its parent folder or shelf
            if (activePage?.parentId) {
                setCurrentFolderId(activePage.parentId);
            } else {
                setCurrentFolderId(null);
            }
            setActivePageId(null);
        } else if (currentFolderId) {
            // If inside a book, return to its parent book or root shelf
            if (currentBook?.parentId) {
                setCurrentFolderId(currentBook.parentId);
            } else {
                setCurrentFolderId(null);
                openWorkRoute({ viewId: workspaceId });
            }
        } else {
            // On root shelf, return to chat
            useLayoutStore.getState().setActiveView('chat');
            pushViewRoute('chat');
        }
    };

    const handleOpenItem = (item: Notebook) => {
        if (item.itemType === 'book') {
            setCurrentFolderId(null);
            setActivePageId(null);
            openWorkRoute({ viewId: workspaceId, projectId: item.id, area: mode === 'study' ? 'study' : undefined });
        } else {
            setActivePageId(item.id);
        }
    };

    const sortIcons: Record<NotebookSortOption, React.ComponentType<{ className?: string; size?: string }>> = {
        updated: NotebookIcons.Clock,
        created: NotebookIcons.Sparkles,
        oldest: NotebookIcons.History,
        name: NotebookIcons.ArrowDownAZ,
        items: NotebookIcons.Layers,
    };

    const sortLabels: Record<NotebookSortOption, string> = {
        updated: 'Recently used',
        created: 'Newly created',
        oldest: 'Oldest',
        name: 'Name (A-Z)',
        items: 'Most Content',
    };

    return (
        <div className="flex flex-col h-full w-full bg-[var(--bg-primary)] overflow-hidden font-sans text-[var(--text-primary)] selection:bg-[var(--accent-color)]/30">
            {/* 💎 Reusable Header (Identical structure to LibraryHub) */}
            {/* Only the project list has this bar; inside a project its own page header is enough */}
            {!currentFolderId && !activePageId && (
            <header className="flex-none h-14 bg-[var(--bg-primary)]/85 backdrop-blur-xl border-b border-[var(--border-color)] px-4 sm:px-6 flex items-center justify-between gap-4 z-40 sticky top-0">
                {/* Left: Back button + Title / Breadcrumbs */}
                <div className="flex items-center gap-3 min-w-0 shrink-0">
                    <span className={currentFolderId || activePageId ? "md:hidden" : "hidden"}><Tooltip title="Go Back" position="bottom">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={handleBack}
                            className="h-8 w-8 rounded-lg transition-all active:scale-95 text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0"
                        >
                            <NotebookIcons.ArrowLeft />
                        </Button>
                    </Tooltip></span>

                    <div className={`h-4 w-[1px] bg-[var(--border-color)] shrink-0 hidden ${currentFolderId || activePageId ? "sm:block md:hidden" : ""}`} />

                    {/* Breadcrumbs Navigation */}
                    <nav className="flex items-center gap-1.5 min-w-0 text-sm font-semibold overflow-hidden">
                        <Button variant="bare"
                            onClick={() => {
                                setCurrentFolderId(null);
                                setActivePageId(null);
                            }}
                            className={cn(
                                // On a phone the page bar above already names Work, so the root shows no icon there
                                'items-center gap-1.5 transition-colors cursor-pointer shrink-0',
                                !currentFolderId && !activePageId ? 'hidden sm:flex' : 'flex',
                                !currentFolderId && !activePageId
                                    ? 'text-[var(--text-primary)] font-bold'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                            )}
                        >
                            <NotebookIcons.FolderOpen className="text-[var(--accent-color)]" />
                            <span className="hidden sm:inline">{modeLabel ?? workspace?.name ?? 'Projects'}</span>
                        </Button>

                        {/* How many projects the cards show right now, small at the bottom right of the title */}
                        {!currentFolderId && !activePageId && (
                            <span className="-ml-0.5 hidden sm:inline self-end text-px-10 font-medium tabular-nums text-[var(--text-muted)]">
                                {rootItems.length}
                            </span>
                        )}

                        {/* Breadcrumbs trail */}
                        {breadcrumbs.map((crumb, idx) => {
                            const isLast = idx === breadcrumbs.length - 1;
                            return (
                                <React.Fragment key={crumb.id}>
                                    <NotebookIcons.ChevronRight size="sm" className="text-[var(--text-muted)]/60 shrink-0" />
                                    <Button variant="bare"
                                        onClick={() => {
                                            if (crumb.itemType === 'book') {
                                                setCurrentFolderId(crumb.id);
                                                setActivePageId(null);
                                            } else {
                                                setActivePageId(crumb.id);
                                            }
                                        }}
                                        className={cn(
                                            'truncate max-w-[120px] sm:max-w-[180px] transition-colors cursor-pointer flex items-center gap-1',
                                            isLast
                                                ? 'text-[var(--text-primary)] font-bold'
                                                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                        )}
                                    >
                                        <span className="text-xs"><NotebookIcon icon={crumb.icon} /></span>
                                        <span className="truncate">{crumb.title}</span>
                                    </Button>
                                </React.Fragment>
                            );
                        })}
                    </nav>
                </div>

                {/* Center / Right: Search Bar + Controls */}
                <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
                    {/* Search Bar (Only shown on Shelf or Book Contents) */}
                    {!activePageId && (
                        <div className="min-w-0 flex-1 max-w-[18rem]">
                            <Input
                                placeholder="Search projects..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                leftIcon={<NotebookIcons.Search size="sm" />}
                                rightElement={searchQuery ? (
                                    <Button variant="bare"
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                                        title="Clear search"
                                    >
                                        <NotebookIcons.X size="xs" />
                                    </Button>
                                ) : undefined}
                            />
                        </div>
                    )}

                    {/* Sort Dropdown (Only shown when not editing a page) */}
                    {!activePageId && (
                        <div className="relative">
                            <Button
                                ref={sortTriggerRef}
                                variant="secondary"
                                size="default"
                                onClick={() => setIsSortDropdownOpen(!isSortDropdownOpen)}
                                className="flex items-center gap-1.5 shrink-0" aria-label="Sort"
                            >
                                {React.createElement(sortIcons[sortOption], { size: "sm" })}
                                <span className="hidden lg:inline">{sortLabels[sortOption]}</span>
                            </Button>

                            <ActionDropdown
                                isOpen={isSortDropdownOpen}
                                onClose={() => setIsSortDropdownOpen(false)}
                                triggerRef={sortTriggerRef}
                                align="right"
                                floating={true}
                                className="w-52 p-1.5"
                            >
                                {(Object.keys(sortLabels) as NotebookSortOption[]).map((opt) => (
                                    <Button variant="bare"
                                        key={opt}
                                        onClick={() => {
                                            setSortOption(opt);
                                            setIsSortDropdownOpen(false);
                                        }}
                                        className={cn(
                                            'w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between transition-colors cursor-pointer',
                                            sortOption === opt
                                                ? 'bg-[var(--accent-color)]/10 text-[var(--accent-color)] font-semibold'
                                                : 'text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
                                        )}
                                    >
                                        <span className="flex items-center gap-2 whitespace-nowrap">{React.createElement(sortIcons[opt], { className: 'h-3.5 w-3.5' })}{sortLabels[opt]}</span>
                                        {sortOption === opt && <NotebookIcons.Check size="sm" />}
                                    </Button>
                                ))}
                            </ActionDropdown>
                        </div>
                    )}

                    {/* New project: from the workspace, from any folder, or a new folder in the workspace */}
                    {!activePageId && (
                        <AddProjectMenu onNew={() => setIsCreatingInline(true)} onAdd={async (path) => {
                            const app = mode ? { modes: [mode] } : workspace ? { workspaceId: workspace.id } : undefined;
                            const { project } = await projectsApi.link(path, app);
                            const item = rememberWorkProject(project);
                            const modes = item.modes ?? [];
                            const opened = mode && !modes.includes(mode)
                                ? await updateWorkProject(item.id, { modes: [...modes, mode] }) : item;
                            handleOpenItem(opened);
                        }} />
                    )}
                </div>
            </header>
            )}
            <WorkspaceDialogs />

            {/* Main Body Switcher */}
            <div className="flex-1 overflow-hidden relative flex flex-col">
                {activePage ? (
                    // 1. PAGE EDITOR VIEW
                    activePage.file ? <FilePreview page={activePage} onBack={handleBack} /> : <PageEditorWorkspace page={activePage} onBack={handleBack} />
                ) : currentBook ? (
                    // 2. INSIDE BOOK WORKSPACE VIEW
                    <BookWorkspace key={currentBook.id} book={currentBook} route={route} />
                ) : currentFolderId && !loading && !loadError ? (
                    <div role="status" className="space-y-3 p-4 text-sm">
                        <p>This project is no longer in Work.</p>
                        <Button size="sm" onClick={() => openWorkRoute({ viewId: workspaceId })}>Back to projects</Button>
                    </div>
                ) : (
                    // 3. ROOT SHELF VIEW (Notion-Style Shelf Hub)
                    <div className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-7xl mx-auto w-full pb-28">

                        {/* Items Presentation (Grid vs List) */}
                        {loading ? <p role="status">Loading projects…</p> : loadError ? (
                            <div role="alert" className="space-y-3 text-sm">
                                <p>{loadError}</p>
                                <Button size="sm" onClick={() => void reload()}>Try again</Button>
                            </div>
                        ) : rootItems.length === 0 && !isCreatingInline ? (
                            <div className="text-center py-20 px-4 rounded-3xl border border-dashed border-[var(--border-color)] bg-[var(--bg-secondary)]/30">
                                <div className="w-14 h-14 rounded-2xl bg-[var(--bg-tertiary)] flex items-center justify-center mx-auto mb-4 text-[var(--text-muted)]">
                                    <NotebookIcons.BookOpen size={28} className="text-[var(--accent-color)]" />
                                </div>
                                <h3 className="text-base font-bold text-[var(--text-primary)] mb-1">
                                    {searchQuery ? 'No matching projects' : modeLabel ? `No ${modeLabel} projects yet` : 'No projects here yet'}
                                </h3>
                                <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto mb-5 leading-relaxed">
                                    {searchQuery
                                        ? `No projects match "${searchQuery}". Try a different keyword.`
                                        : modeLabel ? 'Create a project here, or add this mode to an existing project.' : 'Create a project or link an existing folder.'}
                                </p>
                                <Button
                                    onClick={() => setIsCreatingInline(true)}
                                    variant="default"
                                    size="sm"
                                >
                                    <NotebookIcons.Plus size="sm" className="mr-1.5" />
                                    New project
                                </Button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-4">
                                {isCreatingInline && (
                                    <NotebookCard
                                        initialEditing={true}
                                        defaultItemType="book"
                                        defaultWorkspaceId={workspace?.id}
                                        defaultMode={mode}
                                        parentId={null}
                                        onSaveNew={async ({ title, itemType, ...app }) => {
                                            rememberWorkProject(await projectsApi.create(title, app));
                                            setIsCreatingInline(false);
                                        }}
                                        onCancelNew={() => setIsCreatingInline(false)}
                                    />
                                )}
                                {rootItems.map((item) => (
                                    <NotebookCard key={item.id} item={item} onOpen={handleOpenItem}
                                        onOpenChats={(project) => openWorkRoute({ viewId: workspaceId, projectId: project.id, area: 'chats' })} />
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
