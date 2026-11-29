import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icons } from '../../components/animate-ui/icons';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Card } from '../../components/ui/Card';
import { ActionDropdown, ActionDropdownItem } from '../../components/ui/dropdown/ActionDropdown';
import { ConfirmationModal } from '../../components/ui/modal/ConfirmationModal';
import { Tooltip } from '../../components/ui/tooltip';
import { useChatProjectsStore, type ChatProject } from '../../store/chat/useChatProjectsStore';
import { useChatStore } from '../../store/chat/useChatStore';
import type { ChatSession } from '../../store/chat/types';
import { ProjectIconPicker } from './ProjectIcons';

/** Non-archived, non-private chats of one project, pinned first, then newest. */
export function useProjectChats(projectId: string | undefined): ChatSession[] {
    const sessions = useChatStore((s) => s.sessions);
    return useMemo(() => {
        if (!projectId) return [];
        return Object.values(sessions)
            .filter((s) => !s.isIncognito && !s.archived && s.projectId === projectId)
            .sort((a, b) => {
                if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
                if (a.pinned) return (b.pinnedAt ?? 0) - (a.pinnedAt ?? 0);
                return (b.updatedAt || 0) - (a.updatedAt || 0);
            });
    }, [sessions, projectId]);
}

/** Deletes a project; its chats stay and go back to the plain chat list. */
export function deleteProjectKeepChats(projectId: string) {
    const { sessions, updateSession } = useChatStore.getState();
    Object.values(sessions).forEach((s) => {
        if (s.projectId === projectId) updateSession(s.id, (curr) => ({ ...curr, projectId: undefined }));
    });
    useChatProjectsStore.getState().deleteProject(projectId);
}

/** Confirm dialog for deleting a project (used by the header menu and the sidebar context menu). */
export const DeleteProjectConfirm: React.FC<{ project: ChatProject | null; onDone: () => void }> = ({ project, onDone }) => (
    <ConfirmationModal
        open={Boolean(project)}
        isDestructive
        title={`Delete "${project?.name ?? ''}"?`}
        message="The project's instructions and files are removed. Its chats stay in your chat list."
        confirmText="Delete project"
        onConfirm={() => { if (project) deleteProjectKeepChats(project.id); onDone(); }}
        onCancel={onDone}
    />
);

/** One-line inline editor: Enter or blur saves, Escape cancels. */
function InlineTextEdit({ initial, placeholder, onDone }: { initial: string; placeholder: string; onDone: (value: string | null) => void }) {
    const [value, setValue] = useState(initial);
    const done = useRef(false);
    const finish = (save: boolean) => {
        if (done.current) return;
        done.current = true;
        onDone(save ? value.trim() : null);
    };
    return (
        <Input
            autoFocus
            sizeVariant="sm"
            value={value}
            placeholder={placeholder}
            onChange={(e) => setValue(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onBlur={() => finish(true)}
            onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); finish(true); }
                if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
            }}
        />
    );
}

/** Small ghost icon button for project headers. */
export const ProjectHeaderIconButton: React.FC<{ title: string; onClick: () => void; children: React.ReactNode }> = ({ title, onClick, children }) => (
    <Tooltip title={title} position="bottom">
        <Button variant="ghost" size="icon" aria-label={title} onClick={onClick} className="!w-8 !h-8">
            {children}
        </Button>
    </Tooltip>
);

/**
 * Project header: icon (click to change), name and description (click to edit), a "..." menu with
 * rename, change icon, edit description and delete, then `actions` (close buttons) at the far right.
 */
export const ProjectHeader: React.FC<{ project: ChatProject; compact?: boolean; actions?: React.ReactNode }> = ({ project, compact = false, actions }) => {
    const updateProject = useChatProjectsStore((s) => s.updateProject);
    const chatCount = useProjectChats(project.id).length;
    const [editing, setEditing] = useState<'name' | 'description' | null>(null);
    const [iconOpen, setIconOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const menuBtnRef = useRef<HTMLButtonElement>(null);

    useEffect(() => { setEditing(null); setIconOpen(false); }, [project.id]);

    const save = (field: 'name' | 'description') => (value: string | null) => {
        if (value !== null && (field === 'description' || value)) updateProject(project.id, (prev) => ({ ...prev, [field]: value }));
        setEditing(null);
    };
    const stats = `${chatCount} ${chatCount === 1 ? 'chat' : 'chats'} · ${project.attachments.length} ${project.attachments.length === 1 ? 'file' : 'files'}`;
    const menuItem = (label: string, icon: React.ReactNode, onClick: () => void, danger = false) => (
        <ActionDropdownItem danger={danger} icon={icon} onClick={() => { setMenuOpen(false); onClick(); }}>{label}</ActionDropdownItem>
    );

    return (
        <div className={`flex items-center gap-3 shrink-0 border-b border-[var(--border-color)] ${compact ? 'px-4 py-3' : 'px-6 py-4'}`}>
            <ProjectIconPicker
                value={project.iconName}
                size={compact ? 'sm' : 'md'}
                open={iconOpen}
                onOpenChange={setIconOpen}
                onChange={(iconName) => updateProject(project.id, (prev) => ({ ...prev, iconName }))}
            />
            <div className="min-w-0 flex-1">
                {editing === 'name' ? (
                    <InlineTextEdit initial={project.name} placeholder="Project name" onDone={save('name')} />
                ) : (
                    <button
                        type="button"
                        onClick={() => setEditing('name')}
                        title="Rename"
                        className={`block max-w-full truncate text-left font-bold text-[var(--text-primary)] cursor-text hover:text-[var(--accent-color)] transition-colors ${compact ? 'text-sm' : 'text-base'}`}
                    >
                        {project.name}
                    </button>
                )}
                {editing === 'description' ? (
                    <div className="mt-1">
                        <InlineTextEdit initial={project.description || ''} placeholder="What are you working on?" onDone={save('description')} />
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => setEditing('description')}
                        className="block max-w-full truncate text-left text-xs mt-0.5 cursor-text text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    >
                        {!compact && (project.description?.trim() || <span className="text-[var(--text-muted)]">Add what you are working on</span>)}
                        <span className="text-[var(--text-muted)]">{compact ? stats : ` · ${stats}`}</span>
                    </button>
                )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
                <Tooltip title="Project options" position="bottom">
                    <Button
                        ref={menuBtnRef}
                        variant="ghost"
                        size="icon"
                        aria-label="Project options"
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        onClick={() => setMenuOpen((o) => !o)}
                        className="!w-8 !h-8"
                    >
                        <Icons.MoreHorizontal className="w-4 h-4" />
                    </Button>
                </Tooltip>
                <ActionDropdown isOpen={menuOpen} onClose={() => setMenuOpen(false)} floating triggerRef={menuBtnRef} className="w-48">
                    {menuItem('Rename', <Icons.Pencil className="w-3.5 h-3.5" />, () => setEditing('name'))}
                    {menuItem('Change icon', <Icons.Smile className="w-3.5 h-3.5" />, () => setIconOpen(true))}
                    {menuItem('Edit description', <Icons.FileText className="w-3.5 h-3.5" />, () => setEditing('description'))}
                    {menuItem('Delete project', <Icons.Trash2 className="w-3.5 h-3.5" />, () => setConfirmDelete(true), true)}
                </ActionDropdown>
                {actions}
            </div>
            <DeleteProjectConfirm project={confirmDelete ? project : null} onDone={() => setConfirmDelete(false)} />
        </div>
    );
};

/** Compact instructions card: one-line preview with Edit; editing opens a textarea with Save / Cancel. */
export const ProjectInstructionsCard: React.FC<{ project: ChatProject }> = ({ project }) => {
    const updateProject = useChatProjectsStore((s) => s.updateProject);
    const [draft, setDraft] = useState<string | null>(null);

    useEffect(() => { setDraft(null); }, [project.id]);

    const text = project.instructions?.trim();
    const save = () => {
        updateProject(project.id, (prev) => ({ ...prev, instructions: (draft ?? '').trim() }));
        setDraft(null);
    };

    return (
        <Card className="!p-3 gap-2">
            <div className="flex items-center gap-2.5">
                <Icons.ScrollText className="w-4 h-4 text-[var(--accent-color)] shrink-0" />
                <span className="text-xs font-bold text-[var(--text-primary)] shrink-0">Instructions</span>
                {draft === null && (
                    <span className={`flex-1 min-w-0 truncate text-xs ${text ? 'text-[var(--text-secondary)]' : 'text-[var(--text-muted)]'}`}>
                        {text || 'None yet. Add rules every chat in this project should follow.'}
                    </span>
                )}
                {draft === null && (
                    <Button variant="ghost" size="sm" onClick={() => setDraft(project.instructions || '')} className="shrink-0 gap-1.5 ml-auto">
                        <Icons.Pencil className="w-3 h-3" />
                        {text ? 'Edit' : 'Add'}
                    </Button>
                )}
            </div>
            {draft !== null && (
                <>
                    <textarea
                        autoFocus
                        rows={5}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Escape') { e.preventDefault(); setDraft(null); }
                            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
                        }}
                        placeholder="How should the assistant work in this project? e.g. answer in short points"
                        className="ui-input !h-auto !py-2 text-xs leading-relaxed resize-y min-h-[100px] custom-scrollbar"
                    />
                    <div className="flex items-center justify-end gap-2">
                        <span className="mr-auto text-px-10 text-[var(--text-muted)]">Ctrl+Enter to save</span>
                        <Button variant="ghost" size="sm" onClick={() => setDraft(null)}>Cancel</Button>
                        <Button size="sm" onClick={save}>Save</Button>
                    </div>
                </>
            )}
        </Card>
    );
};
