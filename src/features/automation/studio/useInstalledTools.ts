import { useEffect, useState } from 'react';
import { listTools } from '../../../api/engine/tools/catalog';
import { errorMessage } from '../../../api/client/errors';

/** One read shared by the panels that ask at the same time; a newer ask after this many ms reads again */
const FRESH_MS = 3000;
let shared: { at: number; read: Promise<Set<string>> } | null = null;
const read = () => {
    if (!shared || Date.now() - shared.at > FRESH_MS) shared = { at: Date.now(), read: listTools()
        .then(list => new Set(list.filter(entry => entry.enabled).map(entry => `${entry.category}:${entry.id}`))) };
    return shared.read;
};

/**
 * The installed tools (`tools.list`) as `<kind>:<id>`. A web node asks it whether its tool is there: an MCP tool lists
 * its functions in `automations.nodes` only after it has started once (`tool_search.rs` `listed_functions` reads the
 * server's cached tools), so the catalog alone cannot say "installed". Read when a panel opens and when the window gets
 * the focus back, so a tool installed meanwhile shows. `tools` is null while unknown; a failed read sets `error` and
 * keeps `tools` null, so nothing is called "not installed" on a guess.
 */
export function useInstalledTools(): { tools: Set<string> | null; error: string } {
    const [state, setState] = useState<{ tools: Set<string> | null; error: string }>({ tools: null, error: '' });
    useEffect(() => {
        let alive = true;
        const load = () => void read().then(tools => { if (alive) setState({ tools, error: '' }); })
            .catch(reason => { shared = null; if (alive) setState({ tools: null, error: errorMessage(reason) }); });
        load();
        window.addEventListener('focus', load);
        return () => { alive = false; window.removeEventListener('focus', load); };
    }, []);
    return state;
}
