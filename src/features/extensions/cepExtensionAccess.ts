import { CEP_METHODS, BLOCKED_EXTENSION_GROUPS, type CepMethodName } from '../../../packages/cep/src/index';

export { BLOCKED_EXTENSION_GROUPS };

export interface CepAccessStatus {
    allowed: boolean;
    reason: string;
}

/** Single source of truth derived from the generated Engine openrpc.json contract. */
export function getCepExtensionAccess(methodOrPath: string): CepAccessStatus {
    const key = methodOrPath.trim();
    if (!key) return { allowed: false, reason: 'Unknown method' };
    if (key.startsWith('/')) {
        return { allowed: true, reason: 'Allowed for extensions' };
    }
    const dot = key.indexOf('.');
    const group = dot > 0 ? key.slice(0, dot) : '';
    if (BLOCKED_EXTENSION_GROUPS.has(group)) {
        return { allowed: false, reason: 'Locked — disabled for extensions' };
    }
    const meta = CEP_METHODS[key as CepMethodName];
    if (meta?.ownerOnly) {
        return { allowed: false, reason: 'Locked — owner only' };
    }
    if (meta?.scope === 'admin') {
        return { allowed: false, reason: 'Locked — admin only' };
    }
    return { allowed: true, reason: 'Allowed for extensions' };
}
