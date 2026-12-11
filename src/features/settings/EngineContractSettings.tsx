import { useState } from 'react';
import { callCep } from '../../api/client/cep';
import { isEngineOwner } from '../../api/engine/profile/profile.api';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { isProfileViewer, useProfileAccess } from '../profile/ProfileAccessState';
import { profileError, useProfileQuery } from '../profile/useProfileQuery';

const sections = {
    serving: {
        title: 'Chat serving',
        fields: { slots: 'Concurrent chat slots', ctx_per_slot: 'Context tokens per slot', max_queued: 'Global queue limit',
            per_org_max_queued: 'Queue limit per organization', queue_timeout_seconds: 'Queue timeout (seconds)' },
    },
    embeddings: {
        title: 'Embedding sources',
        fields: { enabled: 'Enable embeddings', model: 'Default embedding model',
            'sources.note.enabled': 'Index saved notes', 'sources.note.model': 'Model for saved notes' },
    },
    ops: {
        title: 'Operations',
        fields: { metrics_enabled: 'Expose Prometheus metrics', usage_max_days: 'Usage retention (days)', backup_dir: 'Backup directory' },
    },
} as const;

type Section = keyof typeof sections;
type Settings = Record<string, unknown>;
const readSection = (section: Section) => async (signal: AbortSignal) =>
    (await callCep<Record<Section, Settings>>('config.get', { section }, { signal }))[section];
const readers = { serving: readSection('serving'), embeddings: readSection('embeddings'), ops: readSection('ops') };

function readField(settings: Settings, path: string) {
    return path.split('.').reduce<unknown>((value, key) => (value as Settings | undefined)?.[key], settings);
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
    const fields = data ? Object.entries(definition.fields).flatMap(([path, label]) => {
        const value = readField(data, path);
        return typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string' ? [{ path, label, value }] : [];
    }) : [];
    return <Card className="space-y-4 p-5">
        <h3 className="font-semibold">{definition.title}</h3>
        {(status.error || error) && <p role="alert">{status.error || error}</p>}
        {status.notice && <p role="status">{status.notice}</p>}
        {!data && !error && <p role="status">Loading settings…</p>}
        {fields.length > 0 && <form key={revision} className="space-y-4" onSubmit={async event => {
            event.preventDefault();
            if (status.busy) return;
            const values = new FormData(event.currentTarget);
            const patch: Settings = {};
            for (const { path, value } of fields) {
                const raw = String(values.get(path) ?? '');
                const next = typeof value === 'boolean' ? raw === 'true' : typeof value === 'number' ? Number(raw) : raw;
                if (next === value) continue;
                const keys = path.split('.');
                const leaf = keys.pop()!;
                const parent = keys.reduce<Settings>((object, key) => (object[key] ??= {}) as Settings, patch);
                parent[leaf] = next;
            }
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
            <fieldset disabled={status.busy} className="grid gap-3 sm:grid-cols-2">
                {fields.map(({ path, label, value }) => <label key={path} className="grid gap-1 text-sm">
                    {label}
                    {typeof value === 'boolean' ? <select name={path} defaultValue={String(value)}
                        className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] px-3 py-2">
                        <option value="true">On</option><option value="false">Off</option>
                    </select> : <Input name={path} type={typeof value === 'number' ? 'number' : 'text'} min={0}
                        step={1} required={typeof value === 'number'} defaultValue={value} />}
                </label>)}
            </fieldset>
            <Button type="submit" disabled={status.busy}>{status.busy ? 'Saving…' : 'Save settings'}</Button>
        </form>}
    </Card>;
}
