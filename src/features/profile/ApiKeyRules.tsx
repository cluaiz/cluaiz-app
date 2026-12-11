import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Checkbox } from '../../components/ui/Checkbox';
import type { RateWindow } from '../../api/engine/profile/security.api';

const selectClass = 'rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-3 py-2 text-sm';

export function RateWindowFields({ initial = [], disabled }: { initial?: RateWindow[]; disabled: boolean }) {
    const [rows, setRows] = useState(() => initial.map((window, id) => ({ id, window })));
    return <fieldset className="space-y-2" disabled={disabled}>
        <legend className="text-sm font-medium">Request limits</legend>
        {rows.map(({ id, window }, index) => <div key={id} className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <label className="space-y-1 text-sm">Requests
                <Input name="max_requests" aria-label={`Requests for limit ${index + 1}`} type="number" min={1}
                    step={1} defaultValue={window.max_requests} required />
            </label>
            <label className="space-y-1 text-sm">Window (seconds)
                <Input name="window_seconds" aria-label={`Seconds for limit ${index + 1}`} type="number" min={1}
                    step={1} defaultValue={window.window_seconds} required />
            </label>
            <Button type="button" variant="ghost" onClick={() => setRows(rows.filter(row => row.id !== id))}>Remove limit</Button>
        </div>)}
        <Button type="button" variant="outline" size="sm" onClick={() => setRows([
            ...rows, { id: (rows.at(-1)?.id ?? -1) + 1, window: { max_requests: 60, window_seconds: 60 } },
        ])}>Add request limit</Button>
    </fieldset>;
}

export function readRateWindows(values: FormData): RateWindow[] {
    const seconds = values.getAll('window_seconds');
    return values.getAll('max_requests').map((requests, index) => ({
        max_requests: Number(requests), window_seconds: Number(seconds[index]),
    }));
}

export function ApiKeyRules({ disabled }: { disabled: boolean }) {
    const [expiry, setExpiry] = useState('none');
    const [scopes, setScopes] = useState<string[]>([]);
    return <details className="space-y-3 rounded-lg border border-[var(--border-color)] p-3">
        <summary className="cursor-pointer text-sm font-medium">Expiry and access limits</summary>
        <fieldset disabled={disabled} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">Expiry
                    <select name="expiry" className={selectClass} value={expiry} onChange={event => setExpiry(event.target.value)}>
                        <option value="none">No expiry</option>
                        {[7, 30, 90].map(days => <option key={days} value={days}>{days} days</option>)}
                        <option value="date">Custom date</option>
                    </select>
                </label>
                <label className="grid gap-1 text-sm">Allowed addresses
                    <select name="sources" className={selectClass}><option value="any">Any address</option><option value="loopback">This computer only</option></select>
                </label>
                {expiry === 'date' && <label className="block space-y-1 text-sm">Expiry date (UTC)
                    <Input name="expires_at" placeholder="YYYY-MM-DD" pattern="[0-9]{4}-[0-9]{2}-[0-9]{2}" required />
                </label>}
            </div>
            <fieldset className="space-y-1">
                <legend className="text-sm font-medium">CEP scopes</legend>
                <p className="text-xs text-[var(--text-secondary)]">Leave blank to allow every scope.</p>
                <div className="flex flex-wrap gap-4">
                    {['read', 'write', 'exec', 'admin'].map(scope => <label className="flex items-center gap-2 text-sm" key={scope}>
                        <Checkbox name="scopes" value={scope} checked={scopes.includes(scope)} onChange={event => {
                            const checked = event.target.checked;
                            setScopes(current => checked ? [...current, scope] : current.filter(value => value !== scope));
                        }} />
                        {scope}
                    </label>)}
                </div>
            </fieldset>
            <label className="block space-y-1 text-sm">CEP method groups
                <Input name="groups" placeholder="All groups, or enter names such as models, sessions" />
            </label>
            <RateWindowFields disabled={disabled} />
        </fieldset>
    </details>;
}
