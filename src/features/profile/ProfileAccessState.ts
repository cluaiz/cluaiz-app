import { create } from 'zustand';
import type { ProfileIdentity } from '../../api/engine/profile/profile.api';

export const useProfileAccess = create<{
    identity?: ProfileIdentity; identityPending: boolean; credentialEpoch: number; showTeam: boolean; keyControls?: boolean;
}>(() => ({ identityPending: false, credentialEpoch: 0, showTeam: false }));

export function isProfileViewer(identity?: ProfileIdentity, orgId?: string | null) {
    const org = orgId ?? identity?.working_org;
    return identity?.orgs.some(item => item.id === org && item.role === 'viewer') ?? false;
}
