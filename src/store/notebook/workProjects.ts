import { projectsApi, type EngineProject } from '../../api/engine/projects/projects.api';
import { useNotebookStore, type Notebook } from './useNotebookStore';
import { readProjectModes } from '../../features/notebook/projectModes';

const text = (value: unknown) => typeof value === 'string' ? value : undefined;
const timestamp = (value?: string) => value ? Date.parse(value) || 0 : 0;
let listGeneration = 0;

function toNotebook(project: EngineProject): Notebook {
    const app = project.app ?? {};
    return {
        id: project.id, title: project.name, path: project.work_dir, agentFolder: project.folder,
        itemType: 'book', parentId: null, createdAt: timestamp(project.created),
        updatedAt: timestamp(project.updated), openedAt: timestamp(project.opened),
        icon: text(app.icon) ?? 'Folder', coverTheme: text(app.coverTheme) ?? 'aurora',
        coverImage: text(app.coverImage), description: text(app.description) ?? '',
        workspaceId: text(app.workspaceId), favorite: app.favorite === true,
        modes: readProjectModes(app.modes),
        aiIntent: '', tags: [], content: null, sources: [], chatSessionIds: [],
    };
}

export function rememberWorkProject(project: EngineProject) {
    listGeneration++;
    const item = toNotebook(project);
    useNotebookStore.setState(({ notebooks }) => ({ notebooks: { ...notebooks, [item.id]: item } }));
    return item;
}

export async function loadWorkProjects() {
    const generation = ++listGeneration;
    const { projects } = await projectsApi.list();
    if (generation !== listGeneration) return;
    const notebooks = Object.fromEntries(projects.map((project) => [project.id, toNotebook(project)]));
    useNotebookStore.setState(({ currentFolderId }) => ({
        notebooks,
        currentFolderId: currentFolderId && notebooks[currentFolderId] ? currentFolderId : null,
    }));
}

export async function updateWorkProject(id: string, { title, ...changes }: Partial<Pick<Notebook,
    'title' | 'description' | 'icon' | 'coverTheme' | 'coverImage' | 'workspaceId' | 'favorite' | 'modes'>>) {
    const current = await projectsApi.get(id);
    const app = { ...current.app, ...changes };
    return rememberWorkProject(await projectsApi.update(id, current.revision, title, app));
}

export async function removeWorkProject(id: string) {
    await projectsApi.remove(id);
    listGeneration++;
    useNotebookStore.setState(({ notebooks, currentFolderId }) => {
        const remaining = { ...notebooks };
        delete remaining[id];
        return { notebooks: remaining, currentFolderId: currentFolderId === id ? null : currentFolderId };
    });
}
