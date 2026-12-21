import { useEffect, useState } from 'react';
import { fsApi } from '../../../api/engine/fs';
import { errorMessage } from '../../../api/client/errors';

/** The two folders above every project, from `workspace.get`: the Cluaiz home (its CLUAIZ.md is read in every
 * chat) and the default workspace (Personal: its `.agents/` is used with no project). Missing when the Engine
 * does not give them to this client. */
export function useAgentsPaths() {
    const [paths, setPaths] = useState<{ home?: string; personal?: string; error?: string } | null>(null);
    useEffect(() => {
        let live = true;
        fsApi.getWorkspace().then(result => { if (live) setPaths({ home: result.home, personal: result.defaultWorkspace }); })
            .catch(reason => { if (live) setPaths({ error: errorMessage(reason) }); });
        return () => { live = false; };
    }, []);
    return paths;
}
