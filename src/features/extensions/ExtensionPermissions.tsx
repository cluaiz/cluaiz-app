import type { DeveloperDocument } from '../../extensions/surfaces/document';
import type { ExtensionCapability } from '../../extensions/manifest';
import { ToggleSwitch } from '@cluaiz/ui/choice';

export function ExtensionPermissions({ document: source, grants, onChange, disabled }: {
    document: DeveloperDocument; grants: readonly ExtensionCapability[];
    onChange: (grants: readonly ExtensionCapability[]) => void; disabled?: boolean;
}) {
    return <fieldset disabled={disabled} className="space-y-sm">
        <legend className="text-base font-medium mb-sm">Permissions</legend>
        {source.contract.engine && <p className="text-base">
            Engine groups: {source.contract.engine.groups.join(', ')}. Scopes: {source.contract.engine.scopes.join(', ')}.
            Limits: {source.contract.engine.rate_limits.map(limit => `${limit.max_requests} requests per ${limit.window_seconds}s`).join(', ')}.
        </p>}
        {source.requested.length === 0 && <p className="text-base">No host permissions requested.</p>}
        {source.requested.map(cap => {
            const required = source.contract.capabilities.required.includes(cap);
            return <div key={cap} className="flex items-center justify-between gap-lg text-base">
                <span>{cap}{required ? ' (required)' : ' (optional)'}</span>
                <ToggleSwitch aria-label={cap} active={grants.includes(cap)} disabled={disabled || required}
                    onToggle={() => onChange(grants.includes(cap) ? grants.filter(value => value !== cap) : [...grants, cap])} />
            </div>;
        })}
    </fieldset>;
}
