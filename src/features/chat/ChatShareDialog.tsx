import { useState } from 'react';
import { chatRecordsApi, type SessionSharing } from '../../api/engine/chat/chatHistory.api';
import { canManageOrganization } from '../../api/engine/profile/profile.api';
import { errorMessage } from '../../api/client/errors';
import { PageSkeleton, toast } from '@cluaiz/ui/feedback';
import { Dialog } from '@cluaiz/ui/overlay';
import { useProfileAccess } from '../profile/ProfileAccessState';
import { useProfileQuery } from '../profile/useProfileQuery';

const now: Record<SessionSharing, string> = {
    org: 'Everyone in the team can open it.', members: 'Only selected members and admins can open it.', owner: 'Only who started it and admins can open it.',
};

/** Who can open one chat of a team. The Engine keeps the answer; only who started the chat and admins may change it. */
export function ChatShareDialog({ chatId, title, orgId, onClose }: { chatId: string; title: string; orgId: string; onClose: () => void }) {
    const [busy, setBusy] = useState(false);
    const [read] = useState(() => () => chatRecordsApi.header(chatId));
    const { data: chat, error } = useProfileQuery(read, 0);
    const identity = useProfileAccess(state => state.identity);
    const team = identity?.orgs.find(org => org.id === orgId);
    const share = chat?.share ?? 'owner', shared = share === 'org';
    const may = Boolean(chat && identity && (chat.owner === identity.user.id || canManageOrganization(team?.role)));
    const change = async () => {
        setBusy(true);
        try {
            await chatRecordsApi.setSharing(chatId, shared ? 'owner' : 'org');
            toast.success(shared ? 'The team can no longer open this chat' : `Shared with ${team?.name ?? 'the team'}`);
            onClose();
        } catch (reason) {
            toast.error(errorMessage(reason));
            setBusy(false);
        }
    };
    return <Dialog open size="sm" title={`Share “${title || 'Untitled chat'}”`} onClose={onClose} actions={[
        { label: may ? 'Cancel' : 'Close', onClick: onClose },
        ...(may ? [{ label: shared ? 'Stop sharing' : `Share with ${team?.name ?? 'the team'}`, disabled: busy, onClick: () => void change() }] : []),
    ]}>
        {error ? <p role="alert" className="text-base">{error}</p> : !chat ? <PageSkeleton variant="list" count={1} label="Loading the chat" />
            : <p className="text-base">{now[share]} {!may ? 'Only who started it and admins can change this.'
                : shared ? '' : 'Sharing opens all its messages and files to the team.'}</p>}
    </Dialog>;
}
