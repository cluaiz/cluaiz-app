import { connectionProblem, type ConnectionKey, type ConnectionKind } from '../../api/engine/tools/connections';
import { METHODS } from '../automation/nodes/web/webFields';
import { callProblem, dropKey, savedKeys, saveKey } from './engine';
import type { Home } from './kinds';
import { httpsUrl, slug, typedUrl, type Endpoint, type ExternalApi, type Source } from './record';
import { changeSource } from './disk';
import { endpointUrl } from './pageText';

/** What the form holds. The key is only here until it is saved in the Engine; the record on disk never gets it */
export interface ApiDraft { base: string; sign_in: 'none' | ConnectionKind; methods: string[]; secret: string; parameter: string }
// Every method, so an endpoint of any kind can be added: the Engine asks before each call that changes something or uses a key
export const NEW_API: ApiDraft = { base: '', sign_in: 'none', methods: [...METHODS], secret: '', parameter: '' };

export type ApiSource = Extract<Source, { kind: 'api' }>;
export const baseOf = (draft: ApiDraft) => typedUrl(draft.base)!.href.replace(/\/+$/, '');
const keyOf = (draft: ApiDraft): ConnectionKey => ({ origin: typedUrl(draft.base)?.origin ?? '', kind: draft.sign_in as ConnectionKind, methods: draft.methods,
    secret: draft.secret, ...(draft.sign_in === 'api_key_query' ? { parameter: draft.parameter.trim() } : {}) });

export function apiProblem(draft: ApiDraft): string | null {
    const url = typedUrl(draft.base);
    if (!url) return 'Type the address of the API, such as https://api.example.com';
    if (url.search) return 'Leave the part from ? out of the base address; it belongs to an endpoint';
    if (!draft.methods.length) return 'Allow at least one method';
    return draft.sign_in === 'none' ? null : connectionProblem(keyOf(draft));
}

// The names the Engine refuses in an address (`plugins/http.rs`); said here before the record, a plain file, holds one
const SECRETS = ['key', 'api_key', 'apikey', 'token', 'access_token', 'password', 'authorization', 'secret', 'signature'];
/** Why an endpoint cannot be saved, or null: it must stay under the API's own address and use an allowed method */
export function endpointProblem(api: ExternalApi, endpoint: Endpoint, others: Endpoint[]): string | null {
    if (!endpoint.name.trim()) return 'Give it a name';
    if (others.some(item => item.name.toLowerCase() === endpoint.name.trim().toLowerCase())) return 'Another endpoint has this name';
    if (!api.methods.includes(endpoint.method)) return `This API allows ${api.methods.join(', ')}`;
    if ([...new URLSearchParams(endpoint.path.split('?').slice(1).join('?')).keys()].some(name => SECRETS.includes(name.toLowerCase().replace(/-/g, '_'))))
        return api.sign_in === 'none' ? 'Leave the key out of the path. Save it with Address and key, then only the Engine has it' : 'Leave the key out of the path. The Engine adds the saved one';
    const url = httpsUrl(endpointUrl(api, endpoint.path.trim())), base = new URL(api.base);
    const folder = `${base.pathname.replace(/\/+$/, '')}/`;
    return !url || /\s/.test(endpoint.path.trim()) || url.origin !== base.origin || !`${url.pathname}/`.startsWith(folder) ? 'Type a path of this API, such as /orders?limit=10' : null;
}

const withKeys = async <T,>(home: Home, work: () => Promise<T>): Promise<T> => {
    if (!home.projectId) throw new Error('A key is kept for a project. Add this API in a project.');
    try { return await work(); } catch (error) { throw new Error(callProblem(error)); }
};

const nameOf = (ref: string) => ref.slice(ref.lastIndexOf(':') + 1);
/** The key's name for an API's folder: it says whose it is, so the key of a record that cannot be read is found, and no other one is taken for it */
const keyName = (id: string, others: string[] = []) => slug(`source-${id}`, others, 'api');
/** Saves the key in the Engine as a connection of the project and gives its reference: `now`, or a name no other step uses */
export async function keepKey(home: Home, id: string, draft: ApiDraft, now?: string): Promise<string | undefined> {
    if (draft.sign_in === 'none') return undefined;
    return withKeys(home, async () => saveKey(home.work, now ? nameOf(now) : keyName(id, (await savedKeys(home.work)).map(nameOf)), keyOf(draft)));
}

export async function forgetKey(home: Home, ref?: string): Promise<void> {
    if (ref) await withKeys(home, async () => { if ((await savedKeys(home.work)).includes(ref)) await dropKey(home.work, nameOf(ref)); });
}

/** The key of an API whose record cannot be read: the one its text still names, else the one with its folder's name. `others`: what the other APIs use, never given */
export const lostKey = ({ projectId }: Home, id: string, text: string, others: (string | undefined)[]): string | undefined =>
    [/"connection"\s*:\s*"(connection:[\w-]+:[\w-]+)"/.exec(text)?.[1] ?? `connection:${projectId}:${keyName(id)}`].find(ref => projectId && !others.includes(ref));

/** Saves a new address, sign-in or methods. A key saved for a record that then cannot be written is taken back */
export async function changeAccess(home: Home, source: ApiSource, draft: ApiDraft): Promise<ApiSource> {
    const before = source.api.connection, connection = await keepKey(home, source.id, draft, before);
    try {
        const next = await changeSource(home.base, source, now => ({ ...now, api: { ...now.api, base: baseOf(draft), sign_in: draft.sign_in, methods: draft.methods, connection } }));
        if (!connection) await forgetKey(home, before);
        return next;
    } catch (reason) { if (!before) await forgetKey(home, connection).catch(() => undefined); throw reason; }
}
