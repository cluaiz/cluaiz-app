import { useState } from 'react';
import { profileApi } from '../../api/engine/profile/profile.api';
import { securityApi, type AuthConfig, type KeyStorage } from '../../api/engine/profile/security.api';
import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { Checkbox } from '@cluaiz/ui/choice';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { Dropdown } from '@cluaiz/ui/select';
import { RateWindowFields, readRateWindows } from '../profile/ApiKeyRules';
import { profileError, useProfileQuery } from '../profile/useProfileQuery';
import { SecurityAccessLog } from './SecurityAccessLog';

/** The Engine owner's rules for all API keys, and who used them. `onSaved`: the rules changed. */
export function ApiSecuritySettings({ onSaved }: { onSaved?: () => void }) {
    const [revision, setRevision] = useState(0);
    const [busy, setBusy] = useState(false);
    const [pending, setPending] = useState<Partial<AuthConfig>>();
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const settings = useProfileQuery(profileApi.authSettings, revision);
    const config = settings.data?.auth;
    async function save(patch: Partial<AuthConfig>) {
        setBusy(true);
        setError('');
        setNotice('');
        try {
            const reply = await securityApi.saveAuth(patch);
            setNotice(reply.note ?? 'Rules saved.');
            setRevision(value => value + 1);
            onSaved?.();
        } catch (reason) {
            setError(profileError(reason));
        } finally {
            setBusy(false);
        }
    }
    return <div className="space-y-lg">
        <Card className="space-y-lg p-5">
            <div>
            <h3 className="font-semibold">Rules for all API keys</h3>
            <p className="text-sm text-[var(--text-secondary)]">They apply at once to every program that connects with a key.</p>
        </div>
            {notice && <p role="status" className="break-all text-base">{notice}</p>}
            {(error || settings.error) && <p role="alert">{error || settings.error}</p>}
            {config ? <form onSubmit={event => {
                event.preventDefault();
                const values = new FormData(event.currentTarget);
                const key_storage = values.get('key_storage') as KeyStorage | null;
                const patch: Partial<AuthConfig> = {};
                for (const key of ['max_api_keys', 'alert_bad_keys_per_minute', 'alert_expiry_days'] as const) {
                    const next = Number(values.get(key));
                    if (values.has(key) && next !== config[key]) patch[key] = next;
                }
                if (key_storage && key_storage !== config.key_storage) patch.key_storage = key_storage;
                const accessLog = values.get('access_log') as AuthConfig['access_log'] | null;
                if (accessLog && accessLog !== config.access_log) patch.access_log = accessLog;
                if (config.app_access !== undefined && values.has('app_access') !== config.app_access) patch.app_access = values.has('app_access');
                if (config.rate_limit) {
                    const { enabled, failed_auth_per_minute, limits } = config.rate_limit;
                    const next = { enabled: values.has('enabled'), failed_auth_per_minute: Number(values.get('failed_auth_per_minute')), limits: readRateWindows(values) };
                    if (next.enabled !== enabled || next.failed_auth_per_minute !== failed_auth_per_minute
                        || JSON.stringify(next.limits) !== JSON.stringify(limits)) patch.rate_limit = next;
                }
                if (!Object.keys(patch).length) return;
                if (patch.key_storage === 'hash' || patch.app_access === false) setPending(patch);
                else void save(patch);
            }}>
                <PolicyFields key={revision} config={config} busy={busy || Boolean(pending)} />
            </form> : !settings.error && <PageSkeleton variant="list" count={5} label="Loading authentication settings" />}
        </Card>
        {config?.key_storage && <SecurityAccessLog />}
        <Dialog open={Boolean(pending)} size="sm" tone="danger"
            title={pending?.key_storage === 'hash' ? 'Keep only hashes of the keys' : 'Disable desktop App access'}
            description={[
                pending?.key_storage === 'hash' && 'Your keys keep working, but nobody can show or copy them again, also not you. The Engine first saves a backup of the settings file with the keys, and says where.',
                pending?.app_access === false && 'The desktop App will lose access to this Engine. To restore access, use the Engine CLI or another authorized client.',
            ].filter(Boolean).join(' ')}
            onClose={() => setPending(undefined)}
            actions={[
                { label: 'Cancel', onClick: () => setPending(undefined) },
                { label: pending?.key_storage === 'hash' ? 'Hash keys' : 'Disable App access', danger: true, onClick: () => {
                if (pending) void save(pending);
                setPending(undefined);
            } },
            ]} />
    </div>;
}


const Hint = ({ children }: { children: string }) => <span className="block text-sm text-[var(--text-secondary)]">{children}</span>;

function PolicyFields({ config, busy }: { config: AuthConfig; busy: boolean }) {
    const [enabled, setEnabled] = useState(config.rate_limit?.enabled ?? false);
    const [appAccess, setAppAccess] = useState(config.app_access ?? false);
    const fields = [
        { key: 'max_api_keys', label: 'Maximum API keys', hint: 'How many keys can exist at the same time.' },
        { key: 'alert_bad_keys_per_minute', label: 'Wrong keys per minute before alert', hint: 'More wrong keys than this from one address in a minute, and you get an alert.' },
        { key: 'alert_expiry_days', label: 'Days before expiry alert', hint: 'You get an alert this many days before a key expires.' },
    ] as const;
    return <fieldset disabled={busy} className="space-y-lg">
        <div className="grid gap-md text-base sm:grid-cols-2">
            {fields.map(({ key, label, hint }) => config[key] !== undefined && <label className="space-y-xs" key={key}>
                {label}<Input name={key} type="number" min={0} step={1} defaultValue={config[key]} required />
                <Hint>{hint}</Hint>
            </label>)}
            {config.key_storage && <label className="grid gap-xs">Key storage
                <Dropdown name="key_storage" aria-label="Key storage" defaultValue={config.key_storage}
                    options={[{ value: 'plain', label: 'Can be shown again' }, { value: 'hash', label: 'Shown once, then only a hash' }]} />
                <Hint>Whether you can show and copy a key again later.</Hint>
            </label>}
            {config.access_log && <label className="grid gap-xs">Access logging
                <Dropdown name="access_log" aria-label="Access logging" defaultValue={config.access_log}
                    options={[{ value: 'off', label: 'Off' }, { value: 'denials', label: 'Refused requests' }, { value: 'all', label: 'All requests' }]} />
                <Hint>What the access log below writes down.</Hint>
            </label>}
        </div>
        {config.app_access !== undefined && <label className="flex items-center gap-sm text-base">
            <Checkbox name="app_access" checked={appAccess} onChange={event => setAppAccess(event.target.checked)} />Let the desktop App connect
        </label>}
        {config.app_access !== undefined && <Hint>Off: the desktop App cannot use this Engine. The cluaiz command, or the App in a browser, can turn it on again.</Hint>}
        {config.rate_limit && <>
            <label className="flex items-center gap-sm text-base">
                <Checkbox name="enabled" checked={enabled} onChange={event => setEnabled(event.target.checked)} />Limit requests and wrong keys
            </label>
            <Hint>For keys without limits of their own. Example: 60 requests in 60 seconds; the next one gets the answer to wait.</Hint>
            <label className="block space-y-xs text-base">Wrong keys allowed per minute
                <Input type="number" min={0} step={1} name="failed_auth_per_minute" defaultValue={config.rate_limit.failed_auth_per_minute} required />
                <Hint>Only while the box above is on. After this many wrong keys from one address, that address waits for the rest of the minute.</Hint>
            </label>
            <RateWindowFields initial={config.rate_limit.limits} disabled={busy} />
        </>}
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save rules'}</Button>
    </fieldset>;
}
