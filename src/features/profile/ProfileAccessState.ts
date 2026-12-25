import { create } from 'zustand';
import type { ProfileIdentity } from '../../api/engine/profile/profile.api';

export const useProfileAccess = create<{
    identity?: ProfileIdentity; identityPending: boolean; credentialEpoch: number; showTeam: boolean; keyControls?: boolean;
}>(() => ({ identityPending: false, credentialEpoch: 0, showTeam: false }));

/** The question who the user is, is answered or has failed, and is not asked again. */
export const accessAnswered = async () => {
    while (useProfileAccess.getState().identityPending) {
        await new Promise<void>(done => {
            const stop = useProfileAccess.subscribe(state => { if (!state.identityPending) { stop(); done(); } });
        });
        // After a failed one the App asks once more, as soon as it has drawn that
        await new Promise(done => setTimeout(done));
    }
};

export function isProfileViewer(identity?: ProfileIdentity, orgId?: string | null) {
    const org = orgId ?? identity?.working_org;
    return identity?.orgs.some(item => item.id === org && item.role === 'viewer') ?? false;
}
