import type { WorkRoute } from './workNavigation';

/** Whether a folder is an `.agents` folder, or the open folder is inside one. Such a folder holds agent files only: it never shows `sources`, nor `.agents` a second time */
export const inAgentsFolder = (folder: string | undefined, trail: string[] = []): boolean =>
    [folder?.split(/[\\/]+/).filter(Boolean).pop(), ...trail].some(name => name?.toLowerCase() === '.agents');

/** Where an address of a project leads: `sources` of a project that is itself an `.agents` folder is the project */
export const routeIn = (folder: string | undefined, route: WorkRoute): WorkRoute =>
    route.area === 'sources' && inAgentsFolder(folder) ? { viewId: route.viewId, projectId: route.projectId, trail: [] } : route;
