import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Input } from '@cluaiz/ui/input';
import { Checkbox } from '@cluaiz/ui/choice';
import type { RateWindow } from '../../api/engine/profile/security.api';

const selectClass = 'rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-sm text-base';

export function RateWindowFields({ initial = [], disabled }: { initial?: RateWindow[]; disabled: boolean }) {
    const [rows, setRows] = useState(() => initial.map((window, id) => ({ id, window })));
    return <fieldset className="space-y-sm" disabled={disabled}>
        <legend className="text-base font-medium">Request limits</legend>
        {rows.map(({ id, window }, index) => <div key={id} className="grid items-end gap-sm sm:grid-cols-[1fr_1fr_auto]">
            <label className="space-y-xs text-base">Requests
                <Input name="max_requests" aria-label={`Requests for limit ${index + 1}`} type="number" min={1}
                    step={1} defaultValue={window.max_requests} required />
            </label>
            <label className="space-y-xs text-base">Window (seconds)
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
    return <details className="space-y-md rounded-[var(--radius-lg)] border border-[var(--border-color)] p-md">
        <summary className="cursor-pointer text-base font-medium">Expiry and access limits</summary>
        <fieldset disabled={disabled} className="space-y-md">
            <div className="grid gap-md sm:grid-cols-2">
                <label className="grid gap-xs text-base">Expiry
                    <select name="expiry" className={selectClass} value={expiry} onChange={event => setExpiry(event.target.value)}>
                        <option value="none">No expiry</option>
                        {[7, 30, 90].map(days => <option key={days} value={days}>{days} days</option>)}
                        <option value="date">Custom date</option>
                    </select>
                </label>
                <label className="grid gap-xs text-base">Allowed addresses
                    <select name="sources" className={selectClass}><option value="any">Any address</option><option value="loopback">This computer only</option></select>
                </label>
                {expiry === 'date' && <label className="block space-y-xs text-base">Expiry date (UTC)
                    <Input name="expires_at" placeholder="YYYY-MM-DD" pattern="[0-9]{4}-[0-9]{2}-[0-9]{2}" required />
                </label>}
            </div>
            <fieldset className="space-y-xs">
                <legend className="text-base font-medium">CEP scopes</legend>
                <p className="text-sm text-[var(--text-secondary)]">Leave blank to allow every scope.</p>
                <div className="flex flex-wrap gap-lg">
                    {['read', 'write', 'exec', 'admin'].map(scope => <label className="flex items-center gap-sm text-base" key={scope}>
                        <Checkbox name="scopes" value={scope} checked={scopes.includes(scope)} onChange={event => {
                            const checked = event.target.checked;
                            setScopes(current => checked ? [...current, scope] : current.filter(value => value !== scope));
                        }} />
                        {scope}
                    </label>)}
                </div>
            </fieldset>
            <label className="block space-y-xs text-base">CEP method groups
                <Input name="groups" placeholder="All groups, or enter names such as models, sessions" />
            </label>
            <RateWindowFields disabled={disabled} />
        </fieldset>
    </details>;
}
