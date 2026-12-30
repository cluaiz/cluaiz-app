import { projectsApi } from '../../../api/engine/projects/projects.api';
import { ApiError } from '../../../api/client/errors';

export async function waitForProject(id: string, signal: AbortSignal, report: (label: string) => void, checkScope?: () => void) {
    for (let retry = 0; ; retry++) {
        signal.throwIfAborted();
        checkScope?.();
        try { return await projectsApi.get(id); }
        catch (error) {
            signal.throwIfAborted();
            if (retry >= 5 || !(error instanceof TypeError ||
                error instanceof ApiError && [0, 502, 503, 504].includes(error.status))) throw error;
            const seconds = 2 ** retry;
            report('Connection lost · retry in ' + seconds + 's');
            await new Promise<void>(resolve => {
                const finish = () => { clearTimeout(timer); signal.removeEventListener('abort', finish); resolve(); };
                const timer = setTimeout(finish, seconds * 1000);
                signal.addEventListener('abort', finish, { once: true });
            });
        }
    }
}
