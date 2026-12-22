import { useEffect, useRef, useState } from 'react';
import { canManageOrganization, isEngineOwner, profileApi, type ProfileOrganization } from '../../api/engine/profile/profile.api';
import { systemApi } from '../../api/engine/system/system.api';
import * as Icons from '@cluaiz/ui/icon';
import { Badge } from '@cluaiz/ui/display';
import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { Input } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { useConnectionStore } from '../../store/engine/useConnectionStore';
import { useViewport } from '../../core/viewport';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import { ProfileNavigation, useProfileSection } from './ProfileNavigation';
import { ProfileTeam } from './ProfileTeam';
import { ProfileChats } from './ProfileChats';
import { ProfileBackup, ProfileUsage } from './ProfileUsage';
import { ProfileCompanySignIn, ProfileKeys, ProfileUsers } from './ProfileAccountControls';
import { ProfileOrganizationSettings } from './ProfileOrganizationSettings';
import { addProfileNotification, ProfileNotificationButton, ProfileNotifications, useSecurityAlerts, type ProfileAction } from './ProfileNotifications';
import { useProfileAccess } from './ProfileAccessState';
import { Dialog } from '@cluaiz/ui/overlay';
import { profileError, useProfileQuery } from './useProfileQuery';

async function readAuthSupport(signal: AbortSignal) {
    try { return Boolean((await profileApi.authSettings(signal)).auth); }
    catch { return false; }
}

const organizationLabel = (organization: { personal: boolean; name: string }) =>
    organization.personal ? 'Personal' : organization.name;

function Profile({ onNewChat, engine }: { onNewChat: (orgId: string) => void; engine: string }) {
    const section = useProfileSection(state => state.section);
    const viewport = useViewport();
    const showTabs = useLayoutStore(state => !state.sidebarOpen || state.sidebarCollapsed) || viewport !== 'desktop';
    const [revision, setRevision] = useState(0);
    const [busy, setBusy] = useState(false);
    const [actionError, setActionError] = useState('');
    const [notice, setNotice] = useState('');
    const pending = useRef(false);
    const { data, error } = useProfileQuery(profileApi.identity, revision);
    const directory = useProfileQuery(profileApi.organizations, revision);
    const health = useProfileQuery(systemApi.getHealth, revision);
    const active = data?.orgs.find(org => org.id === data.working_org);
    const organizations: ProfileOrganization[] = (directory.data?.orgs ?? []).map(org => ({
        ...org, role: data?.orgs.find(item => item.id === org.id)?.role,
    }));
    const activeOrg = organizations.find(org => org.id === active?.id);
    const owner = isEngineOwner(data?.user.id) && active?.role !== 'viewer';
    const inboxScope = data && JSON.stringify([engine, data.user.id]);
    const auth = useProfileQuery(readAuthSupport, revision);
    const keyControls = owner && auth.data === true;
    const securityAlerts = useSecurityAlerts(owner, inboxScope);
    const showTeam = Boolean(activeOrg && !activeOrg.personal && activeOrg.members.some(member => member.user !== activeOrg.owner));
    useEffect(() => {
        if (data) useProfileAccess.setState({ identity: data, identityPending: false });
        if (data && directory.data) {
            useProfileAccess.setState({ showTeam, keyControls });
            const nav = useProfileSection.getState();
            if ((!showTeam && (nav.section === 'team' || nav.section === 'activity')) ||
                (!keyControls && nav.section === 'users')) nav.select('account');
        }
    }, [data, directory.data, keyControls, showTeam]);
    useEffect(() => () => useProfileAccess.setState({ showTeam: false, keyControls: false }), []);
    const refresh = () => setRevision(current => current + 1);
    const run: ProfileAction = async (action, notification) => {
        if (pending.current) return;
        pending.current = true;
        setBusy(true);
        setActionError('');
        setNotice('');
        try {
            await action();
            if (notification && inboxScope) addProfileNotification(inboxScope, notification);
        } catch (reason) {
            setActionError(profileError(reason));
        } finally {
            pending.current = false;
            setBusy(false);
        }
    };

    return (
        <div className="h-full min-h-0 overflow-y-auto bg-[var(--bg-primary)] text-[var(--text-primary)]">
            <div className="mx-auto max-w-5xl space-y-5 px-lg py-5 sm:px-2xl sm:py-2xl">
                <header className="flex flex-wrap items-end justify-between gap-x-2xl gap-y-lg border-b border-[var(--border-color)] pb-5">
                    <div className="flex min-w-0 items-center gap-md">
                        <div className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--accent-color)]">
                            <Icons.CircleUserRound size={23} />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-3xl font-bold tracking-tight">Profile</h1>
                            {typeof health.data?.chat_queued === 'number' &&
                                <p className="mt-xs text-sm tabular-nums text-[var(--text-secondary)]">
                                    {health.data.chat_queued} chat requests queued
                                </p>}
                        </div>
                    </div>
                    {data && data.orgs.length > 0 && (
                        <div className="w-full max-w-full sm:w-60" role="group" aria-label="Active organization">
                            <p className="mb-xs text-sm text-[var(--text-secondary)]">Active organization</p>
                            <Dropdown options={data.orgs.filter(org => !organizations.find(item => item.id === org.id)?.deleting_after)
                                .map(org => ({ value: org.id, label: organizationLabel(org) }))}
                                value={active?.id} placeholder="Choose organization" disabled={busy}
                                onChange={id => {
                                    const selected = data.orgs.find(org => org.id === id);
                                    if (!selected || selected.id === active?.id) return;
                                    void run(async () => {
                                        await profileApi.switchOrganization(selected.personal ? null : selected.id);
                                        useProfileAccess.setState({ identity: { ...data, working_org: selected.id } });
                                        refresh();
                                        setNotice(`Switched to ${organizationLabel(selected)}.`);
                                    }, 'Active organization changed.');
                                }} />
                        </div>
                    )}
                    {inboxScope && <ProfileNotificationButton scope={inboxScope}
                        securityUnread={securityAlerts.alerts?.filter(alert => !alert.read).length ?? 0}
                        onOpen={() => useProfileSection.getState().select('notifications')} />}
                </header>
                {showTabs && <ProfileNavigation />}
                {actionError && <p role="alert" className="rounded-[var(--radius-lg)] border border-[var(--border-color)] p-md text-base">{actionError}</p>}
                {notice && <p role="status" className="text-base text-[var(--accent-color)]">{notice}</p>}
                {error || directory.error ? (
                    <Card className="space-y-md p-5">
                        <p role="alert">Could not load your profile. {error || directory.error}</p>
                        <Button variant="outline" onClick={refresh}>Retry</Button>
                    </Card>
                ) : !data || !directory.data ? <PageSkeleton variant="workspace" label="Loading profile" /> : (
                    <>
                        {section === 'account' && (
                            <><Card>
                                <div className="border-b border-[var(--border-color)] px-lg py-md sm:px-5">
                                    <h2 className="text-lg font-semibold">Account</h2>
                                </div>
                                <dl className="grid min-w-0 grid-cols-1 divide-y divide-[var(--border-color)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                                    <div className="min-w-0 space-y-xs px-lg py-md sm:px-5">
                                        <dt className="text-sm text-[var(--text-secondary)]">Name</dt>
                                        <dd className="break-words text-base font-semibold" dir="auto">{data.user.name || '—'}</dd>
                                    </div>
                                    <div className="min-w-0 space-y-xs px-lg py-md sm:px-5">
                                        <dt className="text-sm text-[var(--text-secondary)]">User ID</dt>
                                        <dd className="break-all font-mono text-base">{data.user.id}</dd>
                                    </div>
                                    <div className="min-w-0 space-y-xs px-lg py-md sm:px-5">
                                        <dt className="text-sm text-[var(--text-secondary)]">Organization role</dt>
                                        <dd>{active?.role ? <Badge variant="outline" className="capitalize">{active.role}</Badge> : '—'}</dd>
                                    </div>
                                </dl>
                            </Card>
                            <div className="flex flex-wrap gap-sm" aria-label="Profile actions" role="group">
                                {active?.role !== 'viewer' && <Button variant="outline" onClick={() => useProfileSection.getState().select('organizations')}>
                                    <Icons.Building2 size={16} /> Manage organizations
                                </Button>}
                                {keyControls && <Button variant="outline" onClick={() => useProfileSection.getState().select('users')}>
                                    <Icons.Users size={16} /> Manage users and keys
                                </Button>}
                                {showTeam && <Button variant="outline" onClick={() => useProfileSection.getState().select('team')}>
                                    <Icons.Users size={16} /> View team access
                                </Button>}
                            </div>
                            {keyControls && <ProfileKeys busy={busy} run={run} />}
                            {owner && !showTeam && <ProfileBackup busy={busy} run={run} />}
                            </>
                        )}
                        {section === 'users' && keyControls && <ProfileUsers busy={busy} run={run} />}
                        {section === 'notifications' && inboxScope && <ProfileNotifications scope={inboxScope} busy={busy} run={run}
                            alerts={securityAlerts.alerts} alertError={securityAlerts.error} refreshAlerts={securityAlerts.refresh} />}
                        {section === 'organizations' && (
                            <>
                                <Organizations key={active?.id} organizations={organizations} activeId={active?.id} busy={busy} run={run}
                                    readOnly={active?.role === 'viewer'} onSaved={message => { setNotice(message); refresh(); }} />
                                {activeOrg && !activeOrg.personal && !showTeam && canManageOrganization(active?.role) &&
                                    <ProfileTeam bootstrap orgId={activeOrg.id} userId={data.user.id} canManage busy={busy} run={run} onChanged={refresh} />}
                            </>
                        )}
                        {section === 'chats' && (active ? (
                            <ProfileChats key={active.id} orgId={active.id} orgName={organizationLabel(active)} userId={data.user.id}
                                isPersonal={active.personal} canManage={canManageOrganization(active.role)} readOnly={active.role === 'viewer'} busy={busy} run={run} onNewChat={onNewChat} />
                        ) : <p>Choose an organization to see chats.</p>)}
                        {section === 'team' && active && showTeam && <>
                            <ProfileTeam key={active.id} orgId={active.id} userId={data.user.id} canManage={canManageOrganization(active.role)}
                                busy={busy} run={run} onChanged={refresh} />
                            {keyControls && <ProfileCompanySignIn busy={busy} run={run} />}
                        </>}
                        {section === 'activity' && active && showTeam &&
                            <ProfileUsage key={active.id} orgId={active.id} owner={owner} busy={busy} run={run} />}
                    </>
                )}
            </div>
        </div>
    );
}

function Organizations({ organizations, activeId, busy, readOnly, run, onSaved }: {
    organizations: ProfileOrganization[];
    activeId?: string;
    busy: boolean;
    readOnly: boolean;
    run: ProfileAction;
    onSaved: (message: string) => void;
}) {
    const active = organizations.find(org => org.id === activeId);
    const [newName, setNewName] = useState('');
    const [name, setName] = useState(active?.name ?? '');
    const [deleting, setDeleting] = useState<ProfileOrganization>();

    return (
        <section className="space-y-lg" aria-label="Organizations">
            <div>
                <h2 className="text-2xl font-bold">Organizations</h2>
                <p className="mt-xs text-base text-[var(--text-secondary)]">New chats use the active organization.</p>
            </div>
            <Card className="divide-y divide-[var(--border-color)]">
                {organizations.map(org => (
                    <div key={org.id} className="flex flex-wrap items-center justify-between gap-sm px-5 py-lg">
                        <div className="flex min-w-0 items-center gap-md">
                            {org.personal ? <Icons.CircleUserRound size={19} /> : <Icons.Building2 size={19} />}
                            <span dir="auto" className="min-w-0 break-words text-base font-medium">{organizationLabel(org)}</span>
                        </div>
                        <div className="flex gap-sm">
                            <Badge variant="outline" className="capitalize">{org.role}</Badge>
                            {org.id === activeId && <Badge tone="accent">Active</Badge>}
                            {org.deleting_after && <Badge variant="outline">Deletion scheduled</Badge>}
                            {!readOnly && !org.personal && !org.deleting_after && canManageOrganization(org.role) &&
                                <Button variant="ghost" size="sm" disabled={busy} onClick={() => setDeleting(org)}>Delete</Button>}
                        </div>
                    </div>
                ))}
            </Card>
            <div className="grid gap-lg lg:grid-cols-2">
                {!readOnly && <Card className="p-5">
                    <h3 className="font-semibold">Create an organization</h3>
                    <form className="mt-md flex flex-wrap gap-sm" onSubmit={event => {
                        event.preventDefault();
                        if (!newName.trim() || busy) return;
                        run(async () => {
                            await profileApi.createOrganization(newName.trim());
                            onSaved('Organization created.');
                        }, 'Organization created.');
                    }}>
                        <Input aria-label="New organization name" placeholder="Organization name" wrapperClassName="min-w-36 flex-1"
                            value={newName} onChange={event => setNewName(event.target.value)} maxLength={200} disabled={busy} required />
                        <Button type="submit" disabled={!newName.trim() || busy}>Create</Button>
                    </form>
                </Card>}
                {!readOnly && active && !active.personal && canManageOrganization(active.role) && (
                    <Card className="p-5">
                        <h3 className="font-semibold">Rename active organization</h3>
                        <form className="mt-md flex flex-wrap gap-sm" onSubmit={event => {
                            event.preventDefault();
                            if (!name.trim() || name.trim() === active.name || busy) return;
                            run(async () => {
                                await profileApi.renameOrganization(active.id, name.trim());
                                onSaved('Organization renamed.');
                            }, 'Organization renamed.');
                        }}>
                            <Input aria-label="Organization name" wrapperClassName="min-w-36 flex-1" value={name} maxLength={200}
                                onChange={event => setName(event.target.value)} disabled={busy} required />
                            <Button type="submit" variant="outline" disabled={!name.trim() || name.trim() === active.name || busy}>Save name</Button>
                        </form>
                    </Card>
                )}
            </div>
            {active && !readOnly && !active.personal && !active.deleting_after && canManageOrganization(active.role) &&
                <ProfileOrganizationSettings organization={active} busy={busy} run={run} onSaved={onSaved} />}
            {deleting && <Dialog open size="sm" tone="danger"
                title="Schedule organization deletion"
                description={`Schedule deletion of ${deleting.name} and its saved sessions?`}
                onClose={() => setDeleting(undefined)}
                actions={[
                    { label: 'Cancel', onClick: () => setDeleting(undefined) },
                    { label: 'Schedule deletion', danger: true, onClick: () => {
                    setDeleting(undefined);
                    run(async () => {
                        const result = await profileApi.deleteOrganization(deleting.id);
                        onSaved(result.deleting_after ? `Deletion scheduled for ${new Date(result.deleting_after).toLocaleString()}.` : 'Deletion scheduled.');
                    }, 'Organization deletion scheduled.');
                } },
                ]} />}
        </section>
    );
}

export function ProfilePage({ onNewChat }: { onNewChat: (orgId: string) => void }) {
    const endpoint = useConnectionStore(state => state.getBaseUrl());
    const protocol = useConnectionStore(state => state.protocol);
    const credential = useProfileAccess(state => state.credentialEpoch);
    return <Profile key={`${protocol}:${endpoint}:${credential}`} onNewChat={onNewChat} engine={`${protocol}:${endpoint}`} />;
}
