import { useEffect, useState } from 'react';
import { chatStorageApi, storeKinds, type StorageConfig, type StorageLevel, type StorageRule, type StoreSpec } from '../../api/engine/chat/chatStorage.api';
import { Button } from '../../components/ui/Button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import { SettingSection } from './SharedComponents';

const control = 'rounded-md border border-[var(--border-color)] bg-[var(--bg-secondary)] p-2 text-sm';
const choices = (config: StorageConfig) => ['files', ...Object.keys(config.stores).filter((name) => name !== 'files')];

function StorePicker({ names, value, onChange, empty }: {
    names: string[]; value?: string; onChange: (value?: string) => void; empty: string;
}) {
    return <select className={control} value={value ?? ''} onChange={(event) => onChange(event.target.value || undefined)}>
        <option value="">{empty}</option>
        {names.map((name) => <option key={name}>{name}</option>)}
    </select>;
}

function StorageRuleForm({ config, level, id, updated }: {
    config: StorageConfig; level: StorageLevel; id?: string; updated: () => Promise<void>;
}) {
    const stored = level === 'default' ? config.default : id ? config[level === 'project' ? 'projects' : 'sessions'][id] : undefined;
    const [rule, setRule] = useState<StorageRule>(stored ?? {});
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const names = choices(config);
    const primary = names.filter((name) => config.stores[name]?.kind !== 'objects');
    const save = async (next: StorageRule | null) => {
        setBusy(true);
        setMessage('');
        try {
            if (level === 'default' && next?.primary && next.primary !== (stored?.primary ?? 'files')) {
                setMessage('Copying chats and checking event counts…');
                await chatStorageApi.switchPrimary(next.primary, (task) => {
                    const progress = task.progress;
                    if (progress) setMessage(`Checking chats: ${progress.done} / ${progress.total ?? '?'}`);
                });
            }
            await chatStorageApi.setRule(level, id, next);
            await updated();
            setRule(next ?? {});
            setMessage('Storage rule saved.');
        } catch { setMessage('Unable to save the storage rule. Check that the selected stores are available.'); }
        finally { setBusy(false); }
    };
    return <fieldset disabled={busy} className="space-y-3 text-sm">
        <label className="flex items-center justify-between gap-3">Primary store
            <StorePicker names={primary} value={rule.primary} empty={level === 'default' ? 'Files (default)' : 'Inherit'}
                onChange={(name) => setRule({ ...rule, primary: level === 'default' ? name ?? 'files' : name })} />
        </label>
        <label className="flex items-center justify-between gap-3">Attachment store
            <StorePicker names={names} value={rule.assets} empty="Inherit" onChange={(assets) => setRule({ ...rule, assets })} />
        </label>
        <div className="space-y-1">
            <p className="font-medium">Replicas</p>
            {primary.filter((name) => name !== rule.primary).map((name) => <label key={name} className="flex gap-2">
                <input type="checkbox" checked={rule.replicas?.includes(name) ?? false} onChange={(event) => setRule({
                    ...rule, replicas: event.target.checked ? [...(rule.replicas ?? []), name] : rule.replicas?.filter((item) => item !== name),
                })} />{name}
            </label>)}
        </div>
        <label className="flex gap-2"><input type="checkbox" checked={rule.never_remote ?? false}
            onChange={(event) => setRule({ ...rule, never_remote: event.target.checked })} />Keep chats on this device</label>
        <div className="flex gap-2">
            <Button size="sm" onClick={() => void save(rule)}>Save rule</Button>
            {level !== 'default' && <Button size="sm" variant="ghost" onClick={() => void save(null)}>Use inherited rule</Button>}
        </div>
        {message && <p role="status">{message}</p>}
    </fieldset>;
}

export function StorageRulePanel({ level, id }: { level: 'project' | 'session'; id: string }) {
    const [config, setConfig] = useState<StorageConfig>();
    const [error, setError] = useState(false);
    const reload = async () => setConfig(await chatStorageApi.config());
    useEffect(() => { void reload().catch(() => setError(true)); }, [id]);
    if (error) return <p role="alert">Unable to load chat storage rules.</p>;
    if (!config) return <p role="status">Loading chat storage rules…</p>;
    return <StorageRuleForm config={config} level={level} id={id} updated={reload} />;
}

function StoreEditor({ editing, onClose, saved }: { editing: { name: string; spec: StoreSpec }; onClose: () => void; saved: () => Promise<void> }) {
    const [name, setName] = useState(editing.name);
    const [spec, setSpec] = useState(editing.spec);
    const [options, setOptions] = useState(JSON.stringify(editing.spec.options ?? {}, null, 2));
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
        <DialogContent>
            <DialogHeader><DialogTitle>{editing.name ? 'Edit store' : 'Add store'}</DialogTitle></DialogHeader>
            <form className="space-y-3" onSubmit={async (event) => {
                event.preventDefault();
                setError('');
                setBusy(true);
                try {
                    const parsed: unknown = JSON.parse(options);
                    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || Object.values(parsed).some((value) => typeof value !== 'string')) {
                        setError('Options must be a JSON object with text values.');
                        return;
                    }
                    await chatStorageApi.saveStore(name.trim(), { ...spec, options: parsed as Record<string, string> });
                    await saved();
                    onClose();
                } catch { setError('Unable to connect to the store or save its settings. Check the connection details.'); }
                finally { setBusy(false); }
            }}>
                <Input aria-label="Store name" placeholder="Store name" required value={name} disabled={Boolean(editing.name)}
                    onChange={(event) => setName(event.target.value)} />
                <label className="flex items-center justify-between gap-3 text-sm">Store type
                    <select className={control} value={spec.kind} onChange={(event) => setSpec({ ...spec, kind: event.target.value as StoreSpec['kind'] })}>
                        {storeKinds.map((kind) => <option key={kind}>{kind}</option>)}
                    </select>
                </label>
                {spec.kind !== 'files' && <Input type="password" aria-label="Connection URL" placeholder="Connection URL"
                    value={spec.url ?? ''} onChange={(event) => setSpec({ ...spec, url: event.target.value || undefined })} />}
                {spec.kind === 'document' && <Input aria-label="Database" placeholder="Database"
                    value={spec.database ?? ''} onChange={(event) => setSpec({ ...spec, database: event.target.value || undefined })} />}
                {spec.kind === 'plugin' && <Input type="password" aria-label="Token" placeholder="Token" autoComplete="new-password"
                    value={spec.token ?? ''} onChange={(event) => setSpec({ ...spec, token: event.target.value || undefined })} />}
                {spec.kind === 'objects' && <label className="block text-sm">Store options (JSON)
                    <textarea className={`${control} block w-full`} rows={4} value={options} onChange={(event) => setOptions(event.target.value)} />
                </label>}
                {error && <p role="alert" className="text-sm">{error}</p>}
                <Button type="submit" disabled={busy}>Save store</Button>
            </form>
        </DialogContent>
    </Dialog>;
}

export function ChatStorageSettings() {
    const [config, setConfig] = useState<StorageConfig>();
    const [status, setStatus] = useState<Awaited<ReturnType<typeof chatStorageApi.status>>>();
    const [editing, setEditing] = useState<{ name: string; spec: StoreSpec }>();
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);
    const reload = async () => {
        setConfig(await chatStorageApi.config());
        try { setStatus(await chatStorageApi.status()); }
        catch { setStatus(undefined); }
    };
    useEffect(() => { void reload().catch(() => setMessage('Unable to load storage settings.')); }, []);
    const run = async (operation: () => Promise<unknown>, success: string) => {
        setBusy(true);
        setMessage('');
        try { await operation(); await reload(); setMessage(success); }
        catch { setMessage('Storage operation failed. Check the connection and whether a rule still uses this store.'); }
        finally { setBusy(false); }
    };
    return <div className="space-y-8 pb-8">
        {message && <p role="status" className="text-sm">{message}</p>}
        {!config ? <Button size="sm" onClick={() => void run(reload, '')}>Reload storage settings</Button> : <>
            <SettingSection title="Chat stores">
                <div className="space-y-2 px-3 py-2">
                    {choices(config).map((name) => <div key={name} className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="flex-1">{name} · {config.stores[name]?.kind ?? 'Built-in files'}</span>
                        <Button variant="ghost" size="sm" disabled={busy} onClick={() => void run(async () => {
                            if (!(await chatStorageApi.testStore(name)).ok) throw new Error('Store unavailable');
                        }, 'Store is responding.')}>Test</Button>
                        {name !== 'files' && <>
                            <Button variant="ghost" size="sm" onClick={() => setEditing({ name, spec: config.stores[name] })}>Edit</Button>
                            <Button variant="ghost" size="sm" disabled={busy} onClick={() => {
                                if (window.confirm(`Remove the store “${name}” from the configuration?`)) {
                                    void run(() => chatStorageApi.removeStore(name), 'Store removed.');
                                }
                            }}>Remove</Button>
                        </>}
                    </div>)}
                    <Button size="sm" onClick={() => setEditing({ name: '', spec: { kind: 'sql' } })}>Add store</Button>
                </div>
            </SettingSection>
            <SettingSection title="Default storage rule">
                <div className="p-3"><StorageRuleForm config={config} level="default" updated={reload} /></div>
            </SettingSection>
            <SettingSection title="Sync status">
                <div className="space-y-2 p-3 text-sm">
                    {status ? <>
                        {status.replicas.map((replica) => <p key={replica.name}>{replica.name} · {replica.sessions_behind} chats and {replica.events_behind} events behind
                            {' · '}{replica.last_synced ? new Date(replica.last_synced).toLocaleString() : 'No sync recorded'}
                            {replica.last_error ? ' · Last sync failed' : ''}</p>)}
                        {Object.entries(status.outboxes).map(([name, queue]) => <p key={name}>{name} · {queue.queued_events} queued events in {queue.queued_sessions} chats</p>)}
                        {!status.replicas.length && !Object.keys(status.outboxes).length && <p>No replica or outbox activity.</p>}
                    </> : <p>Unable to load sync status.</p>}
                    <Button size="sm" disabled={busy} onClick={() => void run(chatStorageApi.sync, 'Sync finished.')}>Sync now</Button>
                </div>
            </SettingSection>
        </>}
        {editing && <StoreEditor editing={editing} onClose={() => setEditing(undefined)} saved={reload} />}
    </div>;
}
