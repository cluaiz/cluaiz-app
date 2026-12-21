import { useCallback, useEffect, useState } from 'react';
import { getConfig, setConfig } from '../../../api/engine/config/config.api';
import type { AgentFilesConfig } from '../../../api/engine/config/agentFiles.types';
import { errorMessage } from '../../../api/client/errors';

/** Reads and changes the file through `config.get` / `config.set`; the Engine uses a change from the next message */
export function useAgentFiles() {
    const [files, setFiles] = useState<AgentFilesConfig | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        getConfig('agent_files', controller.signal).then(setFiles)
            .catch(reason => { if (!controller.signal.aborted) setError(errorMessage(reason)); });
        return () => controller.abort();
    }, []);
    const change = useCallback(async (patch: object) => {
        setBusy(true);
        try { setFiles(await setConfig('agent_files', patch)); setError(''); }
        catch (reason) { setError(errorMessage(reason)); }
        finally { setBusy(false); }
    }, []);
    return { files, error, busy, change };
}
