import { create } from 'zustand';
import { projectsApi } from '../../api/engine/projects/projects.api';

/** A Work workspace: a category the person makes ("Office", "Research"), holding its own projects */
export interface Workspace {
    id: string;
    name: string;
    /** An icon name ("Briefcase") or an emoji stored as "emoji:🚀", as the shared project picker writes it */
    icon: string;
    createdAt: number;
    usedAt: number;
}

export const MAX_WORKSPACES = 20;
export const WORKSPACE_NAME_MAX = 20;

interface WorkspaceStore {
    workspaces: Workspace[];
    /** 'all' shows every project, 'recent' the recently opened ones; otherwise a workspace id */
    activeId: string;
    /** Returns the new id, or null when the limit is reached or the name is empty */
    addWorkspace: (name: string, icon: string) => Promise<string | null>;
    updateWorkspace: (id: string, changes: Partial<Pick<Workspace, 'name' | 'icon'>>) => Promise<void>;
    removeWorkspace: (id: string) => Promise<void>;
    loadWorkspaces: () => Promise<void>;
    /** Shows a workspace (or a view). Only opening; the order does not change on a click */
    openWorkspace: (id: string) => void;
    /** Marks a workspace used now, so it moves to the top; called when something inside it is created or edited */
    touchWorkspace: (id: string) => void;
}

const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ').slice(0, WORKSPACE_NAME_MAX);

let groupWrites: Promise<unknown> = Promise.resolve();

function changeGroups(change: (groups: Workspace[]) => Workspace[]) {
    const next = groupWrites.then(async () => {
        const { groups } = await projectsApi.groups<Workspace>();
        const workspaces = change(groups);
        await projectsApi.saveGroups(workspaces);
        useWorkspaceStore.setState({ workspaces });
    });
    groupWrites = next.catch(() => undefined);
    return next;
}

export const useWorkspaceStore = create<WorkspaceStore>()((set) => ({
    workspaces: [],
    activeId: 'all',
    loadWorkspaces: async () => {
        await groupWrites;
        const { groups } = await projectsApi.groups<Workspace>();
        set({ workspaces: groups });
    },
    addWorkspace: async (name, icon) => {
        const clean = cleanName(name);
        if (!clean) return null;
        const now = Date.now();
        const id = crypto.randomUUID();
        await changeGroups((groups) => {
            if (groups.length >= MAX_WORKSPACES) throw new Error('Workspace limit reached.');
            return [...groups, { id, name: clean, icon, createdAt: now, usedAt: now }];
        });
        set({ activeId: id });
        return id;
    },
    updateWorkspace: (id, changes) => changeGroups((groups) => groups.map((ws) => ws.id !== id ? ws : {
        ...ws, ...changes, name: changes.name !== undefined ? cleanName(changes.name) || ws.name : ws.name,
    })),
    removeWorkspace: async (id) => {
        await changeGroups((groups) => groups.filter((ws) => ws.id !== id));
        set(({ activeId }) => ({ activeId: activeId === id ? 'all' : activeId }));
    },
    openWorkspace: (id) => set({ activeId: id }),
    touchWorkspace: (id) => set(({ workspaces }) => ({
        workspaces: workspaces.map((ws) => ws.id === id ? { ...ws, usedAt: Date.now() } : ws),
    })),
}));
