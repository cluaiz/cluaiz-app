import { useState } from 'react';
import { profileApi } from '../../api/engine/profile/profile.api';
import { securityApi, type AuthConfig, type KeyStorage } from '../../api/engine/profile/security.api';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Checkbox } from '../../components/ui/Checkbox';
import { Input } from '../../components/ui/Input';
import { ConfirmationModal } from '../../components/ui/modal/ConfirmationModal';
import { RateWindowFields, readRateWindows } from '../profile/ApiKeyRules';
import { profileError, useProfileQuery } from '../profile/useProfileQuery';
import { SecurityAccessLog } from './SecurityAccessLog';

export function ApiSecuritySettings() {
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
            setNotice(reply.note ?? 'Authentication settings saved.');
            setRevision(value => value + 1);
        } catch (reason) {
            setError(profileError(reason));
        } finally {
            setBusy(false);
        }
    }
    return <div className="space-y-4">
        <Card className="space-y-4 p-5">
            <h3 className="font-semibold">API key policy</h3>
            {notice && <p role="status" className="break-all text-sm">{notice}</p>}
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
            </form> : !settings.error && <p role="status">Loading authentication settings…</p>}
        </Card>
        {config?.key_storage && <SecurityAccessLog />}
        <ConfirmationModal open={Boolean(pending)} title={pending?.key_storage === 'hash' ? 'Hash stored API keys' : 'Disable desktop App access'}
            confirmText={pending?.key_storage === 'hash' ? 'Hash keys' : 'Disable App access'} isDestructive
            message={[
                pending?.key_storage === 'hash' && 'Existing key values cannot be recovered from their hashes. The Engine saves a backup of the original keys and returns its path.',
                pending?.app_access === false && 'The desktop App will lose access to this Engine. To restore access, use the Engine CLI or another authorized client.',
            ].filter(Boolean).join(' ')}
            onCancel={() => setPending(undefined)} onConfirm={() => {
                if (pending) void save(pending);
                setPending(undefined);
            }} />
    </div>;
}

const selectClass = 'rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-3 py-2';

function PolicyFields({ config, busy }: { config: AuthConfig; busy: boolean }) {
    const [enabled, setEnabled] = useState(config.rate_limit?.enabled ?? false);
    const [appAccess, setAppAccess] = useState(config.app_access ?? false);
    const fields = [
        { key: 'max_api_keys', label: 'Maximum API keys' },
        { key: 'alert_bad_keys_per_minute', label: 'Wrong keys per minute before alert' },
        { key: 'alert_expiry_days', label: 'Days before expiry alert' },
    ] as const;
    return <fieldset disabled={busy} className="space-y-4">
        <div className="grid gap-3 text-sm sm:grid-cols-2">
            {fields.map(({ key, label }) => config[key] !== undefined && <label className="space-y-1" key={key}>
                {label}<Input name={key} type="number" min={0} step={1} defaultValue={config[key]} required />
            </label>)}
            {config.key_storage && <label className="grid gap-1">Key storage
                <select name="key_storage" className={selectClass} defaultValue={config.key_storage}>
                    <option value="plain">Plain</option><option value="hash">Hash</option>
                </select>
            </label>}
            {config.access_log && <label className="grid gap-1">Access logging
                <select name="access_log" className={selectClass} defaultValue={config.access_log}>
                    <option value="off">Off</option><option value="denials">Denials</option><option value="all">All requests</option>
                </select>
            </label>}
        </div>
        {config.app_access !== undefined && <label className="flex items-center gap-2 text-sm">
            <Checkbox name="app_access" checked={appAccess} onChange={event => setAppAccess(event.target.checked)} />Allow desktop App access
        </label>}
        {config.rate_limit && <>
            <label className="flex items-center gap-2 text-sm">
                <Checkbox name="enabled" checked={enabled} onChange={event => setEnabled(event.target.checked)} />Enforce default API request limits
            </label>
            <label className="block space-y-1 text-sm">Failed sign-ins allowed per minute
                <Input type="number" min={0} step={1} name="failed_auth_per_minute" defaultValue={config.rate_limit.failed_auth_per_minute} required />
            </label>
            <RateWindowFields initial={config.rate_limit.limits} disabled={busy} />
        </>}
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save API key policy'}</Button>
    </fieldset>;
}
