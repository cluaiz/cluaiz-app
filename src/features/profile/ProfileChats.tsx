import { useCallback, useState } from 'react';
import { chatRecordsApi, type SessionHeader, type SessionSharing } from '../../api/engine/chat/chatHistory.api';
import * as Icons from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { Card } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { useIconHover } from '@animateicons/react';
import { Dialog } from '@cluaiz/ui/overlay';
import { navigateTo, pushChatRoute } from '../../core/router';
import { useChatStore } from '../../store/chat/useChatStore';
import { showPage, useLayoutStore } from '../../store/ui/useLayoutStore';
import { useProfileQuery } from './useProfileQuery';

const pageSize = 25;
const accessLabels: Record<SessionSharing, string> = { org: 'Organization', members: 'Selected members', owner: 'Owner and admins' };

export function ProfileChats({ orgId, orgName, userId, isPersonal, canManage, readOnly, busy, run, onNewChat }: {
    orgId: string;
    orgName: string;
    userId: string;
    isPersonal: boolean;
    canManage: boolean;
    readOnly: boolean;
    busy: boolean;
    run: (action: () => Promise<void>) => void;
    onNewChat: (orgId: string) => void;
}) {
    const [visible, setVisible] = useState(pageSize);
    const [revision, setRevision] = useState(0);
    const [share, setShare] = useState<{ session: SessionHeader; next: 'org' | 'owner' }>();
    const { ref: newChatIcon, triggerProps } = useIconHover();
    const read = useCallback((signal: AbortSignal) => chatRecordsApi.list(undefined, orgId, signal), [orgId]);
    const { data, error } = useProfileQuery(read, revision);
    const chats = data?.sessions.filter(session => (!session.kind || session.kind === 'chat') && session.last_seq > 0);
    const refresh = () => setRevision(current => current + 1);

    return (
        <section className="space-y-lg" aria-label="Organization chats">
            <div className="flex flex-wrap items-center justify-between gap-md">
                <div>
                    <h2 className="text-2xl font-bold">Chats</h2>
                    <p className="mt-xs text-base text-[var(--text-secondary)]">Saved AI conversations in {orgName}.</p>
                </div>
                <div className="flex gap-sm">
                    <Button variant="outline" onClick={refresh} disabled={busy}>Refresh</Button>
                    {!readOnly && <Button onClick={() => onNewChat(orgId)} disabled={busy} {...triggerProps}>
                        <Icons.MessageSquarePlus ref={newChatIcon} size={16} /> New chat
                    </Button>}
                </div>
            </div>
            {error ? <p role="alert">Could not load chats. {error}</p> : !data ? (
                <PageSkeleton variant="list" count={5} label="Loading chats" />
            ) : (
                <>
                    <Card className="divide-y divide-[var(--border-color)]">
                        {!chats?.length && <p className="p-5 text-base text-[var(--text-secondary)]">No saved chats yet.</p>}
                        {chats?.slice(0, visible).map(session => (
                            <div key={session.id} className="flex flex-wrap items-center justify-between gap-md px-md py-sm">
                                <Button variant="ghost" className="min-w-0 flex-1" disabled={busy} onClick={() => run(async () => {
                                    await useChatStore.getState().openSavedSession(session.id);
                                    if (useLayoutStore.getState().activeView !== 'profile' || useChatStore.getState().activeSessionId !== session.id) return;
                                    navigateTo({ view: 'chat' });
                                    pushChatRoute(session.id, true);
                                    showPage();
                                })}>
                                    <span className="mr-auto truncate" dir="auto">{session.title || 'Untitled chat'}</span>
                                </Button>
                                {!isPersonal && <Badge variant="outline">{accessLabels[session.share ?? 'owner']}</Badge>}
                                {!readOnly && !isPersonal && (session.owner === userId || canManage) && (
                                    <Button variant="outline" size="sm" disabled={busy}
                                        onClick={() => setShare({ session, next: session.share === 'org' ? 'owner' : 'org' })}>
                                        {session.share === 'org' ? 'Restrict access' : 'Share with organization'}
                                    </Button>
                                )}
                            </div>
                        ))}
                    </Card>
                    {chats && visible < chats.length && <div className="flex justify-end">
                        <Button variant="outline" disabled={busy} onClick={() => setVisible(value => value + pageSize)}>Show more chats</Button>
                    </div>}
                </>
            )}
            {share && (
                <Dialog open size="sm"
                    title={share.next === 'org' ? 'Share chat with organization' : 'Restrict chat access'}
                    description={share.next === 'org'
                        ? `Everyone in ${orgName} will be able to open this conversation, including its messages and attachments.`
                        : 'Only the chat owner and organization admins will be able to open this conversation.'}
                    onClose={() => setShare(undefined)}
                    actions={[
                        { label: 'Cancel', onClick: () => setShare(undefined) },
                        { label: share.next === 'org' ? 'Share chat' : 'Restrict access', onClick: () => {
                        setShare(undefined);
                        run(async () => { await chatRecordsApi.setSharing(share.session.id, share.next); refresh(); });
                    } },
                    ]} />
            )}
        </section>
    );
}
