import { ApiError } from '../../client/errors';
import { fsApi } from '../fs/fs.api';
import { projectsApi } from './projects.api';

const key = (folder: string) => folder.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
let last: Promise<unknown> = Promise.resolve();
/** One at a time, in this window and in the App's other windows, where the browser has locks */
const alone = <T>(work: () => Promise<T>): Promise<T> => {
    const next = last.catch(() => undefined).then(() => typeof navigator !== 'undefined' && navigator.locks
        ? navigator.locks.request('cluaiz:engine-workspace', work) as Promise<T> : work());
    last = next;
    return next;
};

/**
 * Runs `work` while a project is the workspace open in the Engine, then opens the one from before. The Engine keeps
 * and uses HTTP connections for the open workspace only (`tools.set_settings`, `tools.call`). Keep `work` short: a
 * chat without a project works in the open workspace. A folder somebody else opened meanwhile is left open.
 */
export function inProject<T>(projectId: string, work: () => Promise<T>): Promise<T> {
    return alone(async () => {
        const project = (await projectsApi.list()).projects.find(item => item.id === projectId);
        if (!project) throw new ApiError('This project is not registered in the Engine', 404, 'PROJECT_NOT_FOUND', 'projects.list');
        const before = (await fsApi.getWorkspace()).workspace;
        if (key(before) === key(project.work_dir)) return work();
        await fsApi.setWorkspace({ workspace: project.work_dir });
        try { return await work(); }
        finally {
            const now = (await fsApi.getWorkspace()).workspace;
            if (key(now) === key(project.work_dir)) await fsApi.setWorkspace({ workspace: before });
        }
    });
}
