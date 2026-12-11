import { callCep } from '../../client/cep';
import type { ApiKeyRule, ApiKeyDirectory, IssuedKey, AuthConfig } from './security.api';

export type MemberRole = 'admin' | 'member' | 'viewer';
export type OrganizationRole = 'owner' | MemberRole;
export const canManageOrganization = (role?: OrganizationRole) => role === 'owner' || role === 'admin';
export const isEngineOwner = (id?: string) => id === 'u_owner';
export interface ProfileUser { id: string; name: string }
export interface OrganizationSettings {
    default_share?: 'owner' | 'members' | 'org';
    delete_after_days?: number;
}

export interface Organization {
    id: string;
    name: string;
    personal: boolean;
    owner: string;
    members: { user: string; role: MemberRole }[];
    deleting_after?: string | null;
    settings?: OrganizationSettings;
}

export interface ProfileIdentity {
    user: ProfileUser;
    working_org: string;
    orgs: { id: string; name: string; role: OrganizationRole; personal: boolean }[];
}

export type ProfileOrganization = Organization & { role?: OrganizationRole };

export interface CompanySignIn {
    issuer: string;
    audience: string;
    role_claim: string;
}

export interface UsageRow {
    user: string;
    model: string;
    requests: number;
    input_tokens: number;
    output_tokens: number;
    ms: number;
}

export interface UsageRange { org_id: string; from: string; to: string }

export const profileApi = {
    identity: (signal?: AbortSignal) => callCep<ProfileIdentity>('users.me', {}, { signal }),
    users: (signal?: AbortSignal) => callCep<{ users: ProfileUser[] }>('users.list', {}, { signal }),
    organizations: (signal?: AbortSignal) => callCep<{ orgs: Organization[] }>('orgs.list', {}, { signal }),
    switchOrganization: (org_id: string | null) => callCep('users.switch', { org_id }),
    createOrganization: (name: string) => callCep('orgs.create', { name }),
    renameOrganization: (org_id: string, name: string) => callCep('orgs.update', { org_id, name }),
    saveOrganizationSettings: (org_id: string, settings: OrganizationSettings) =>
        callCep<Organization>('orgs.update', { org_id, settings }),
    deleteOrganization: (org_id: string) => callCep<Organization>('orgs.delete', { org_id }),
    organization: (org_id: string, signal?: AbortSignal) => callCep<Organization>('orgs.get', { org_id }, { signal }),
    saveMember: (org_id: string, user_id: string, role: MemberRole) =>
        callCep('orgs.add_member', { org_id, user_id, role }),
    removeMember: (org_id: string, user_id: string) => callCep('orgs.remove_member', { org_id, user_id }),
    authSettings: (signal?: AbortSignal) => callCep<{ auth: AuthConfig & { oidc: CompanySignIn } }>('config.get', { section: 'auth' }, { signal }),
    saveCompanySignIn: (oidc: CompanySignIn) => callCep('config.set', { section: 'auth', patch: { oidc } }),
    listKeys: (signal?: AbortSignal) => callCep<ApiKeyDirectory>('tokens.list', {}, { signal }),
    createKey: (name: string, rules: ApiKeyRule = {}) => callCep<IssuedKey>('tokens.create', { name, ...rules }),
    showKey: (token: string) => callCep<IssuedKey>('tokens.show', { token }),
    rotateKey: (token: string) => callCep<IssuedKey>('tokens.rotate', { token }),
    revokeKey: async (name: string) => { await callCep('tokens.revoke', { token: name }); },
    usage: (range: UsageRange, signal?: AbortSignal) => callCep<{ rows: UsageRow[] }>('usage.get', { ...range, format: 'json' }, { signal }),
    usageCsv: (range: UsageRange) => callCep<{ csv: string }>('usage.get', { ...range, format: 'csv' }),
    backup: () => callCep<{ path: string }>('system.backup', {}, { timeoutMs: 0 }),
};
