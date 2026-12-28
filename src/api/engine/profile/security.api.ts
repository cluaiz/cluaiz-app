import { callCep } from '../../client/cep';

export type RateWindow = { max_requests: number; window_seconds: number };
export type KeyStorage = 'plain' | 'hash';
export type ApiKeyRule = {
    expires_in_days?: number;
    expires_at?: string;
    sources?: 'any' | 'loopback';
    scopes?: string[];
    groups?: string[];
    rate_limits?: RateWindow[];
};
export type ApiKeyEntry = {
    name: string;
    hint?: string;
    stored?: KeyStorage;
    created_at?: string | null;
    expires_at?: string | null;
    last_used_at?: string | null;
    expired?: boolean;
    limits?: (RateWindow & { remaining: number; reset_at: number })[];
};
export type IssuedKey = { token: string; name?: string; user?: string };
/** `api_auth_required`: the login switch; the Engine keeps it as it is when a key is made or removed */
export type ApiKeyDirectory = { tokens: ApiKeyEntry[]; api_auth_required: boolean; key_storage?: KeyStorage };
export type AuthConfig = {
    max_api_keys: number;
    key_storage?: KeyStorage;
    rate_limit?: { enabled: boolean; limits: RateWindow[]; failed_auth_per_minute: number };
    access_log?: 'off' | 'denials' | 'all';
    alert_bad_keys_per_minute?: number;
    alert_expiry_days?: number;
    app_access?: boolean;
};

export const accessResults = ['ok', 'bad_key', 'expired', 'rate_limited', 'source_denied', 'scope_denied', 'app_denied'] as const;
type AccessResult = typeof accessResults[number];
export type AccessFilter = Partial<Record<'key' | 'ip' | 'from' | 'to', string>> & { result?: AccessResult };
export type AccessLine = { ts: string; key: string; ip: string; user_agent: string; route: string; result: AccessResult };
type AccessCounts = { requests: number; denied: number; last_seen?: string; known?: boolean };
export type AccessSummary = { keys: Record<string, AccessCounts>; ips: Record<string, AccessCounts> };
export type SecurityAlert = { id: number; at: string; kind: string; key: string; ip: string; message: string; read: boolean };

export const securityApi = {
    access: (filter: AccessFilter, signal?: AbortSignal) => callCep<{ lines: AccessLine[] }>('security.access', filter, { signal }),
    summary: (signal?: AbortSignal) => callCep<AccessSummary>('security.summary', {}, { signal }),
    alerts: (signal?: AbortSignal) => callCep<{ alerts: SecurityAlert[] }>('security.alerts', {}, { signal }),
    markAlertsRead: (ids: number[]) => callCep('security.alerts_read', { ids }),
    saveAuth: (patch: Partial<AuthConfig>) => callCep<{ auth: AuthConfig; note?: string }>('config.set', { section: 'auth', patch }),
};
