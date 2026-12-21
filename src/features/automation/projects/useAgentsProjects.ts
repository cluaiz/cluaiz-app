import { useCallback, useEffect, useState } from 'react';
import { projectsApi, type EngineProject } from '../../../api/engine/projects/projects.api';
import { errorMessage } from '../../../api/client/errors';

/** The mark in a project's App data (`projects.update` `app`) that adds it to the Agents section; the Engine keeps it */
export const AGENTS_MARK = 'agents';
export const inAgents = (project: EngineProject) => project.app?.[AGENTS_MARK] === true;

/** The workspace's projects, and the ones marked for the Agents chat's home picker */
export function useAgentsProjects() {
    const [all, setAll] = useState<EngineProject[] | null>(null);
    const [error, setError] = useState('');
    const reload = useCallback(async () => {
        try { setAll((await projectsApi.list()).projects); setError(''); } catch (reason) { setError(errorMessage(reason)); }
    }, []);
    useEffect(() => { void reload(); }, [reload]);

    return { all, added: (all ?? []).filter(inAgents), error, reload };
}
