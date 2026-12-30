import { useEffect, useState } from 'react';
import { systemApi } from '../../../api/engine/system/system.api';
import { fsApi } from '../../../api/engine/fs/fs.api';
import { ApiError, errorMessage } from '../../../api/client/errors';
import { isTerminalPath } from './terminalPaths';

/** The Engine host, which can differ from the browser's OS and stored local paths. */
export function useTerminalHost(open: boolean, connection: string, rootPath?: string) {
    const scope = JSON.stringify([open, connection, rootPath]);
    const [state, setState] = useState({ scope: '', ready: false, windows: false, workspace: '', error: '' });
    useEffect(() => {
        let ignore = false;
        if (!open) return;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let failures = 0;
        const load = () => Promise.all([systemApi.getSystemInfo(), rootPath ? Promise.resolve(rootPath) : fsApi.getWorkspace().then(result => result.workspace)])
            .then(([info, workspace]) => {
                if (ignore) return;
                const os = info.hardware.os_name;
                if (typeof os !== 'string' || !os || !isTerminalPath(workspace)) throw Error('Engine OS/workspace metadata is unavailable');
                setState({ scope, ready: true, windows: /windows/i.test(os), workspace, error: '' });
            }).catch(error => {
                if (ignore) return;
                const retry = error instanceof TypeError || error instanceof ApiError && [0, 502, 503, 504].includes(error.status);
                const seconds = Math.min(30, 2 ** Math.min(failures++, 5));
                if (retry) timer = setTimeout(load, seconds * 1000);
                setState({ scope, ready: false, windows: false, workspace: '',
                    error: retry ? 'Connection lost. Checking again in ' + seconds + 's' : errorMessage(error) });
            });
        void load();
        return () => { ignore = true; clearTimeout(timer); };
    }, [scope]);
    return state.scope === scope ? state : { scope, ready: false, windows: false, workspace: '', error: '' };
}
