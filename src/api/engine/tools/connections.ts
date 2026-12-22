import { callCep } from '../../client/cep';
import { ApiError } from '../../client/errors';

/**
 * Saved HTTPS connections of the HTTP Request tool (Engine `agents/src/plugins/connection.rs`). A connection belongs to
 * the registered project open in the Engine, is saved through `tools.set_settings` on `plugin/http-request` as one
 * user setting named `connection:<project id>:<name>`, and a step names it in `with.connection`. The Engine never
 * gives the secret back: `tools.get_settings` lists the names, each with `set`.
 */
export type ConnectionKind = 'bearer' | 'api_key' | 'basic' | 'api_key_query';
/** What the Engine checks and keeps (`Key` in connection.rs; unknown fields are refused) */
export interface ConnectionKey { origin: string; kind: ConnectionKind; methods: string[]; secret: string; parameter?: string }
export interface HttpConnection { ref: string; project: string; name: string; set: boolean }

const TOOL = { kind: 'plugin', name: 'http-request' } as const;
const REF = /^connection:([A-Za-z0-9_-]{1,100}):([A-Za-z0-9_-]{1,100})$/;
/** A connection's name: 1 to 100 letters, digits, `-` or `_` (`valid` in connection.rs) */
export const connectionNameOk = (name: string) => /^[A-Za-z0-9_-]{1,100}$/.test(name);
export const connectionRef = (project: string, name: string) => `connection:${project}:${name}`;

function connections(value: unknown): HttpConnection[] {
    const list = value !== null && typeof value === 'object' && Array.isArray((value as { user_settings?: unknown }).user_settings)
        ? (value as { user_settings: unknown[] }).user_settings : [];
    return list.flatMap(item => {
        const setting = item as { name?: unknown; set?: unknown };
        const found = typeof setting?.name === 'string' ? REF.exec(setting.name) : null;
        return found ? [{ ref: setting.name as string, project: found[1], name: found[2], set: setting.set === true }] : [];
    });
}

export async function listConnections(): Promise<HttpConnection[]> {
    return connections(await callCep('tools.get_settings', TOOL));
}

/** Saves one connection (the Engine takes one at a time); the answer must list it */
export async function saveConnection(ref: string, key: ConnectionKey): Promise<HttpConnection[]> {
    if (!REF.test(ref)) throw new ApiError('A connection is named connection:<project id>:<name>', 400, 'INVALID_CONNECTION', 'tools.set_settings');
    const saved = connections(await callCep('tools.set_settings', { ...TOOL, patch: { user_settings: { [ref]: JSON.stringify(key) } } }));
    if (!saved.some(item => item.ref === ref && item.set)) {
        throw new ApiError('The Engine did not keep the connection', 200, 'CONNECTION_NOT_SAVED', 'tools.set_settings');
    }
    return saved;
}

/** Removes one connection: an empty value removes the saved one */
export async function removeConnection(ref: string): Promise<HttpConnection[]> {
    if (!REF.test(ref)) throw new ApiError('A connection is named connection:<project id>:<name>', 400, 'INVALID_CONNECTION', 'tools.set_settings');
    const left = connections(await callCep('tools.set_settings', { ...TOOL, patch: { user_settings: { [ref]: '' } } }));
    if (left.some(item => item.ref === ref)) throw new ApiError('The Engine kept the connection', 200, 'CONNECTION_NOT_REMOVED', 'tools.set_settings');
    return left;
}

/** Why the Engine would refuse a key, in words, or null (the same rules as `key()` in connection.rs; the Engine still
 * checks and answers only "Invalid or unsaved project connection") */
export function connectionProblem(key: ConnectionKey): string | null {
    let url: URL | null = null;
    try { url = new URL(key.origin); } catch { /* reported below */ }
    if (!url || url.protocol !== 'https:' || url.origin !== key.origin) return 'The address must be an HTTPS origin only, such as https://api.example.com (no path, no / at the end)';
    if (!key.methods.length) return 'Allow at least one method';
    if (key.kind === 'api_key_query' && !/^[A-Za-z0-9_.-]{1,64}$/.test(key.parameter ?? '')) return 'Name the query parameter the key goes in (letters, digits, _ - .)';
    if (key.secret.length < 8 || key.secret.length > 2048) return 'The secret is 8 to 2048 characters';
    if (![...key.secret].every(char => char > ' ' && char <= '~' && !'{}"\\'.includes(char))) return 'The secret takes printable characters without spaces, { } " or \\';
    if (key.kind === 'basic') { const at = key.secret.indexOf(':'); if (at < 1 || key.secret.length - at - 1 < 8) return 'Basic takes user:password, with a password of at least 8 characters'; }
    return null;
}
