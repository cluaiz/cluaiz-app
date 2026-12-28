import { CepError } from '../../api/client/cep';
import { joinPath, listFolder } from './disk/diskApi';
import type { WorkRoute } from './workNavigation';

/** Whether a folder is an `.agents` folder or lies inside one, at any depth, or the open folder does. Such a folder holds agent files only: it never shows `sources` or `artifacts`, nor `.agents` a second time */
export const inAgentsFolder = (folder: string | undefined, trail: string[] = []): boolean =>
    [...(folder ?? '').split(/[\\/]+/), ...trail].some(name => name.toLowerCase() === '.agents');

/** Where an address of a project leads: `sources` or `artifacts` of a project in an `.agents` folder is the project */
export const routeIn = (folder: string | undefined, route: WorkRoute): WorkRoute =>
    (route.area === 'sources' || route.area === 'artifacts') && inAgentsFolder(folder) ? { viewId: route.viewId, projectId: route.projectId, trail: [] } : route;

/** The parts an `.agents` page always lists, on disk or not (`AgentsFolder.tsx`); the project's own record is not shown there */
const PARTS = ['AGENTS.md', 'rules', 'skills', 'memory', 'automations'], HIDDEN = 'project.json';
/** What the `.agents` of a home says it holds: what its page lists */
export async function countAgents(base: string): Promise<string[]> {
    const onDisk = await listFolder(joinPath(base, '.agents')).catch(error => { if (error instanceof CepError && error.code === -32004) return []; throw error; });
    const more = onDisk.filter(entry => !PARTS.includes(entry.name) && entry.name !== HIDDEN), folders = PARTS.length - 1 + more.filter(entry => entry.isFolder).length;
    const files = 1 + more.filter(entry => !entry.isFolder).length;
    return [`${files} ${files === 1 ? 'file' : 'files'}`, `${folders} folders`];
}
