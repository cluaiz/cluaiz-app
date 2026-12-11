import { client } from '../api/client/client';
import { callCep, CepError } from '../api/client/cep';
import { ipc, isTauri } from '../api/client/ipc';
import { sha256, documentBytes } from './packages/admission';
import type { ExtensionContract } from './contract';
import type { JsonValue } from './storage';
import type { RequestOptions } from '../api/client/types';

interface Credential { keyName: string; token: string; policyHash: string; }
interface DiscoveredMethod { name?: string; params?: { name?: string }[]; 'x-cep'?: { owner_only?: boolean }; }
async function requireEngineAccess() {
    const unsupported = () => Error('This Engine connection does not support scoped extension keys. Use an Engine and account with named keys, groups, scopes and request limits.');
    let discovered: { methods?: DiscoveredMethod[] };
    try { discovered = await callCep('rpc.discover', { group: 'tokens' }); }
    catch (error) {
        if (error instanceof CepError && error.code === -32601) throw unsupported();
        throw error;
    }
    const methods = Array.isArray(discovered?.methods) ? discovered.methods : [];
    const create = methods.filter(method => method?.name === 'tokens.create');
    const fields = new Set(Array.isArray(create[0]?.params) ? create[0].params.map(param => param?.name) : []);
    if (create.length !== 1 || create[0]['x-cep']?.owner_only !== true
        || !['name', 'groups', 'scopes', 'sources', 'rate_limits'].every(field => fields.has(field))
        || !['tokens.list', 'tokens.revoke'].every(name => methods.some(method => method?.name === name))) throw unsupported();
    const saved = await callCep<{ engine: { api_auth?: { required?: boolean } } }>('config.get', { section: 'engine' });
    if (saved.engine?.api_auth?.required !== true) throw Error('Enable Engine API authentication in Security before using extension Engine access.');
}
async function identity() {
    if (!isTauri()) throw Error('Persistent extension Engine access requires the desktop App.');
    if (client.getProtocol() === 'ffi') return ipc.invoke<string>('extension_engine_connection_id', {});
    return sha256(documentBytes(JSON.stringify([client.getProtocol(), client.getBaseUrl()])));
}
async function policy(contract: ExtensionContract) {
    if (!contract.engine) throw Error('This extension has not requested Engine access.');
    return sha256(documentBytes(JSON.stringify(contract.engine)));
}
async function read(id: string, connection: string) {
    return ipc.invoke<Credential | null>('extension_engine_credential_read', { id, connection });
}

/** Called only by the trusted App after the user explicitly approves key creation. */
export async function connectExtensionEngine(contract: ExtensionContract) {
    const connection = await identity();
    const owner = client.getToken();
    const policyHash = await policy(contract);
    const prior = await read(contract.id, connection);
    if (prior) throw Error('Revoke the current Engine access before creating a replacement key.');
    await requireEngineAccess();
    const name = 'ext_' + (await sha256(documentBytes(contract.id))).slice(0, 32);
    const sources = client.getProtocol() === 'ffi'
        || ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(client.getBaseUrl()).hostname) ? 'loopback' : 'any';
    if (await identity() !== connection || client.getToken() !== owner) throw Error('Engine connection changed before key creation.');
    const issued = await callCep<{ token: string; name: string }>('tokens.create', {
        name, ...contract.engine, sources,
    });
    if (typeof issued.token !== 'string' || !issued.token || issued.name !== name) {
        throw Error('Engine returned an invalid extension key. Check the named key in Security settings.');
    }
    try {
        if (await identity() !== connection || client.getToken() !== owner) throw Error('Engine connection changed during key creation.');
        await ipc.invoke('extension_engine_credential_save', { id: contract.id, connection,
            value: { keyName: name, token: issued.token, policyHash } });
    } catch (error) {
        // Never send cleanup to a replacement Engine. The user can revoke the named
        // key on the original Engine if connection ownership changed in flight.
        if (await identity() === connection && client.getToken() === owner) await callCep('tokens.revoke', { token: name });
        throw error;
    }
}

export async function revokeExtensionEngine(id: string) {
    if (!isTauri()) return;
    const connection = await identity();
    const owner = client.getToken();
    const saved = await read(id, connection);
    if (!saved) return;
    if (await identity() !== connection || client.getToken() !== owner) throw Error('Engine connection changed before revocation.');
    try { await callCep('tokens.revoke', { token: saved.keyName }); }
    catch (error) {
        // A deleted key cannot be revoked again. Confirm its absence using the
        // same owner/Engine before releasing only this local credential.
        if (!(error instanceof CepError) || error.code !== -32004) throw error;
        if (await identity() !== connection || client.getToken() !== owner) throw Error('Engine connection changed during revocation.');
        const listed = await callCep<{ tokens: { name: string }[] }>('tokens.list', {});
        if (!Array.isArray(listed.tokens) || listed.tokens.some(key => !key || typeof key.name !== 'string' || key.name === saved.keyName)) throw error;
    }
    if (await identity() !== connection || client.getToken() !== owner) throw Error('Engine connection changed during revocation.');
    await ipc.invoke('extension_engine_credential_remove', { id, connection });
}

/** Bind one admitted package to its own credential. Missing keys never use owner auth. */
export function extensionEngineScope(contract: ExtensionContract) {
    let bound: string | undefined;
    const owner = client.getToken();
    return async <T>(action: (options: RequestOptions) => Promise<T>, signal: AbortSignal): Promise<T> => {
        const connection = await identity();
        bound ??= connection;
        if (bound !== connection || client.getToken() !== owner || signal.aborted) throw new DOMException('Extension connection changed.', 'AbortError');
        const saved = await read(contract.id, connection);
        if (!saved || saved.policyHash !== await policy(contract)) throw Error('Approve Engine access in this extension’s permissions.');
        await requireEngineAccess();
        if (signal.aborted || await identity() !== connection || client.getToken() !== owner) throw new DOMException('Extension request cancelled.', 'AbortError');
        const result = await action({ signal, authToken: saved.token });
        if (signal.aborted || await identity() !== connection || client.getToken() !== owner) throw new DOMException('Extension request cancelled.', 'AbortError');
        return result;
    };
}

export function extensionEngineCaller(contract: ExtensionContract) {
    const scope = extensionEngineScope(contract);
    return (method: string, params: Record<string, JsonValue>, signal: AbortSignal) => {
        if (!/^[a-z_]+\.[a-z_]+$/.test(method)) return Promise.reject(Error('Invalid CEP method name.'));
        return scope(options => callCep(method, params, options), signal);
    };
}
