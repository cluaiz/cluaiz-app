import { useState } from 'react';
import { profileApi, type CompanySignIn } from '../../api/engine/profile/profile.api';
import type { ApiKeyRule, IssuedKey } from '../../api/engine/profile/security.api';
import { ApiKeyRules, readRateWindows } from './ApiKeyRules';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/Dialog';
import { ConfirmationModal } from '../../components/ui/modal/ConfirmationModal';
import { useProfileQuery } from './useProfileQuery';
import type { ProfileAction } from './ProfileNotifications';

type Actions = { busy: boolean; run: ProfileAction };

export function ProfileKeys({ busy, run, onCreated }: Actions & { onCreated?: () => void }) {
    const [revision, setRevision] = useState(0);
    const [name, setName] = useState('');
    const [issued, setIssued] = useState<{ key: IssuedKey; revealed?: boolean }>();
    const [confirm, setConfirm] = useState<{ name: string; rotate: boolean }>();
    const [copied, setCopied] = useState<string>();
    const keys = useProfileQuery(profileApi.listKeys, revision);
    const settings = useProfileQuery(profileApi.authSettings, revision);
    const count = keys.data?.tokens.length;
    const max = settings.data?.auth.max_api_keys;
    const storage = keys.data?.key_storage;
    const refresh = () => setRevision(value => value + 1);
    const error = keys.error || settings.error;
    return <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1">
            <h2 className="text-base font-semibold">API keys</h2>
            {count !== undefined && max !== undefined && <p className="text-xs tabular-nums text-[var(--text-secondary)]">{count} of {max} API keys used</p>}
        </div>
        {error ? <div role="alert"><p>{error}</p><Button variant="outline" onClick={refresh}>Retry</Button></div>
            : count === undefined || max === undefined ? <p role="status">Loading API keys…</p> : <>
                <form className="space-y-3" onSubmit={event => {
                    event.preventDefault();
                    if (!name.trim() || busy || count >= max) return;
                    const values = new FormData(event.currentTarget);
                    const rules: ApiKeyRule = {};
                    const expiry = String(values.get('expiry') ?? '');
                    if (expiry === 'date') rules.expires_at = String(values.get('expires_at'));
                    else if (expiry && expiry !== 'none') rules.expires_in_days = Number(expiry);
                    if (values.get('sources') === 'loopback') rules.sources = 'loopback';
                    const scopes = values.getAll('scopes').map(String);
                    const groups = String(values.get('groups') ?? '').split(/[\s,]+/).filter(Boolean);
                    if (scopes.length) rules.scopes = scopes;
                    if (groups.length) rules.groups = groups;
                    const limits = readRateWindows(values);
                    if (limits.length) rules.rate_limits = limits;
                    run(async () => {
                        const key = await profileApi.createKey(name.trim(), rules);
                        setName('');
                        setCopied(undefined);
                        setIssued({ key });
                        refresh();
                        onCreated?.();
                    }, 'API key created.');
                }}>
                    <label className="block min-w-0 space-y-1 text-sm">
                        <span>API key name</span>
                        <Input placeholder="Key name" value={name} pattern="[A-Za-z0-9_-]+" maxLength={40}
                            disabled={busy || count >= max} onChange={event => setName(event.target.value)} required />
                    </label>
                    {storage && <ApiKeyRules disabled={busy || count >= max} />}
                    <Button type="submit" disabled={busy || !name.trim() || count >= max}>Create API key</Button>
                </form>
                {count > 0 && <ul className="divide-y divide-[var(--border-color)] border-t border-[var(--border-color)]">
                    {keys.data?.tokens.map(key => <li key={key.name} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div className="space-y-1 break-all text-sm">
                            <p className="font-medium">{key.name} {key.hint && <span className="font-mono text-[var(--text-secondary)]">{key.hint}</span>}</p>
                            {storage && <p className="text-xs text-[var(--text-secondary)]">
                                {key.expired ? 'Expired' : key.expires_at ? `Expires ${new Date(key.expires_at).toLocaleString()}` : 'No expiry'}
                                {' · '}{key.last_used_at ? `Last used ${new Date(key.last_used_at).toLocaleString()}` : 'Never used'}
                            </p>}
                            {key.limits?.map(limit => <p key={limit.window_seconds} className="text-xs text-[var(--text-secondary)]">
                                {limit.remaining} of {limit.max_requests} left per {limit.window_seconds} s
                                {' · '}Resets {new Date(limit.reset_at * 1000).toLocaleTimeString()}
                            </p>)}
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {storage === 'plain' && key.stored === 'plain' && <Button variant="outline" size="sm" disabled={busy}
                                onClick={() => run(async () => setIssued({ key: await profileApi.showKey(key.name), revealed: true }))}>Show key</Button>}
                            {storage && <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirm({ name: key.name, rotate: true })}>Rotate</Button>}
                            <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirm({ name: key.name, rotate: false })}>Revoke</Button>
                        </div>
                    </li>)}
                </ul>}
            </>}
        {issued && <Dialog open onOpenChange={open => { if (!open) { setIssued(undefined); setCopied(undefined); } }}>
            <DialogContent className="space-y-4 p-5">
                <DialogHeader><DialogTitle>{issued.revealed ? 'API key' : 'Copy your new API key'}</DialogTitle></DialogHeader>
                {!issued.revealed && <p>Copy this key before closing.</p>}
                {issued.key.user && <div className="space-y-1">
                    <p className="text-xs text-[var(--text-secondary)]">User ID</p>
                    <p className="break-all font-mono text-sm">{issued.key.user}</p>
                </div>}
                <Input aria-label={issued.revealed ? 'API key' : 'New API key'} value={issued.key.token} readOnly />
                <Button onClick={() => {
                    void navigator.clipboard.writeText(issued.key.token).then(() => setCopied('Copied'), () => setCopied('Could not copy the key.'));
                }}>Copy key</Button>
                {copied && <span role="status" className="ml-2">{copied}</span>}
            </DialogContent>
        </Dialog>}
        {confirm && <ConfirmationModal open title={confirm.rotate ? 'Rotate API key' : 'Revoke API key'}
            message={confirm.rotate ? `Replace the key for ${confirm.name}? The current key stops working immediately.`
                : count === 1 ? 'Revoking the last key also turns off API key authentication in the Engine.' : `Revoke access for ${confirm.name}?`}
            confirmText={confirm.rotate ? 'Rotate key' : 'Revoke key'} isDestructive onCancel={() => setConfirm(undefined)} onConfirm={() => {
                setConfirm(undefined);
                run(async () => {
                    if (confirm.rotate) {
                        setCopied(undefined);
                        setIssued({ key: await profileApi.rotateKey(confirm.name) });
                    } else await profileApi.revokeKey(confirm.name);
                    refresh();
                }, confirm.rotate ? 'API key rotated.' : 'API key revoked.');
            }} />}
    </Card>;
}

export function ProfileUsers({ busy, run }: Actions) {
    const [revision, setRevision] = useState(0);
    const { data, error } = useProfileQuery(profileApi.users, revision);
    const refresh = () => setRevision(value => value + 1);
    return <section aria-label="Users and API keys" className="space-y-4">
        <div>
            <h2 className="text-xl font-bold">Users &amp; API keys</h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
                Create a named API key to issue a user identity. Use its user ID to grant organization access.
            </p>
        </div>
        <ProfileKeys busy={busy} run={run} onCreated={refresh} />
        <Card className="divide-y divide-[var(--border-color)]">
            <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-5">
                <div>
                    <h3 className="text-base font-semibold">Known users</h3>
                    <p className="text-xs text-[var(--text-secondary)]">Users are listed after their first connection or when added to an organization.</p>
                </div>
                <Button variant="ghost" size="sm" onClick={refresh}>Refresh</Button>
            </div>
            {error ? <p role="alert" className="px-4 py-3 text-sm">{error}</p>
                : !data ? <p role="status" className="px-4 py-3 text-sm">Loading users…</p>
                    : data.users.map(user => <div key={user.id} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-2 sm:px-5">
                        <span dir="auto" className="break-words font-medium">{user.name || user.id}</span>
                        <span className="break-all font-mono text-[var(--text-secondary)]">{user.id}</span>
                    </div>)}
        </Card>
    </section>;
}

const fields = [{ key: 'issuer', label: 'Issuer' }, { key: 'audience', label: 'Audience' }, { key: 'role_claim', label: 'Role claim' }] as const;

export function ProfileCompanySignIn({ busy, run }: Actions) {
    const [revision, setRevision] = useState(0);
    const [draft, setDraft] = useState<CompanySignIn>();
    const { data, error } = useProfileQuery(profileApi.authSettings, revision);
    const config = draft ?? data?.auth.oidc;
    return <Card className="space-y-4 p-5">
        <h3 className="font-semibold">Company sign-in</h3>
        {error ? <p role="alert">{error}</p> : !config ? <p role="status">Loading sign-in settings…</p> :
            <form className="space-y-3" onSubmit={event => {
                event.preventDefault();
                if (!draft || busy) return;
                run(async () => {
                    await profileApi.saveCompanySignIn(draft);
                    setDraft(undefined);
                    setRevision(value => value + 1);
                }, 'Company sign-in settings saved.');
            }}>
                {fields.map(({ key, label }) => <label key={key} className="block text-sm">
                    {label}
                    <Input className="mt-1" value={config[key] ?? ''} disabled={busy}
                        onChange={event => setDraft({ ...config, [key]: event.target.value })} />
                </label>)}
                <Button type="submit" disabled={!draft || busy}>Save sign-in settings</Button>
            </form>}
    </Card>;
}
