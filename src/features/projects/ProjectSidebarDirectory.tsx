import React, { useMemo, useState } from 'react';
import { Icons } from '../../components/animate-ui/icons';
import { useChatProjectsStore, type ChatProject } from '../../store/chat/useChatProjectsStore';
import { useChatStore } from '../../store/chat/useChatStore';
import { showPage, useLayoutStore } from '../../store/ui/useLayoutStore';
import { pushViewRoute } from '../../core/router';
import { Tooltip } from '../../components/ui/tooltip';
import { SwipeableChatCard } from '../../components/layout/SwipeableChatCard';
import { ChatContextMenu } from '../../components/ui/context-menu/ChatContextMenu';
import { ProjectIcon, ProjectIconPicker } from './ProjectIcons';
import { DeleteProjectConfirm, deleteProjectKeepChats } from './ProjectParts';

interface ProjectSidebarDirectoryProps {
    searchQuery: string;
    onViewAll?: () => void;
    /** true under the Archive filter: only archived projects; otherwise only non-archived ones */
    showArchived: boolean;
    inFlyout?: boolean;
    onCloseFlyout: () => void;
}

/** Open project materials or a new draft scoped to this project. */
export function openProjectPage(projectId: string, newChat = false) {
    useChatProjectsStore.getState().openProject(projectId, !newChat);
    useLayoutStore.getState().setActiveView('chat');
    pushViewRoute('chat');
    showPage();
    void useChatStore.getState().switchSession(null);

}

/**
 * The sidebar "Projects" section. Each project is the same row as a chat (shared SwipeableChatCard):
 * swipe to pin, archive or hold-delete, right-click for the shared chat context menu, and a "+" on hover
 * that starts a new chat in the project. A project's chats are listed on its page, not here.
 */
export const ProjectSidebarDirectory: React.FC<ProjectSidebarDirectoryProps> = ({ searchQuery, onViewAll, showArchived, inFlyout = false, onCloseFlyout }) => {
    const projectsMap = useChatProjectsStore((s) => s.projects);
    const activeProjectId = useChatProjectsStore((s) => s.activeProjectId);
    const updateProject = useChatProjectsStore((s) => s.updateProject);
    const sessions = useChatStore((s) => s.sessions);
    const activeSessionId = useChatStore((s) => s.activeSessionId);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [menu, setMenu] = useState<{ x: number; y: number; id: string } | null>(null);
    const [iconFor, setIconFor] = useState<{ x: number; y: number; id: string } | null>(null);
    const [toDelete, setToDelete] = useState<ChatProject | null>(null);
    const emptySet = useMemo(() => new Set<string>(), []);

    const q = searchQuery.trim().toLowerCase();
    const projects = Object.values(projectsMap)
        .filter((p) => Boolean(p.archived) === showArchived && (!q || p.name.toLowerCase().includes(q)))
        .sort((a, b) => {
            if (onViewAll) return b.updatedAt - a.updatedAt;
            if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
            if (a.pinned) return (b.pinnedAt ?? 0) - (a.pinnedAt ?? 0);
            return b.updatedAt - a.updatedAt;
        });
    const chatCount = (id: string) => Object.values(sessions).filter((s) => s.projectId === id && !s.isIncognito).length;

    const done = () => { if (inFlyout) onCloseFlyout(); };
    const togglePin = (id: string) => updateProject(id, (p) => ({ ...p, pinned: !p.pinned, pinnedAt: !p.pinned ? Date.now() : undefined }));
    const toggleArchive = (id: string) => updateProject(id, (p) => ({ ...p, archived: !p.archived }));
    const menuProject = menu ? projectsMap[menu.id] : undefined;
    const iconProject = iconFor ? projectsMap[iconFor.id] : undefined;

    if (showArchived && projects.length === 0) return null;

    return (
        <div className="space-y-0.5">
            <div className="flex items-center justify-between px-2.5 pt-2 pb-1">
                <span className="text-px-11 font-semibold text-[var(--text-muted)] tracking-wide select-none">
                    {showArchived ? 'Archived projects' : 'Projects'}
                </span>
                {!showArchived && (
                    <Tooltip title="New project" position="bottom">
                        <button
                            type="button"
                            onClick={() => { useChatProjectsStore.getState().startCreatingProject(); showPage(); done(); }}
                            aria-label="New project"
                            className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] transition-colors cursor-pointer"
                        >
                            <Icons.Plus className="w-3.5 h-3.5" />
                        </button>
                    </Tooltip>
                )}
            </div>

            {(onViewAll ? projects.slice(0, 3) : projects).map((project) => {
                const count = chatCount(project.id);
                return (
                    <SwipeableChatCard
                        key={project.id}
                        chat={{
                            id: project.id,
                            name: project.name,
                            message: project.description?.trim() || `${count} ${count === 1 ? 'chat' : 'chats'}`,
                            pinned: Boolean(project.pinned),
                            archived: Boolean(project.archived),
                        }}
                        leading={<ProjectIcon name={project.iconName} className="w-4 h-4 shrink-0 text-[var(--text-primary)]" />}
                        trailing={
                            <Tooltip title="New chat in project" position="bottom">
                                <button
                                    type="button"
                                    aria-label={`New chat in ${project.name}`}
                                    onClick={() => { openProjectPage(project.id, true); done(); }}
                                    className="w-6 h-6 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                                >
                                    <Icons.Plus className="w-3.5 h-3.5" />
                                </button>
                            </Tooltip>
                        }
                        isSelected={activeProjectId === project.id && !activeSessionId}
                        selectMode={false}
                        isStreaming={false}
                        selectedIds={emptySet}
                        isEditing={editingId === project.id}
                        onSaveTitle={(name) => { updateProject(project.id, (p) => ({ ...p, name })); setEditingId(null); }}
                        onCancelEdit={() => setEditingId(null)}
                        onSelectChat={() => { openProjectPage(project.id); done(); }}
                        onToggleSelect={() => {}}
                        onContextMenu={(e) => setMenu({ x: e.clientX, y: e.clientY, id: project.id })}
                        onDeleteChat={deleteProjectKeepChats}
                        onToggleArchive={toggleArchive}
                        onTogglePin={togglePin}
                    />
                );
            })}

            {onViewAll && projects.length > 3 && (
                <button type="button" className="w-full cursor-pointer px-3 py-2 text-left text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]" onClick={onViewAll}>View all</button>
            )}
            {projects.length === 0 && (
                <button
                    type="button"
                    onClick={() => { useChatProjectsStore.getState().startCreatingProject(); showPage(); done(); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] transition-colors cursor-pointer"
                >
                    <Icons.FolderPlus className="w-4 h-4 shrink-0" />
                    <span>{q ? 'No project matches. Create one' : 'New project'}</span>
                </button>
            )}

            <ChatContextMenu
                isOpen={Boolean(menuProject)}
                x={menu?.x ?? 0}
                y={menu?.y ?? 0}
                chatId={menu?.id ?? ''}
                noun="Project"
                isPinned={Boolean(menuProject?.pinned)}
                status={menuProject?.archived ? 'archived' : 'active'}
                onClose={() => setMenu(null)}
                onPin={() => menuProject && togglePin(menuProject.id)}
                onEdit={() => menuProject && setEditingId(menuProject.id)}
                onChangeIcon={() => menu && setIconFor(menu)}
                onArchive={() => menuProject && toggleArchive(menuProject.id)}
                onDelete={() => menuProject && setToDelete(menuProject)}
            />
            {iconProject && iconFor && (
                <ProjectIconPicker
                    value={iconProject.iconName}
                    anchor={iconFor}
                    open
                    onOpenChange={(open) => { if (!open) setIconFor(null); }}
                    onChange={(iconName) => updateProject(iconProject.id, (p) => ({ ...p, iconName }))}
                />
            )}
            <DeleteProjectConfirm project={toDelete} onDone={() => setToDelete(null)} />
        </div>
    );
};
