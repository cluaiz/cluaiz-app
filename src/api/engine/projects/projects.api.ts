import { callCep } from '../../client/cep';

export interface EngineProject {
    id: string;
    name: string;
    kind: 'dedicated' | 'linked';
    path?: string;
    folder: string;
    work_dir: string;
    created: string;
    updated: string;
    opened?: string;
    revision: number;
    app?: Record<string, unknown>;
}

export const projectsApi = {
    list: () => callCep<{ projects: EngineProject[]; root: string }>('projects.list'),
    get: (id: string) => callCep<EngineProject>('projects.get', { id }),
    create: (name: string, app?: Record<string, unknown>) =>
        callCep<EngineProject>('projects.create', { name, app }),
    link: (path: string, app?: Record<string, unknown>) =>
        callCep<{ created: boolean; project: EngineProject }>('projects.link', { path, app }),
    update: (id: string, revision: number, name: string | undefined, app: Record<string, unknown>) =>
        callCep<EngineProject>('projects.update', { id, revision, name, app }),
    open: (id: string) => callCep<EngineProject>('projects.open', { id }),
    remove: (id: string) => callCep<{ removed: boolean; files_kept: boolean }>('projects.remove', { id }),
    groups: <T>() => callCep<{ groups: T[] }>('projects.groups'),
    saveGroups: <T>(groups: T[]) => callCep<{ saved: boolean }>('projects.set_groups', { groups }),
    async pickFolder(): Promise<string | null> {
        const result = await callCep<{ path?: unknown }>('fs.choose_folder', {}, { timeoutMs: 0 });

        if (result?.path === null) return null;
        if (typeof result?.path === 'string' && result.path.trim()) return result.path;
        throw new Error('The Engine returned an invalid project folder.');
    },
};
