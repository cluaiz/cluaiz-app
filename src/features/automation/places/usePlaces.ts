import { useCallback, useEffect, useMemo, useState } from 'react';
import { fsApi } from '../../../api/engine/fs';
import { projectsApi, type EngineProject } from '../../../api/engine/projects/projects.api';
import { errorMessage } from '../../../api/client/errors';
import { placesFrom, type Place } from './places';

/** Personal and every project of the Engine. `places` is null until they are read; without the project list Personal still works. */
export function usePlaces() {
    const [read, setRead] = useState<{ projects: EngineProject[]; places: Place[]; error: string; workspace?: string } | null>(null);
    const reload = useCallback(async () => {
        const [listed, folder] = await Promise.allSettled([projectsApi.list(), fsApi.getWorkspace()]);
        const projects = listed.status === 'fulfilled' ? listed.value.projects : [];
        const personal = folder.status === 'fulfilled' ? [folder.value.defaultWorkspace, folder.value.workspace] : [];
        setRead({ projects, places: placesFrom(projects, personal), error: listed.status === 'rejected' ? errorMessage(listed.reason) : '', workspace: personal[0] });
    }, []);
    useEffect(() => { void reload(); }, [reload]);
    return useMemo(() => ({ projects: read?.projects ?? [], places: read?.places ?? null, error: read?.error ?? '', personalFolder: read?.workspace, reload }), [read, reload]);
}
