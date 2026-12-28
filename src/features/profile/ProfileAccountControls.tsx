import { useState } from 'react';
import { profileApi, type CompanySignIn, type ProfileUser } from '../../api/engine/profile/profile.api';
import type { ApiKeyRule, IssuedKey } from '../../api/engine/profile/security.api';
import { ApiKeyRules, readRateWindows } from './ApiKeyRules';
import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { PageSkeleton, toast } from '@cluaiz/ui/feedback';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { CopyId, Fold } from './ProfileParts';
import { personName, plural } from './profileText';
import { useProfileQuery } from './useProfileQuery';
import type { ProfileAction } from './ProfileNotifications';

type Actions = { busy: boolean; run: ProfileAction };

/** `listFirst`: the keys stand above the form, which opens with a button. `limit`: says what a key is and shows only so many, with `onShowAll` for the rest. */
export function ProfileKeys({ busy, run, onCreated, listFirst = false, limit, onShowAll }: Actions & { onCreated?: () => void; listFirst?: boolean; limit?: number; onShowAll?: () => void }) {
    const [making, setMaking] = useState(!listFirst);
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
    return <Card className={listFirst ? '' : 'space-y-lg p-5'}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-xs">
            <h2 className="text-lg font-semibold">API keys</h2>
            {count !== undefined && max !== undefined && <p className="text-sm tabular-nums text-[var(--text-secondary)]">{count} of {max} API keys used</p>}
        </div>
        {limit !== undefined && <p className="text-sm text-[var(--text-secondary)]">A key lets another program, or another person&apos;s App, use this Engine. Whoever has the key can do what it allows.</p>}
        {error ? <div role="alert"><p>{error}</p><Button variant="outline" onClick={refresh}>Retry</Button></div>
            : count === undefined || max === undefined ? <PageSkeleton variant="list" count={3} label="Loading API keys" /> : <>
                {making && <form className={`space-y-md ${listFirst ? 'order-1 border-t border-[var(--border-color)] pt-lg' : ''}`} onSubmit={event => {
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
                        setMaking(!listFirst);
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
                    {listFirst && <Button type="button" variant="ghost" className="ml-sm" onClick={() => setMaking(false)}>Cancel</Button>}
                </form>}
                {!making && count < max && <Button variant="outline" className="order-1 self-start" onClick={() => setMaking(true)}>New API key</Button>}
                {listFirst && count === 0 && <p className="text-base text-[var(--text-secondary)]">No API keys yet.</p>}
                {count >= max && <p className="text-base">All {max} keys are in use. Revoke one, or raise the maximum in Settings &gt; Security.</p>}
                {count > 0 && <ul className={`divide-y divide-[var(--border-color)] ${listFirst ? '' : 'border-t border-[var(--border-color)]'}`}>
                    {keys.data?.tokens.slice(0, limit).map(key => <li key={key.name} className="flex flex-wrap items-center justify-between gap-md py-md">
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
                {limit !== undefined && count > limit && <Button variant="ghost" size="sm" className="self-start" onClick={onShowAll}>Show all {count} keys</Button>}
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

/** Every user of this Engine, with the ID an organization adds them by */
export function ProfileUsers({ users, onRefresh }: { users: readonly ProfileUser[]; onRefresh: () => void }) {
    return <Fold title="Everyone this Engine knows" description={`${plural(users.length, 'user')} with their IDs. A user appears with the first connection, or when added to an organization.`}>
        <ul className="divide-y divide-[var(--border-color)]">
            {users.map(user => <li key={user.id} className="flex flex-wrap items-center justify-between gap-x-lg gap-y-xs py-sm">
                <span dir="auto" className="min-w-0 text-base font-medium [overflow-wrap:anywhere]">{personName(user.id, users)}</span>
                <CopyId id={user.id} what={`User ID of ${personName(user.id, users)}`} />
            </li>)}
        </ul>
        <Button variant="outline" size="sm" onClick={onRefresh}>Refresh</Button>
    </Fold>;
}

const fields = [
    { key: 'issuer', label: 'Issuer', help: 'The https address of your sign-in provider. Empty turns company sign-in off.' },
    { key: 'audience', label: 'Audience', help: 'The name or ID your provider gave to this Engine.' },
    { key: 'role_claim', label: 'Role claim', help: 'Optional: the field of the sign-in that holds the role of the person.' },
] as const;

export function ProfileCompanySignIn({ busy, run }: Actions) {
    const [revision, setRevision] = useState(0);
    const [draft, setDraft] = useState<CompanySignIn>();
    const { data, error } = useProfileQuery(profileApi.authSettings, revision);
    const config = draft ?? data?.auth.oidc;
    return <Fold title="Company sign-in" description="People use their company account (OpenID Connect) in place of an API key">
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
                {fields.map(({ key, label, help }) => <label key={key} className="block text-base">
                    {label}
                    <Input wrapperClassName="mt-xs" value={config[key] ?? ''} disabled={busy}
                        onChange={event => setDraft({ ...config, [key]: event.target.value })} />
                    <span className="mt-xs block text-sm text-[var(--text-secondary)]">{help}</span>
                </label>)}
                <Button type="submit" disabled={!draft || busy}>Save sign-in settings</Button>
            </form>}
    </Fold>;
}
