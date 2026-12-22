import { useCallback, useState } from 'react';
import { profileApi, type MemberRole } from '../../api/engine/profile/profile.api';
import { Button } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { Card } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { Dropdown } from '@cluaiz/ui/select';
import { useProfileQuery } from './useProfileQuery';
import type { ProfileAction } from './ProfileNotifications';

const roles = [{ value: 'member', label: 'Member' }, { value: 'admin', label: 'Admin' }, { value: 'viewer', label: 'Viewer' }];
const toRole = (value: string): MemberRole => value === 'admin' || value === 'viewer' ? value : 'member';

export function ProfileTeam({ orgId, userId, canManage, busy, run, bootstrap, onChanged }: {
    orgId: string;
    userId: string;
    canManage: boolean;
    busy: boolean;
    run: ProfileAction;
    bootstrap?: boolean;
    onChanged: () => void;
}) {
    const [memberId, setMemberId] = useState('');
    const [role, setRole] = useState<MemberRole>('member');
    const [revision, setRevision] = useState(0);
    const [removeId, setRemoveId] = useState<string>();
    const read = useCallback((signal: AbortSignal) => profileApi.organization(orgId, signal), [orgId]);
    const { data: org, error } = useProfileQuery(read, revision);
    const refresh = () => setRevision(current => current + 1);
    const changed = () => { refresh(); onChanged(); };
    const id = memberId.trim();
    const alreadyAdded = org?.owner === id || org?.members.some(member => member.user === id);

    return (
        <section className="space-y-lg" aria-label="Team and access">
            {!bootstrap && <div>
                <h2 className="text-2xl font-bold">Team &amp; Access</h2>
                <p className="mt-xs text-base text-[var(--text-secondary)]">See who has access to this organization and what role they have.</p>
            </div>}
            {error ? (
                <div role="alert" className="flex flex-wrap items-center gap-md">
                    <p>Could not load the team. {error}</p>
                    <Button variant="outline" onClick={refresh}>Retry</Button>
                </div>
            ) : !org ? <PageSkeleton variant="list" count={5} label="Loading team" /> : (
                <>
                    {!bootstrap && <Card className="divide-y divide-[var(--border-color)]" role="table" aria-label="Organization members">
                        <div role="row" className="flex items-center justify-between gap-md px-5 py-lg">
                            <span role="cell" className="min-w-0 break-all text-base">{org.owner}{org.owner === userId && ' (you)'}</span>
                            <div role="cell"><Badge>Owner</Badge></div>
                        </div>
                        {org.members.filter(member => member.user !== org.owner).map(member => (
                            <div key={member.user} role="row" className="flex flex-wrap items-center justify-between gap-md px-5 py-md">
                                <span role="cell" className="min-w-0 break-all text-base">{member.user}{member.user === userId && ' (you)'}</span>
                                {canManage && member.user !== userId ? (
                                    <div role="cell" className="flex items-center gap-sm">
                                        <Dropdown options={roles} value={member.role} disabled={busy}
                                            onChange={value => run(async () => {
                                                await profileApi.saveMember(orgId, member.user, toRole(value));
                                                changed();
                                            }, 'Team member role updated.')} />
                                        <Button variant="ghost" size="sm" disabled={busy} onClick={() => setRemoveId(member.user)}>Remove</Button>
                                    </div>
                                ) : <div role="cell"><Badge variant="outline" className="capitalize">{member.role}</Badge></div>}
                            </div>
                        ))}
                    </Card>}
                    {canManage && (
                        <Card className="space-y-md p-5">
                            <h3 className="font-semibold">Add a team member</h3>
                            <p className="text-base text-[var(--text-secondary)]">Use the account’s user ID to grant access to this organization.</p>
                            <form className="flex flex-wrap items-center gap-sm" onSubmit={event => {
                                event.preventDefault();
                                if (!id || alreadyAdded || busy) return;
                                run(async () => {
                                    await profileApi.saveMember(orgId, id, role);
                                    setMemberId('');
                                    changed();
                                }, 'Team member added.');
                            }}>
                                <Input aria-label="User ID" wrapperClassName="min-w-36 flex-1" placeholder="User ID" value={memberId}
                                    onChange={event => setMemberId(event.target.value)} disabled={busy} required />
                                <Dropdown options={roles} value={role} onChange={value => setRole(toRole(value))} disabled={busy} />
                                <Button type="submit" disabled={!id || alreadyAdded || busy}>Add member</Button>
                            </form>
                            {alreadyAdded && <p className="text-sm text-[var(--text-secondary)]">This user already has access.</p>}
                        </Card>
                    )}
                </>
            )}
            {removeId && <Dialog open size="sm" tone="danger"
                title="Remove member"
                description={`Remove organization access for ${removeId}?`}
                onClose={() => setRemoveId(undefined)}
                actions={[
                    { label: 'Cancel', onClick: () => setRemoveId(undefined) },
                    { label: 'Remove', danger: true, onClick: () => {
                    setRemoveId(undefined);
                    run(async () => { await profileApi.removeMember(orgId, removeId); changed(); }, 'Team member removed.');
                } },
                ]} />}
        </section>
    );
}
