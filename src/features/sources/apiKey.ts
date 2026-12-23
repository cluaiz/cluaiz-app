import { inProject } from '../../api/engine/projects/inProject';
import { connectionProblem, connectionRef, listConnections, removeConnection, saveConnection, type ConnectionKey, type ConnectionKind } from '../../api/engine/tools/connections';
import { toolProblem } from '../../api/engine/tools/httpRequest';
import type { Home } from './kinds';
import { httpsUrl, slug, type Endpoint, type ExternalApi } from './record';
import { endpointUrl } from './skillText';

/** What the form holds. The key is only here until it is saved in the Engine; the record on disk never gets it */
export interface ApiDraft { base: string; sign_in: 'none' | ConnectionKind; methods: string[]; secret: string; parameter: string }

const keyOf = (draft: ApiDraft): ConnectionKey => ({ origin: httpsUrl(draft.base)?.origin ?? '', kind: draft.sign_in as ConnectionKind, methods: draft.methods,
    secret: draft.secret, ...(draft.sign_in === 'api_key_query' ? { parameter: draft.parameter.trim() } : {}) });

export function apiProblem(draft: ApiDraft): string | null {
    const url = httpsUrl(draft.base);
    if (!url) return 'Type an address that starts with https://';
    if (url.search) return 'Leave the part from ? out of the base address; it belongs to an endpoint';
    if (!draft.methods.length) return 'Allow at least one method';
    return draft.sign_in === 'none' ? null : connectionProblem(keyOf(draft));
}

/** Why an endpoint cannot be saved, or null: it must stay under the API's own address and use an allowed method */
export function endpointProblem(api: ExternalApi, endpoint: Endpoint, others: Endpoint[]): string | null {
    if (!endpoint.name.trim()) return 'Give it a name';
    if (others.some(item => item.name.toLowerCase() === endpoint.name.trim().toLowerCase())) return 'Another endpoint has this name';
    if (!api.methods.includes(endpoint.method)) return `This API allows ${api.methods.join(', ')}`;
    const url = httpsUrl(endpointUrl(api, endpoint.path.trim())), base = new URL(api.base);
    const folder = `${base.pathname.replace(/\/+$/, '')}/`;
    return !url || /\s/.test(endpoint.path.trim()) || url.origin !== base.origin || !`${url.pathname}/`.startsWith(folder) ? 'Type a path of this API, such as /orders?limit=10' : null;
}

const inHome = async <T,>(home: Home, work: () => Promise<T>): Promise<T> => {
    if (!home.projectId) throw new Error('A key is kept for a project. Add this API in a project.');
    try { return await inProject(home.projectId, work); } catch (error) { throw new Error(toolProblem(error, 'HTTP Request')); }
};

/** Saves the key in the Engine as a connection of the project and gives its reference: `now`, or a name no other step uses */
export async function keepKey(home: Home, id: string, draft: ApiDraft, now?: string): Promise<string | undefined> {
    if (draft.sign_in === 'none') return undefined;
    return inHome(home, async () => {
        const used = (await listConnections()).filter(item => item.project === home.projectId).map(item => item.name);
        const ref = now ?? connectionRef(home.projectId!, slug(id, used, 'api'));
        await saveConnection(ref, keyOf(draft));
        return ref;
    });
}

export async function forgetKey(home: Home, ref?: string): Promise<void> {
    if (ref) await inHome(home, async () => { if ((await listConnections()).some(item => item.ref === ref)) await removeConnection(ref); });
}
