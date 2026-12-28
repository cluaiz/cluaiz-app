import { useState } from 'react';
import { profileApi, type CompanySignIn } from '../../api/engine/profile/profile.api';
import type { ApiKeyRule, IssuedKey } from '../../api/engine/profile/security.api';
import { ApiKeyRules, readRateWindows } from './ApiKeyRules';
import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { PageSkeleton, toast } from '@cluaiz/ui/feedback';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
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
    const copy = (key: IssuedKey) => navigator.clipboard.writeText(key.token);
    const revokeText = (name: string) => `Programs that use ${name} are refused at once.`
        + (count === 1 && keys.data?.api_auth_required ? ' It is the last key, and the login stays on: other programs cannot connect until you create a new one. This App keeps its access.' : '');
    return <Card className="space-y-lg p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-xs">
            <h2 className="text-lg font-semibold">API keys</h2>
            {count !== undefined && max !== undefined && <p className="text-sm tabular-nums text-[var(--text-secondary)]">{count} of {max} API keys used</p>}
        </div>
        {error ? <div role="alert"><p>{error}</p><Button variant="outline" onClick={refresh}>Retry</Button></div>
            : count === undefined || max === undefined ? <PageSkeleton variant="list" count={3} label="Loading API keys" /> : <>
                <form className="space-y-md" onSubmit={event => {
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
                    <label className="block min-w-0 space-y-xs text-base">
                        <span>API key name</span>
                        <Input placeholder="Key name" value={name} pattern="[A-Za-z0-9_-]+" maxLength={40}
                            disabled={busy || count >= max} onChange={event => setName(event.target.value)} required />
                    </label>
                    {storage && <ApiKeyRules disabled={busy || count >= max} />}
                    <Button type="submit" disabled={busy || !name.trim() || count >= max}>Create API key</Button>
                </form>
                {count >= max && <p className="text-base">All {max} keys are in use. Revoke one, or raise the maximum in Settings &gt; Security.</p>}
                {count > 0 && <ul className="divide-y divide-[var(--border-color)] border-t border-[var(--border-color)]">
                    {keys.data?.tokens.map(key => <li key={key.name} className="flex flex-wrap items-center justify-between gap-md py-md">
                        <div className="space-y-xs [overflow-wrap:anywhere] text-base">
                            <p className="font-medium">{key.name} {key.hint && <span className="font-mono text-[var(--text-secondary)]">{key.hint}</span>}</p>
                            {storage && <p className="text-sm text-[var(--text-secondary)]">
                                {key.expired ? 'Expired' : key.expires_at ? `Expires ${new Date(key.expires_at).toLocaleString()}` : 'No expiry'}
                                {' · '}{key.last_used_at ? `Last used ${new Date(key.last_used_at).toLocaleString()}` : 'Never used'}
                            </p>}
                            {key.stored === 'hash' && <p className="text-sm text-[var(--text-secondary)]">Kept as a hash, so it cannot be shown again. Rotate gives a new key.</p>}
                            {key.limits?.map(limit => <p key={limit.window_seconds} className="text-sm text-[var(--text-secondary)]">
                                {limit.remaining} of {limit.max_requests} left per {limit.window_seconds} s
                                {' · '}Resets {new Date(limit.reset_at * 1000).toLocaleTimeString()}
                            </p>)}
                        </div>
                        <div className="flex flex-wrap gap-sm">
                            {key.stored === 'plain' && <>
                                <Button variant="outline" size="sm" disabled={busy} onClick={() => run(async () => {
                                    setCopied(undefined);
                                    setIssued({ key: await profileApi.showKey(key.name), revealed: true });
                                })}>Show key</Button>
                                <Button variant="outline" size="sm" disabled={busy} onClick={() => run(async () => {
                                    const full = await profileApi.showKey(key.name);
                                    // The browser refused the clipboard: the key is shown, to copy it by hand
                                    await copy(full).then(() => toast.success(`Key ${key.name} copied`), () => {
                                        setCopied('Could not copy. Select the key and copy it.');
                                        setIssued({ key: full, revealed: true });
                                    });
                                })}>Copy</Button>
                            </>}
                            {storage && <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirm({ name: key.name, rotate: true })}>Rotate</Button>}
                            <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirm({ name: key.name, rotate: false })}>Revoke</Button>
                        </div>
                    </li>)}
                </ul>}
            </>}
        {issued && <Dialog open onClose={() => { setIssued(undefined); setCopied(undefined); }} size="md"
            title={issued.revealed ? 'API key' : 'Copy your new API key'}
            description={issued.revealed ? undefined : 'Copy this key before closing.'}
            footer={copied && <span role="status">{copied}</span>}
            actions={[{ label: 'Copy key', onClick: () => {
                void copy(issued.key).then(() => setCopied('Copied'), () => setCopied('Could not copy. Select the key and copy it.'));
            } }]}>
            <div className="space-y-lg">
                {issued.key.user && <div className="space-y-xs">
                    <p className="text-sm text-[var(--text-secondary)]">User ID</p>
                    <p className="break-all font-mono text-base">{issued.key.user}</p>
                </div>}
                <Input aria-label={issued.revealed ? 'API key' : 'New API key'} value={issued.key.token} readOnly />
            </div>
        </Dialog>}
        {confirm && <Dialog open size="sm" tone="danger"
            title={confirm.rotate ? 'Rotate API key' : 'Revoke API key'}
            description={confirm.rotate ? `Replace the key for ${confirm.name}? The current key stops working immediately.`
                : revokeText(confirm.name)}
            onClose={() => setConfirm(undefined)}
            actions={[
                { label: 'Cancel', onClick: () => setConfirm(undefined) },
                { label: confirm.rotate ? 'Rotate key' : 'Revoke key', danger: true, onClick: () => {
                setConfirm(undefined);
                run(async () => {
                    if (confirm.rotate) {
                        setCopied(undefined);
                        setIssued({ key: await profileApi.rotateKey(confirm.name) });
                    } else await profileApi.revokeKey(confirm.name);
                    refresh();
                }, confirm.rotate ? 'API key rotated.' : 'API key revoked.');
            } },
            ]} />}
    </Card>;
}

export function ProfileUsers({ busy, run }: Actions) {
    const [revision, setRevision] = useState(0);
    const { data, error } = useProfileQuery(profileApi.users, revision);
    const refresh = () => setRevision(value => value + 1);
    return <section aria-label="Users and API keys" className="space-y-lg">
        <div>
            <h2 className="text-2xl font-bold">Users &amp; API keys</h2>
            <p className="mt-xs text-base text-[var(--text-secondary)]">
                Create a named API key to issue a user identity. Use its user ID to grant organization access.
            </p>
        </div>
        <ProfileKeys busy={busy} run={run} onCreated={refresh} />
        <Card className="divide-y divide-[var(--border-color)]">
            <div className="flex items-center justify-between gap-sm px-lg py-md sm:px-5">
                <div>
                    <h3 className="text-lg font-semibold">Known users</h3>
                    <p className="text-sm text-[var(--text-secondary)]">Users are listed after their first connection or when added to an organization.</p>
                </div>
                <Button variant="ghost" size="sm" onClick={refresh}>Refresh</Button>
            </div>
            {error ? <p role="alert" className="px-lg py-md text-base">{error}</p>
                : !data ? <PageSkeleton variant="list" count={4} label="Loading users" />
                    : data.users.map(user => <div key={user.id} className="grid gap-xs px-lg py-md text-base sm:grid-cols-2 sm:px-5">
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
    return <Card className="space-y-lg p-5">
        <h3 className="font-semibold">Company sign-in</h3>
        {error ? <p role="alert">{error}</p> : !config ? <PageSkeleton variant="list" count={3} label="Loading sign-in settings" /> :
            <form className="space-y-md" onSubmit={event => {
                event.preventDefault();
                if (!draft || busy) return;
                run(async () => {
                    await profileApi.saveCompanySignIn(draft);
                    setDraft(undefined);
                    setRevision(value => value + 1);
                }, 'Company sign-in settings saved.');
            }}>
                {fields.map(({ key, label }) => <label key={key} className="block text-base">
                    {label}
                    <Input wrapperClassName="mt-xs" value={config[key] ?? ''} disabled={busy}
                        onChange={event => setDraft({ ...config, [key]: event.target.value })} />
                </label>)}
                <Button type="submit" disabled={!draft || busy}>Save sign-in settings</Button>
            </form>}
    </Card>;
}
