/** Engine permission fields requested by an installed frontend. */
export interface ExtensionEngineAccess {
    groups: readonly string[];
    scopes: readonly ('read' | 'write' | 'exec')[];
    rate_limits: readonly { max_requests: number; window_seconds: number }[];
}

export function validateEngineAccess(value: unknown): ExtensionEngineAccess {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid extension Engine access.');
    const data = value as Record<string, unknown>;
    if (Object.keys(data).some(key => !['groups', 'scopes', 'rate_limits'].includes(key))) throw Error('Unknown Engine access field.');
    const list = (input: unknown): string[] => {
        if (!Array.isArray(input) || !input.length || input.length > 64
            || input.some(item => typeof item !== 'string') || new Set(input).size !== input.length) {
            throw Error('Engine access needs distinct, nonempty groups and scopes.');
        }
        return [...input];
    };
    const groups = list(data.groups);
    const scopes = list(data.scopes);
    if (groups.some(group => !/^[a-z_]+$/.test(group) || ['tokens', 'config', 'security'].includes(group))
        || scopes.some(scope => !['read', 'write', 'exec'].includes(scope))) throw Error('Invalid extension Engine group or scope.');
    if (!Array.isArray(data.rate_limits) || !data.rate_limits.length || data.rate_limits.length > 8) throw Error('Engine access needs request limits.');
    const rate_limits = data.rate_limits.map(raw => {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('Invalid Engine request limit.');
        const row = raw as Record<string, unknown>;
        if (Object.keys(row).length !== 2 || !Number.isSafeInteger(row.max_requests) || Number(row.max_requests) <= 0
            || !Number.isSafeInteger(row.window_seconds) || Number(row.window_seconds) <= 0) throw Error('Invalid Engine request limit.');
        return Object.freeze({ max_requests: Number(row.max_requests), window_seconds: Number(row.window_seconds) });
    });
    return Object.freeze({ groups: Object.freeze(groups), scopes: Object.freeze(scopes as ExtensionEngineAccess['scopes'][number][]), rate_limits: Object.freeze(rate_limits) });
}
