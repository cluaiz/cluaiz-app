import { useState } from 'react';
import { callCep } from '../../api/client/cep';
import { isEngineOwner } from '../../api/engine/profile/profile.api';
import { Button } from '@cluaiz/ui/button';
import { Card } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { Input } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { isProfileViewer, useProfileAccess } from '../profile/ProfileAccessState';
import { profileError, useProfileQuery } from '../profile/useProfileQuery';

type FieldKind = 'number' | 'boolean' | 'string';
interface FieldSpec { label: string; kind: FieldKind; nullable?: boolean }
export interface ResolvedContractField { path: string; label: string; kind: FieldKind; nullable?: boolean; value: number | boolean | string | null }

const sections = {
    serving: {
        title: 'Chat serving',
        fields: {
            slots: { label: 'Concurrent chat slots', kind: 'number' },
            ctx_per_slot: { label: 'Context tokens per slot', kind: 'number' },
            max_queued: { label: 'Global queue limit', kind: 'number' },
            per_org_max_queued: { label: 'Queue limit per organization', kind: 'number' },
            queue_timeout_seconds: { label: 'Queue timeout (seconds)', kind: 'number' },
        },
    },
    embeddings: {
        title: 'Embedding sources',
        fields: {
            enabled: { label: 'Enable embeddings', kind: 'boolean' },
            model: { label: 'Default embedding model', kind: 'string', nullable: true },
            'sources.note.enabled': { label: 'Index saved notes', kind: 'boolean' },
            'sources.note.model': { label: 'Model for saved notes', kind: 'string', nullable: true },
        },
    },
    ops: {
        title: 'Operations',
        fields: {
            metrics_enabled: { label: 'Expose Prometheus metrics', kind: 'boolean' },
            usage_max_days: { label: 'Usage retention (days)', kind: 'number' },
            backup_dir: { label: 'Backup directory', kind: 'string', nullable: true },
        },
    },
} as const satisfies Record<string, { title: string; fields: Record<string, FieldSpec> }>;

type Section = keyof typeof sections;
type Settings = Record<string, unknown>;
const readSection = (section: Section) => async (signal: AbortSignal) =>
    (await callCep<Record<Section, Settings>>('config.get', { section }, { signal }))[section];
const readers = { serving: readSection('serving'), embeddings: readSection('embeddings'), ops: readSection('ops') };

function readField(settings: Settings, path: string) {
    return path.split('.').reduce<unknown>((value, key) => (value as Settings | undefined)?.[key], settings);
}

/** Resolves typed and nullable contract fields from an Engine `config.get` section payload. */
export function resolveContractFields(section: Section, data: Settings | undefined): ResolvedContractField[] {
    if (!data) return [];
    const entries = Object.entries(sections[section].fields) as [string, FieldSpec][];
    return entries.flatMap<ResolvedContractField>(([path, spec]) => {
        const value = readField(data, path);
        if (spec.kind === 'boolean' && typeof value === 'boolean') return [{ path, ...spec, value }];
        if (spec.kind === 'number' && typeof value === 'number') return [{ path, ...spec, value }];
        if (spec.kind === 'string' && (typeof value === 'string' || (spec.nullable && value === null))) {
            return [{ path, ...spec, value: value as string | null }];
        }
        return [];
    });
}

/** Builds a minimal nested `config.set` patch covering only changed fields, preserving null resets. */
export function buildContractPatch(fields: readonly ResolvedContractField[], getValue: (path: string) => unknown): Settings {
    const patch: Settings = {};
    for (const { path, kind, nullable, value } of fields) {
        const raw = String(getValue(path) ?? '');
        const trimmed = raw.trim();
        const next = kind === 'boolean' ? raw === 'true'
            : kind === 'number' ? Number(raw)
            : nullable && trimmed === '' ? null : trimmed;
        if (next === value) continue;
        const keys = path.split('.');
        const leaf = keys.pop()!;
        const parent = keys.reduce<Settings>((object, key) => (object[key] ??= {}) as Settings, patch);
        parent[leaf] = next;
    }
    return patch;
}

export function EngineContractSettings({ section }: { section: Section }) {
    const owner = useProfileAccess(state => isEngineOwner(state.identity?.user.id) && !isProfileViewer(state.identity));
    return owner ? <SectionEditor section={section} /> : null;
}

function SectionEditor({ section }: { section: Section }) {
    const [revision, setRevision] = useState(0);
    const [status, setStatus] = useState<{ busy?: boolean; error?: string; notice?: string }>({});
    const { data, error } = useProfileQuery(readers[section], revision);
    const definition = sections[section];
    const fields = resolveContractFields(section, data);
    return <Card className="space-y-lg p-5">
        <h3 className="font-semibold">{definition.title}</h3>
        {(status.error || error) && <p role="alert">{status.error || error}</p>}
        {status.notice && <p role="status">{status.notice}</p>}
        {!data && !error && <PageSkeleton variant="list" count={6} label="Loading settings" />}
        {fields.length > 0 && <form key={revision} className="space-y-lg" onSubmit={async event => {
            event.preventDefault();
            if (status.busy) return;
            const values = new FormData(event.currentTarget);
            const patch = buildContractPatch(fields, path => values.get(path));
            if (!Object.keys(patch).length) return;
            setStatus({ busy: true });
            try {
                await callCep('config.set', { section, patch });
                setStatus({ notice: 'Settings saved.' });
                setRevision(value => value + 1);
            } catch (reason) {
                setStatus({ error: profileError(reason) });
            }
        }}>
            <fieldset disabled={status.busy} className="grid gap-md sm:grid-cols-2">
                {fields.map(({ path, label, kind, nullable, value }) => <label key={path} className="grid gap-xs text-base">
                    {label}
                    {kind === 'boolean' ? <Dropdown name={path} aria-label={label} defaultValue={String(value)}
                        options={[{ value: 'true', label: 'On' }, { value: 'false', label: 'Off' }]} /> : <Input name={path} type={kind === 'number' ? 'number' : 'text'} min={0}
                        step={1} required={kind === 'number'} placeholder={nullable ? 'Default (unset)' : undefined} defaultValue={typeof value === 'boolean' ? '' : (value ?? '')} />}
                </label>)}
            </fieldset>
            <Button type="submit" disabled={status.busy}>{status.busy ? 'Saving…' : 'Save settings'}</Button>
        </form>}
    </Card>;
}
