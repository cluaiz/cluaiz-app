import { useState } from 'react';
import { chatStorageApi, type StorageConfig } from '../../api/engine/chat/chatStorage.api';
import { isEngineOwner, profileApi } from '../../api/engine/profile/profile.api';
import { ApiError } from '../../api/client/errors';
import { Button } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { Checkbox } from '@cluaiz/ui/choice';
import { Dialog } from '@cluaiz/ui/overlay';
import { Dropdown } from '@cluaiz/ui/select';
import { formatBytes } from '../../utils/formatBytes';
import { useProfileAccess } from '../profile/ProfileAccessState';
import { useProfileQuery } from '../profile/useProfileQuery';
import { AddStorageDatabase } from './AddStorageDatabase';
import { SettingSection } from './SharedComponents';

const computer = 'files';
const storeLabel = (name: string) => name === computer ? 'This computer' : name;
const names = (config: StorageConfig) => [computer, ...Object.keys(config.stores).filter(name => name !== computer)];
const sessionStores = (config: StorageConfig) => names(config).filter(name => config.stores[name]?.kind !== 'objects');
const options = (stores: string[]) => stores.map(value => ({ value, label: storeLabel(value) }));
const isLocal = (config: StorageConfig, name: string) => name === computer || config.stores[name]?.kind === 'files' ||
    (config.stores[name]?.kind === 'sql' && config.stores[name]?.url?.toLowerCase().startsWith('sqlite:'));
const hasLocalOnly = (config: StorageConfig) =>
    [config.default, ...Object.values(config.projects), ...Object.values(config.sessions)].some(rule => rule.never_remote);
const localOnlyMessage = 'Bulk copies to remote stores are blocked while a local-only rule exists.';

export function StorageRulePanel({ level, id }: { level: 'project' | 'session'; id: string }) {
    const owner = useProfileAccess(state => isEngineOwner(state.identity?.user.id));
    return owner ? <StorageRuleControl key={`${level}:${id}`} level={level} id={id} /> : null;
}

function StorageRuleControl({ level, id }: { level: 'project' | 'session'; id: string }) {
    const [revision, setRevision] = useState(0);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const { data: config, error } = useProfileQuery(chatStorageApi.config, revision);
    if (error) return <p role="alert">Could not load storage rules.</p>;
    if (!config) return <PageSkeleton variant="list" count={3} label="Loading storage rule" />;
    const saved = config[level === 'project' ? 'projects' : 'sessions'][id] ?? {};
    const update = async (patch: typeof saved) => {
        if (busy) return;
        setBusy(true);
        setMessage('');
        const next = { ...saved, ...patch };
        try {
            await chatStorageApi.setRule(level, id, Object.values(next).some(value => value !== undefined) ? next : null);
            setRevision(value => value + 1);
            setMessage('Storage preference saved.');
        } catch { setMessage('Could not save the storage preference.'); }
        finally { setBusy(false); }
    };

    return <div className="space-y-sm">
        {level === 'project' ? <>
            <p className="text-base font-medium">Save this project's data in</p>
            <Dropdown options={[{ value: 'inherit', label: 'Use default storage' }, ...options(sessionStores(config))]}
                value={saved.primary ?? 'inherit'} disabled={busy}
                onChange={value => void update({ primary: value === 'inherit' ? undefined : value })} />
        </> : <label className="flex items-center gap-sm text-base">
            <Checkbox checked={Boolean(saved.never_remote)} disabled={busy}
                onChange={event => void update({ never_remote: event.target.checked || undefined })} />
            Keep this chat on this computer only
        </label>}
        {level === 'session' && <p className="text-sm text-[var(--text-secondary)]">This changes the storage rule. Copies already made elsewhere stay there.</p>}
        {message && <p role="status" className="text-base">{message}</p>}
    </div>;
}

type Confirmation = { title: string; text: string; label: string; destructive?: boolean; action: () => Promise<void> };

export function ChatStorageSettings() {
    const pending = useProfileAccess(state => state.identityPending);
    const owner = useProfileAccess(state => isEngineOwner(state.identity?.user.id));
    if (pending) return <p role="status">Checking storage access…</p>;
    return owner ? <OwnerStorageSettings /> : <p className="p-lg text-base text-[var(--text-secondary)]">The Engine owner manages storage.</p>;
}

function OwnerStorageSettings() {
    const [revision, setRevision] = useState(0);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
    const [confirmation, setConfirmation] = useState<Confirmation>();
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const config = useProfileQuery(chatStorageApi.config, revision);
    const state = useProfileQuery(chatStorageApi.status, revision);
    const media = useProfileQuery(chatStorageApi.mediaStatus, revision);
    const reload = () => setRevision(value => value + 1);
    const run = async (action: () => Promise<void>, failure = 'The storage operation failed. Check the connection and storage rules.') => {
        if (busy) return;
        setBusy(true); setNotice(undefined);
        try { await action(); reload(); }
        catch (error) {
            const needsChange = error instanceof ApiError && (error.details as { data?: { type?: string } })?.data?.type === 'store_in_use';
            setNotice({ text: needsChange ? 'A storage rule still uses this store. Change that rule before removing it.' : failure, error: true });
        } finally { setBusy(false); }
    };
    if (config.error) return <div className="p-lg space-y-md"><p role="alert">Could not load storage settings.</p><Button onClick={reload}>Retry</Button></div>;
    if (!config.data) return <PageSkeleton variant="list" count={5} label="Loading storage settings" />;
    const storage = config.data;
    const configuredPrimary = storage.default.primary ?? computer;
    const primary = storage.default.never_remote && !isLocal(storage, configuredPrimary) ? computer : configuredPrimary;
    const replicas = storage.default.replicas ?? [];
    const stores = sessionStores(storage);
    const remoteBlocked = (name: string) => hasLocalOnly(storage) && !isLocal(storage, name);
    const guardBulkDestination = async (destination: string) => {
        const latest = await chatStorageApi.config();
        return isLocal(latest, destination) || !hasLocalOnly(latest);
    };
    return <div className="space-y-lg">
        <SettingSection title="Storage and sync">
            <div className="space-y-sm p-md text-base">
                <p>Chats are saved by default in <strong>{storeLabel(primary)}</strong>.</p>
                {storage.default.assets && <p>Files are saved in {storeLabel(storage.default.assets)}.</p>}
                {media.data && <p>Temporary media on this computer · {media.data.file_count} files · {formatBytes(media.data.total_size_bytes)}</p>}
                {state.error ? <p role="alert">Could not load sync status.</p> : !state.data ? <PageSkeleton variant="list" count={3} label="Loading sync status" /> : <>
                    {!state.data.replicas.length && !Object.keys(state.data.outboxes).length && <p>No chat copies waiting to sync.</p>}
                    {state.data.replicas.map(replica => <p key={replica.name}>{storeLabel(replica.name)} · {replica.sessions_behind} chats and {replica.events_behind} events behind
                        {replica.last_error ? ' · Last sync failed' : replica.last_synced ? ` · ${new Date(replica.last_synced).toLocaleString()}` : ''}</p>)}
                    {Object.entries(state.data.outboxes).map(([name, queue]) =>
                        <p key={name}>{storeLabel(name)} · {queue.queued_events} queued events in {queue.queued_sessions} chats</p>)}
                    {state.data.records?.map(record => <p key={record.store}>{storeLabel(record.store)} · {record.sent} records sent{record.last_error ? ' · Last sync failed' : ''}</p>)}
                </>}
                <Button size="sm" disabled={busy} onClick={() => void run(async () => {
                    const status = await chatStorageApi.sync();
                    const failed = status.replicas.some(row => row.last_error) || status.records?.some(row => row.last_error);
                    setNotice({ text: failed ? 'Sync finished with store errors. See sync status.' : 'Sync finished.', error: Boolean(failed) });
                })}>Sync now</Button>
            </div>
        </SettingSection>
        {notice && <p className="px-md text-base" role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
        <SettingSection title="Stores">
            <div className="space-y-md p-md">
                {hasLocalOnly(storage) && stores.some(name => remoteBlocked(name)) &&
                    <p className="text-base text-[var(--text-secondary)]">{localOnlyMessage}</p>}
                {names(storage).map(name => {
                    const objectStore = storage.stores[name]?.kind === 'objects';
                    const role = name === primary ? 'Main' : objectStore && storage.default.assets === name ? 'Files'
                        : replicas.includes(name) ? 'Backup copy' : 'Available';
                    return <div key={name} className="flex flex-wrap items-center gap-sm py-xs text-base">
                        <span className="mr-auto break-all font-medium">{storeLabel(name)}</span>
                        <Badge variant="outline">{role}</Badge>
                        {name !== computer && <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run(async () => {
                            const result = await chatStorageApi.testStore(name);
                            setNotice({ text: result.ok ? 'Connection passed.' : 'Connection failed.', error: !result.ok });
                        }, 'Connection failed.')}>Test connection</Button>}
                        {!objectStore && name !== configuredPrimary && <>
                            <Button size="sm" variant="outline" disabled={busy || remoteBlocked(name)} onClick={() => setConfirmation({
                                title: 'Change main store', text: `Copy and verify existing chats before making ${storeLabel(name)} the main store?`,
                                label: 'Make main', action: async () => {
                                    if (!(await guardBulkDestination(name))) {
                                        setNotice({ text: localOnlyMessage, error: true });
                                        return;
                                    }
                                    await chatStorageApi.switchPrimary(name);
                                    setNotice({ text: `${storeLabel(name)} is now the main store.` });
                                },
                            })}>Make main</Button>
                            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run(async () => {
                                await chatStorageApi.setRule('default', undefined, { ...storage.default,
                                    replicas: replicas.includes(name) ? replicas.filter(item => item !== name) : [...replicas, name],
                                });
                            })}>{replicas.includes(name) ? 'Stop backup copy' : 'Use as backup copy'}</Button>
                        </>}
                        {objectStore && <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(async () => {
                            await chatStorageApi.setRule('default', undefined, { ...storage.default,
                                assets: storage.default.assets === name ? undefined : name });
                        })}>{storage.default.assets === name ? 'Use default for files' : 'Use for files'}</Button>}
                        {name !== computer && <Button size="sm" variant="ghost" disabled={busy || name === configuredPrimary || replicas.includes(name) || storage.default.assets === name}
                            onClick={() => setConfirmation({ title: 'Remove store', text: `Remove ${name} from Settings? Its saved data stays in the store.`, label: 'Remove store',
                                destructive: true, action: async () => { await chatStorageApi.removeStore(name); setNotice({ text: 'Store removed.' }); },
                            })}>Remove</Button>}
                    </div>;
                })}
                <AddStorageDatabase existing={Object.keys(storage.stores)} onSaved={() => { reload(); setNotice({ text: 'Connection passed. Store saved.' }); }} />
            </div>
        </SettingSection>
        <SettingSection title="Backup">
            <div className="flex flex-wrap items-center justify-between gap-md p-md text-base">
                <p>Chats, people and settings of this Engine in one file.</p>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(async () => { setNotice({ text: `Backup saved to ${(await profileApi.backup()).path}` }); }, 'The backup could not be made. Check the free space of this Engine.')}>Back up</Button>
            </div>
        </SettingSection>
        {stores.length > 1 && <SettingSection title="Copy chats between stores">
            <div className="flex flex-wrap gap-sm p-md">
                <Dropdown options={options(stores)} value={from} placeholder="From store" onChange={setFrom} disabled={busy} />
                <Dropdown options={options(stores.filter(name => name !== from))} value={to} placeholder="To store" onChange={setTo} disabled={busy} />
                <Button size="sm" disabled={busy || !stores.includes(from) || !stores.includes(to) || from === to || remoteBlocked(to)}
                    onClick={() => setConfirmation({ title: 'Copy chats', text: `Copy chats from ${storeLabel(from)} to ${storeLabel(to)}?`, label: 'Copy chats',
                        action: async () => {
                            if (!(await guardBulkDestination(to))) {
                                setNotice({ text: localOnlyMessage, error: true });
                                return;
                            }
                            const result = await chatStorageApi.copy(from, to);
                            setNotice({ text: result.failed.length ? `${result.checked} chats verified, ${result.failed.length} failed.` : `${result.checked} chats copied and verified.`,
                                error: Boolean(result.failed.length) });
                        },
                    })}>Copy chats</Button>
            </div>
        </SettingSection>}
        {Boolean(media.data?.file_count) && <Button variant="ghost" disabled={busy} onClick={() => setConfirmation({
            title: 'Clear temporary media', text: 'Remove the temporary media cache from this computer?', label: 'Clear cache', destructive: true,
            action: async () => {
                const result = await chatStorageApi.clean();
                setNotice({ text: `Removed ${result.removed_files} temporary files.` });
            },
        })}>Clear temporary media</Button>}
        {confirmation && <Dialog open size="sm" tone={confirmation.destructive ? 'danger' : 'default'}
            title={confirmation.title}
            description={confirmation.text}
            onClose={() => setConfirmation(undefined)}
            actions={[
                { label: 'Cancel', onClick: () => setConfirmation(undefined) },
                { label: confirmation.label, danger: confirmation.destructive, onClick: () => { setConfirmation(undefined); void run(confirmation.action); } },
            ]} />}
    </div>;
}
