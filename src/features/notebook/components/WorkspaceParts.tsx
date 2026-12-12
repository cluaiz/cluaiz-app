import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import * as NotebookIcons from '../icons';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/Dialog';
import { ActionDropdown } from '../../../components/ui/dropdown/ActionDropdown';
import { CustomDropdown } from '../../../components/ui/dropdown/CustomDropdown';
import { ProjectIcon, ProjectIconPicker } from '../../projects/ProjectIcons';
import { MAX_WORKSPACES, WORKSPACE_NAME_MAX, useWorkspaceStore, type Workspace } from '../../../store/notebook/useWorkspaceStore';
import { updateWorkProject, removeWorkProject } from '../../../store/notebook/workProjects';
import { toast } from '../../../components/ui/toast';
import { errorText } from '../disk/diskApi';
import { useNotebookStore } from '../../../store/notebook/useNotebookStore';
import { openWorkRoute, readWorkRoute } from '../workNavigation';
import { ProjectModeBadges, ProjectModeChoices } from './ProjectModes';
import type { ProjectMode } from '../projectModes';

/**
 * Which workspace dialog is open. It lives here, not in the card or menu that asked for it, so the dialog is drawn
 * once by <WorkspaceDialogs /> and closing it can never re-trigger the button that opened it.
 */
export const useWorkspaceUi = create<{
    editing: Workspace | 'new' | null;
    onCreated?: (id: string) => void;
    deleting: Workspace | null;
    edit: (value: Workspace | 'new', onCreated?: (id: string) => void) => void;
    remove: (ws: Workspace) => void;
    close: () => void;
}>((set) => ({
    editing: null,
    deleting: null,
    edit: (value, onCreated) => set({ editing: value, onCreated, deleting: null }),
    remove: (ws) => set({ deleting: ws, editing: null }),
    close: () => set({ editing: null, deleting: null, onCreated: undefined }),
}));

/** Root projects filed in a workspace */
function useProjectsIn(id: string | undefined) {
    const notebooks = useNotebookStore((s) => s.notebooks);
    return useMemo(() => id ? Object.values(notebooks).filter((n) => n.parentId === null && n.workspaceId === id) : [], [notebooks, id]);
}

/**
 * One workspace in a menu: pick it by clicking the row; the "⋯" on the right (shown on hover) turns the row into
 * Edit and Delete.
 */
export function WorkspaceRow({ ws, chosen, onPick, onDone }: { ws: Workspace; chosen: boolean; onPick: () => void; onDone: () => void }) {
    const [actions, setActions] = useState(false);
    const { edit, remove } = useWorkspaceUi();
    const row = 'flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-xs font-medium transition-colors';
    if (actions) {
        return <div className={`${row} bg-[var(--bg-tertiary)]`}>
            <ProjectIcon name={ws.icon} className="h-3.5 w-3.5 shrink-0" size={14} />
            <span className="min-w-0 flex-1 truncate text-[var(--text-primary)]">{ws.name}</span>
            <Button variant="bare" type="button" onClick={() => { onDone(); edit(ws); }} className="rounded-md px-2 py-1 text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] cursor-pointer">Edit</Button>
            <Button variant="bare" type="button" onClick={() => { onDone(); remove(ws); }} className="rounded-md px-2 py-1 text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)] cursor-pointer">Delete</Button>
            <Button variant="bare" type="button" aria-label="Back" onClick={() => setActions(false)} className="rounded-md p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"><NotebookIcons.X className="h-3.5 w-3.5" /></Button>
        </div>;
    }
    return <div className={`group/ws ${row} ${chosen ? 'bg-[var(--accent-color)]/10 text-[var(--accent-color)]' : 'text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'}`}>
        <Button variant="bare" type="button" onClick={onPick} className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer">
            <ProjectIcon name={ws.icon} className="h-3.5 w-3.5 shrink-0" size={14} />
            <span className="min-w-0 flex-1 truncate">{ws.name}</span>
            {chosen && <NotebookIcons.Check className="h-3.5 w-3.5 shrink-0" />}
        </Button>
        <Button variant="bare" type="button" aria-label={`More for ${ws.name}`} onClick={() => setActions(true)}
            className="rounded-md p-1 text-[var(--text-muted)] opacity-0 transition-opacity hover:text-[var(--text-primary)] group-hover/ws:opacity-100 focus:opacity-100 cursor-pointer">
            <NotebookIcons.MoreHorizontal className="h-3.5 w-3.5" />
        </Button>
    </div>;
}

/** A menu of every workspace, with an optional "No collection" row on top and "New collection" at the bottom */
function WorkspaceMenu({ open, onClose, triggerRef, list, value, onPick, withNone, onCreated, children }: {
    open: boolean; onClose: () => void; triggerRef: React.RefObject<HTMLButtonElement | null>; list: Workspace[];
    value?: string; onPick: (id: string | undefined) => void; withNone?: boolean; onCreated?: (id: string) => void; children?: React.ReactNode;
}) {
    const { edit } = useWorkspaceUi();
    const total = useWorkspaceStore((s) => s.workspaces.length);
    const plain = 'flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-xs font-medium transition-colors cursor-pointer';
    return <ActionDropdown isOpen={open} onClose={onClose} triggerRef={triggerRef as React.RefObject<HTMLButtonElement>} floating align="left" className="w-60 max-h-80 overflow-y-auto p-1.5">
        {withNone && <Button variant="bare" type="button" onClick={() => { onClose(); onPick(undefined); }}
            className={`${plain} ${value ? 'text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]' : 'bg-[var(--accent-color)]/10 text-[var(--accent-color)]'}`}>
            <NotebookIcons.LayoutGrid className="h-3.5 w-3.5" /><span className="flex-1">No collection</span>{!value && <NotebookIcons.Check className="h-3.5 w-3.5" />}
        </Button>}
        {list.map((ws) => <WorkspaceRow key={ws.id} ws={ws} chosen={ws.id === value} onPick={() => { onClose(); onPick(ws.id); }} onDone={onClose} />)}
        {onCreated && total < MAX_WORKSPACES && <>
            <div className="my-1 h-px bg-[var(--border-color)]/60" />
            <Button variant="bare" type="button" onClick={() => { onClose(); edit('new', onCreated); }} className={`${plain} text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]`}>
                <NotebookIcons.Plus className="h-3.5 w-3.5" />New collection
            </Button>
        </>}
        {children}
    </ActionDropdown>;
}

/** The workspace dialogs (make, edit, delete), drawn once by the Work page */
export function WorkspaceDialogs() {
    const { editing, deleting, onCreated, close, remove } = useWorkspaceUi();
    return <>
        <EditDialog value={editing} onCreated={onCreated} onClose={close} onDelete={remove} />
        <DeleteDialog ws={deleting} onClose={close} />
    </>;
}

function EditDialog({ value, onClose, onCreated, onDelete }: {
    value: Workspace | 'new' | null; onClose: () => void; onCreated?: (id: string) => void; onDelete: (ws: Workspace) => void;
}) {
    const { addWorkspace, updateWorkspace } = useWorkspaceStore();
    const [name, setName] = useState('');
    const [icon, setIcon] = useState('Briefcase');
    const existing = value && value !== 'new' ? value : null;

    useLayoutEffect(() => {
        if (!value) return;
        setName(existing?.name ?? '');
        setIcon(existing?.icon ?? 'Briefcase');
    }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return;
        try {
            if (existing) await updateWorkspace(existing.id, { name, icon });
            else { const id = await addWorkspace(name, icon); if (id) onCreated?.(id); }
            onClose();
        } catch (error) { toast.error(errorText(error)); }
    };

    return <Dialog open={value !== null} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="p-6 max-w-sm bg-[var(--bg-secondary)]">
            <form onSubmit={submit} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } }}>
                <DialogHeader>
                    <DialogTitle className="text-sm font-bold">{existing ? 'Edit collection' : 'New collection'}</DialogTitle>
                    <p className="text-xs text-[var(--text-muted)]">A short name such as Office or Research. Collections organize related projects.</p>
                </DialogHeader>
                <div className="flex items-center gap-3">
                    <ProjectIconPicker value={icon} onChange={setIcon} size="md" />
                    <Input autoFocus required aria-label="Collection name" value={name} maxLength={WORKSPACE_NAME_MAX}
                        onChange={(e) => setName(e.target.value)} placeholder="Collection name" />
                </div>
                <p className="mt-1.5 text-right text-px-11 tabular-nums text-[var(--text-muted)]">{name.length}/{WORKSPACE_NAME_MAX}</p>
                <DialogFooter className="mt-4 flex items-center gap-2">
                    {existing && <Button type="button" variant="ghost" className="mr-auto" onClick={() => onDelete(existing)}>Delete</Button>}
                    <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" disabled={!name.trim()}>{existing ? 'Save' : 'Create'}</Button>
                </DialogFooter>
            </form>
        </DialogContent>
    </Dialog>;
}

/**
 * Deleting a workspace. An empty one goes after one confirm. One with projects asks what happens to them: move
 * them to another workspace (or to none), or delete them together with the workspace.
 */
function DeleteDialog({ ws, onClose }: { ws: Workspace | null; onClose: () => void }) {
    const { workspaces, removeWorkspace } = useWorkspaceStore();
    const projects = useProjectsIn(ws?.id);
    const [mode, setMode] = useState<'move' | 'delete'>('move');
    const [target, setTarget] = useState('none');

    useLayoutEffect(() => { setMode('move'); setTarget('none'); }, [ws]);
    if (!ws) return null;

    const others = workspaces.filter((item) => item.id !== ws.id);
    const confirm = async () => {
        try {
            for (const project of projects) {
                if (mode === 'delete') await removeWorkProject(project.id);
                else await updateWorkProject(project.id, { workspaceId: target === 'none' ? undefined : target });
            }
            await removeWorkspace(ws.id);
            if (readWorkRoute(window.location.search).viewId === ws.id) openWorkRoute({ viewId: 'all' });
            onClose();
        } catch (error) { toast.error(errorText(error)); }
    };
    const option = (value: 'move' | 'delete', title: string, text: string) => (
        <label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${mode === value
            ? 'border-[var(--accent-color)] bg-[var(--accent-color)]/5' : 'border-[var(--border-color)] hover:border-[var(--text-muted)]'}`}>
            <input type="radio" name="workspace-delete" checked={mode === value} onChange={() => setMode(value)} className="mt-0.5 accent-[var(--accent-color)]" />
            <span className="min-w-0"><span className="block text-xs font-semibold text-[var(--text-primary)]">{title}</span>
                <span className="block text-px-11 text-[var(--text-muted)]">{text}</span></span>
        </label>
    );

    return <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="p-6 max-w-sm bg-[var(--bg-secondary)]">
            <DialogHeader>
                <DialogTitle className="text-sm font-bold">Delete “{ws.name}”?</DialogTitle>
                <p className="text-xs text-[var(--text-muted)]">
                    {projects.length === 0 ? 'This collection is empty.' : `This collection has ${projects.length} project${projects.length > 1 ? 's' : ''}. Choose what happens to ${projects.length > 1 ? 'them' : 'it'}.`}
                </p>
            </DialogHeader>
            {projects.length > 0 && <div className="space-y-2">
                {option('move', 'Move the projects', 'They stay, in the collection you choose.')}
                {mode === 'move' && <CustomDropdown className="w-full" value={target} onChange={setTarget}
                    options={[{ value: 'none', label: 'No collection' }, ...others.map((item) => ({ value: item.id, label: item.name }))]} />}
                {option('delete', 'Remove the projects from Work', projects.length > 1 ? `All ${projects.length} projects are removed from Work. Files stay on disk.` : 'The project is removed from Work. Files stay on disk.')}
            </div>}
            <DialogFooter className="mt-5 flex items-center justify-end gap-2">
                <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                <Button type="button" variant={mode === 'delete' && projects.length > 0 ? 'destructive' : 'default'} onClick={confirm}>
                    {projects.length === 0 ? 'Delete' : mode === 'delete' ? `Delete collection and ${projects.length}` : 'Move and delete'}
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>;
}

/**
 * The workspace a project belongs to, shown on its card. While editing it opens the workspace menu: every
 * workspace, "No collection", and "New collection", which makes one and files the project in it.
 */
export function WorkspacePicker({ value, onChange, editing = false, fallback, modes, onModesChange, disabled }: {
    value?: string; onChange?: (id: string | undefined) => void; editing?: boolean; fallback: string;
    modes?: readonly ProjectMode[]; onModesChange?: (modes: ProjectMode[]) => void; disabled?: boolean;
}) {
    const workspaces = useWorkspaceStore((s) => s.workspaces);
    const [open, setOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const current = workspaces.find((ws) => ws.id === value);
    const badge = `inline-flex shrink-0 items-center gap-1 text-px-10 font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]`;
    const label = <>{current && <ProjectIcon name={current.icon} className="h-3 w-3 shrink-0" size={12} />}<span className="max-w-[120px] truncate">{current?.name ?? fallback}</span></>;
    const staticBadge = <span className={badge}>{label}</span>;
    if (!editing || !onChange) return modes?.length
        ? <ProjectModeBadges modes={modes} leading={current ? staticBadge : undefined} badgeClass={badge} />
        : staticBadge;
    const picker = <>
        <Button variant="bare" ref={trigger} type="button" aria-expanded={open} disabled={disabled} onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
            className={`${badge} cursor-pointer hover:text-[var(--text-primary)]`} title={onModesChange ? 'Choose collection and modes' : 'Choose a collection'}>
            {label}<NotebookIcons.ChevronDown className="h-3 w-3" />
        </Button>
        <WorkspaceMenu open={open} onClose={() => setOpen(false)} triggerRef={trigger} list={workspaces} value={value}
            onPick={onChange} withNone onCreated={(id) => onChange(id)}>
            {modes && onModesChange && <fieldset className="mt-1 border-t border-[var(--border-color)]/60 pt-1" aria-label="Modes">
                <div className="px-2 pb-1 pt-1 text-px-10 font-semibold uppercase tracking-wider text-[var(--text-muted)]">Modes</div>
                <ProjectModeChoices modes={modes} onChange={onModesChange} disabled={disabled} />
            </fieldset>}
        </WorkspaceMenu>
    </>;
    return modes?.length ? <ProjectModeBadges modes={modes} leading={picker} badgeClass={badge} /> : picker;
}
