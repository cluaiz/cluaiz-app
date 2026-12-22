import {
    CEP_CONTRACT_VERSION,
    CEP_METHOD_COUNT,
    CEP_METHODS,
    bindCepGroups,
    type CepCaller,
    type CepGroupsClient,
    type CepMethodMeta,
    type CepMethodName,
    type CepParamsMap,
} from './generated';

export {
    CEP_CONTRACT_VERSION,
    CEP_METHOD_COUNT,
    CEP_METHODS,
    bindCepGroups,
    type CepCaller,
    type CepGroupsClient,
    type CepMethodMeta,
    type CepMethodName,
    type CepParamsMap,
};

/** Groups always blocked for third-party extensions by the App host (engineAccess.ts). */
export const BLOCKED_EXTENSION_GROUPS: ReadonlySet<string> = new Set(['tokens', 'config', 'security']);

export class CepRpcError extends Error {
    readonly code: number;
    readonly data?: unknown;
    constructor(code: number, message: string, data?: unknown) {
        super(message);
        this.name = 'CepRpcError';
        this.code = code;
        this.data = data;
    }
}

export interface CepTransport {
    call(method: string, params?: Record<string, unknown>): Promise<unknown>;
}

export interface CepHttpOptions {
    baseUrl?: string;
    token?: string;
    fetch?: typeof globalThis.fetch;
}

export type CepClient = CepGroupsClient & {
    readonly call: CepCaller;
};

/** Returns whether an Engine CEP method is callable by a scoped extension key. */
export function isExtensionAllowed(method: CepMethodName): boolean {
    const meta = CEP_METHODS[method];
    if (!meta) return false;
    if (meta.ownerOnly) return false;
    if (BLOCKED_EXTENSION_GROUPS.has(meta.group)) return false;
    if (meta.scope === 'admin') return false;
    return true;
}

/** Creates an HTTP JSON-RPC 2.0 transport targeting `<baseUrl>/v1/cep`. */
export function createHttpTransport(options: CepHttpOptions = {}): CepTransport {
    const baseUrl = (options.baseUrl ?? 'http://127.0.0.1:8000').replace(/\/+$/, '');
    const fetchImpl = options.fetch ?? globalThis.fetch;
    let nextId = 1;
    return {
        async call(method: string, params?: Record<string, unknown>): Promise<unknown> {
            const headers: Record<string, string> = { 'Content-Type': 'application/json' };
            if (options.token) {
                headers['Authorization'] = options.token.startsWith('Bearer ') ? options.token : `Bearer ${options.token}`;
            }
            const response = await fetchImpl(`${baseUrl}/v1/cep`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params: params ?? {} }),
            });
            if (!response.ok) {
                throw new CepRpcError(response.status, `CEP HTTP ${response.status}: ${response.statusText}`);
            }
            const payload = await response.json() as { result?: unknown; error?: { code?: number; message?: string; data?: unknown } };
            if (payload.error) {
                throw new CepRpcError(
                    Number(payload.error.code ?? -32000),
                    String(payload.error.message ?? 'CEP call failed'),
                    payload.error.data,
                );
            }
            return payload.result;
        },
    };
}

function isTransport(value: unknown): value is CepTransport {
    return Boolean(value && typeof value === 'object' && typeof (value as CepTransport).call === 'function');
}

/**
 * Creates a typed CEP client covering all 177 Engine methods.
 * Pass either an extension guest SDK (`conn.sdk`), a custom `CepTransport`, or HTTP options.
 */
export function createCepClient(source?: CepTransport | CepHttpOptions): CepClient {
    const transport: CepTransport = isTransport(source) ? source : createHttpTransport(source);
    const call: CepCaller = <T = unknown, M extends CepMethodName = CepMethodName>(
        method: M,
        params?: CepParamsMap[M],
    ) => transport.call(method, (params ?? {}) as Record<string, unknown>) as Promise<T>;
    return {
        call,
        ...bindCepGroups(call),
    };
}
