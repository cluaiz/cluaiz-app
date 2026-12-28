import { useState } from 'react';
import { profileApi, type CompanySignIn, type ProfileUser } from '../../api/engine/profile/profile.api';
import { profileData } from './profileSource';
import type { ApiKeyEntry as ApiKey, ApiKeyRule, IssuedKey } from '../../api/engine/profile/security.api';
import { ApiKeyRules, readRateWindows } from './ApiKeyRules';
import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { PageSkeleton, toast } from '@cluaiz/ui/feedback';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { CopyId, Fold } from './ProfileParts';
import { personName } from './profileText';
import { useProfileQuery } from './useProfileQuery';
import type { ProfileAction } from './ProfileNotifications';

type Actions = { busy: boolean; run: ProfileAction };

/** The keys of this Engine, what can be done with one, and the dialogs for it */
function useKeys({ busy, run, onCreated }: Actions & { onCreated?: () => void }) {
    const [revision, setRevision] = useState(0);
    const [issued, setIssued] = useState<{ key: IssuedKey; revealed?: boolean }>();
    const [confirm, setConfirm] = useState<{ name: string; replace: boolean }>();
    const [copied, setCopied] = useState<string>();
    const keys = useProfileQuery(profileApi.listKeys, revision, true);
    const settings = useProfileQuery(profileApi.authSettings, revision, true);
    const count = keys.data?.tokens.length;
    const max = settings.data?.auth.max_api_keys;
    const refresh = () => setRevision(value => value + 1);
    const copy = (key: IssuedKey) => navigator.clipboard.writeText(key.token);
    const dialogs = <>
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
            title={confirm.replace ? `Replace the key ${confirm.name}?` : `Remove the key ${confirm.name}?`}
            description={confirm.replace ? 'You get a new key, and the current one stops working at once.'
                : `Programs that use ${confirm.name} are refused at once.`
                    + (count === 1 && keys.data?.api_auth_required ? ' It is the last key, and the login stays on: other programs cannot connect until you create a new one. This App keeps its access.' : '')}
            onClose={() => setConfirm(undefined)}
            actions={[
                { label: 'Cancel', onClick: () => setConfirm(undefined) },
                { label: confirm.replace ? 'Replace key' : 'Remove key', danger: true, onClick: () => {
                    setConfirm(undefined);
                    run(async () => {
                        if (confirm.replace) {
                            setCopied(undefined);
                            setIssued({ key: await profileApi.rotateKey(confirm.name) });
                        } else await profileApi.revokeKey(confirm.name);
                        refresh();
                    }, confirm.replace ? 'API key replaced.' : 'API key removed.');
                } },
            ]} />}
    </>;
    return {
        busy, count, max, dialogs, refresh, error: keys.error || settings.error, list: keys.data?.tokens ?? [],
        full: count !== undefined && max !== undefined && count >= max, storage: keys.data?.key_storage, login: keys.data?.api_auth_required,
        create: (name: string, rules: ApiKeyRule, done: () => void) => run(async () => {
            const key = await profileApi.createKey(name, rules);
            done();
            setCopied(undefined);
            setIssued({ key });
            refresh();
            onCreated?.();
        }, 'API key created.'),
        show: (key: ApiKey) => run(async () => {
            setCopied(undefined);
            setIssued({ key: await profileApi.showKey(key.name), revealed: true });
        }),
        copy: (key: ApiKey) => run(async () => {
            const full = await profileApi.showKey(key.name);
            // The browser refused the clipboard: the key is shown, to copy it by hand
            await copy(full).then(() => toast.success(`Key ${key.name} copied`), () => {
                setCopied('Could not copy. Select the key and copy it.');
                setIssued({ key: full, revealed: true });
            });
        }),
        replace: (key: ApiKey) => setConfirm({ name: key.name, replace: true }),
        remove: (key: ApiKey) => setConfirm({ name: key.name, replace: false }),
    };
}
type Keys = ReturnType<typeof useKeys>;

function KeyForm({ keys, onDone }: { keys: Keys; onDone?: () => void }) {
    const [name, setName] = useState('');
    const off = keys.busy || keys.full;
    return <form className="space-y-md" onSubmit={event => {
        event.preventDefault();
        if (!name.trim() || off) return;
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
        keys.create(name.trim(), rules, () => { setName(''); onDone?.(); });
    }}>
        <label className="block min-w-0 space-y-xs text-base">
            <span>API key name</span>
            <Input placeholder="Key name" title="Letters, numbers, - and _" value={name} pattern="[A-Za-z0-9_-]+" maxLength={40}
                disabled={off} onChange={event => setName(event.target.value)} required />
        </label>
        {keys.storage && <ApiKeyRules disabled={off} />}
        <Button type="submit" disabled={off || !name.trim()}>Create API key</Button>
    </form>;
}

const inUse = (max?: number) => `All ${max} keys are in use. Remove one, or raise the maximum in Settings > Security.`;

/** The key manager of Settings > Security: the form, then every key with its details */
export function ProfileKeys(actions: Actions) {
    const keys = useKeys(actions);
    const { busy, count, max, storage } = keys;
    return <Card className="space-y-lg p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-xs">
            <h2 className="text-lg font-semibold">API keys</h2>
            {count !== undefined && max !== undefined && <p className="text-sm tabular-nums text-[var(--text-secondary)]">{count} of {max} API keys used</p>}
        </div>
        {keys.error ? <div role="alert"><p>{keys.error}</p><Button variant="outline" onClick={keys.refresh}>Retry</Button></div>
            : count === undefined || max === undefined ? <PageSkeleton variant="list" count={3} label="Loading API keys" /> : <>
                <KeyForm keys={keys} />
                {keys.full && <p className="text-base">{inUse(max)}</p>}
                {count > 0 && <ul className="divide-y divide-[var(--border-color)] border-t border-[var(--border-color)]">
                    {keys.list.map(key => <li key={key.name} className="flex flex-wrap items-center justify-between gap-md py-md">
                        <div className="space-y-xs [overflow-wrap:anywhere] text-base">
                            <p className="font-medium">{key.name} {key.hint && <span className="font-mono text-[var(--text-secondary)]">{key.hint}</span>}</p>
                            {storage && <p className="text-sm text-[var(--text-secondary)]">
                                {key.expired ? 'Expired' : key.expires_at ? `Expires ${new Date(key.expires_at).toLocaleString()}` : 'No expiry'}
                                {' · '}{key.last_used_at ? `Last used ${new Date(key.last_used_at).toLocaleString()}` : 'Never used'}
                            </p>}
                            {key.stored === 'hash' && <p className="text-sm text-[var(--text-secondary)]">Kept as a hash, so it cannot be shown again. Replace gives a new key.</p>}
                            {key.limits?.map(limit => <p key={limit.window_seconds} className="text-sm text-[var(--text-secondary)]">
                                {limit.remaining} of {limit.max_requests} left per {limit.window_seconds} s
                                {' · '}Resets {new Date(limit.reset_at * 1000).toLocaleTimeString()}
                            </p>)}
                        </div>
                        <div className="flex flex-wrap gap-sm">
                            {key.stored === 'plain' && <>
                                <Button variant="outline" size="sm" disabled={busy} onClick={() => keys.show(key)}>Show key</Button>
                                <Button variant="outline" size="sm" disabled={busy} onClick={() => keys.copy(key)}>Copy</Button>
                            </>}
                            {storage && <Button variant="outline" size="sm" disabled={busy} onClick={() => keys.replace(key)}>Replace</Button>}
                            <Button variant="outline" size="sm" disabled={busy} onClick={() => keys.remove(key)}>Remove</Button>
                        </div>
                    </li>)}
                </ul>}
            </>}
        {keys.dialogs}
    </Card>;
}

/** Every user of this Engine, with the ID an organization adds them by */
export function ProfileUsers({ users, onRefresh }: { users: readonly ProfileUser[]; onRefresh: () => void }) {
    return <Fold title="Everyone this Engine knows">
        <ul className="divide-y divide-[var(--border-color)]">
            {users.map(user => <li key={user.id} className="flex flex-wrap items-center justify-between gap-x-lg gap-y-xs py-sm">
                <span dir="auto" className="min-w-0 text-base font-medium [overflow-wrap:anywhere]">{personName(user.id, users)}</span>
                <span className="flex min-w-0 items-center gap-sm"><span className="min-w-0 break-all font-mono text-sm">{user.id}</span><CopyId id={user.id} what={`User ID of ${personName(user.id, users)}`} /></span>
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
    const { data, error } = useProfileQuery(profileData.authSettings, revision);
    const config = draft ?? data?.auth.oidc;
    return <Fold title="Company sign-in">
        <p className="text-base text-[var(--text-secondary)]">People use their company account (OpenID Connect) in place of an API key.</p>
        {error ? <p role="alert">{error}</p> : !config ? <PageSkeleton variant="list" count={3} label="Loading sign-in settings" /> :
            <form className="space-y-md" onSubmit={event => {
                event.preventDefault();
                if (!draft || busy) return;
                run(async () => {
                    await profileData.saveCompanySignIn(draft);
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
