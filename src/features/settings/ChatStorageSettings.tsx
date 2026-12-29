import { useCallback, useState, type ReactNode } from 'react';
import { chatStorageApi, type StorageConfig } from '../../api/engine/chat/chatStorage.api';
import { isEngineOwner, profileApi } from '../../api/engine/profile/profile.api';
import { ApiError } from '../../api/client/errors';
import { Button } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { Checkbox, SelectableCard } from '@cluaiz/ui/choice';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dialog } from '@cluaiz/ui/overlay';
import { Dropdown } from '@cluaiz/ui/select';
import { isNoBin, storageUsageApi, type DeleteMode } from '../../api/engine/storage/storageUsage.api';
import { formatBytes } from '../../utils/formatBytes';
import { useProfileAccess } from '../profile/ProfileAccessState';
import { useProfileQuery } from '../profile/useProfileQuery';
import { AddStorageDatabase } from './AddStorageDatabase';
import { BIN, DeleteDialog, type Deleting } from './DeleteThing';
import { SettingSection } from './SharedComponents';
import { DeleteChoice, StorageUsage } from './StorageUsage';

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

const tabs = [{ id: 'local', label: 'Local storage' }, { id: 'external', label: 'External storage' }, { id: 'database', label: 'Database' }] as const;
type StorageTab = typeof tabs[number]['id'];

function OwnerStorageSettings() {
    const [tab, setTab] = useState<StorageTab>('local');
    const [deleting, setDeleting] = useState<Deleting>();
    const [revision, setRevision] = useState(0);
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
    const [confirmation, setConfirmation] = useState<Confirmation>();
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const config = useProfileQuery(chatStorageApi.config, revision, true);
    const state = useProfileQuery(chatStorageApi.status, revision, true);
    const media = useProfileQuery(chatStorageApi.mediaStatus, revision, true);
    const deleteMode = useProfileQuery(storageUsageApi.deleteMode, revision, true);
    const reload = useCallback(() => setRevision(value => value + 1), []);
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
    const saveMode = async (mode: DeleteMode) => { await storageUsageApi.setDeleteMode(mode); };
    const runDelete = (thing: Deleting, mode?: DeleteMode) => {
        setDeleting(undefined);
        void run(async () => {
            const went = await thing.run(mode).catch(error => {
                if (!isNoBin(error)) throw error;
                setDeleting({ ...thing, noBin: true });
                return null;
            });
            if (went !== null) setNotice({ text: went === 'bin' ? `${thing.name} was moved to the ${BIN}.` : `${thing.name} was deleted permanently.` });
        }, `${thing.name} could not be deleted. Close it first if it is in use.`);
    };
    /** An Engine without the choice deletes permanently */
    const modeOf = (thing: Deleting): DeleteMode => deleteMode.data === 'bin' && !thing.forGood && !thing.noBin ? 'bin' : 'permanent';

    const row = (name: string, role: string, actions?: ReactNode) => <div key={name} className="flex flex-wrap items-center gap-sm px-lg py-md text-base">
        <span className="mr-auto break-all font-medium">{storeLabel(name)}</span>
        <Badge variant="outline">{role}</Badge>
        {actions}
        {name !== computer && <>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run(async () => {
                const result = await chatStorageApi.testStore(name);
                setNotice({ text: result.ok ? 'Connection passed.' : 'Connection failed.', error: !result.ok });
            }, 'Connection failed.')}>Test</Button>
            <Button size="sm" variant="ghost" disabled={busy || name === configuredPrimary || replicas.includes(name) || storage.default.assets === name}
                onClick={() => setConfirmation({ title: 'Remove store', text: `Remove ${name} from Settings? Its saved data stays in the store.`, label: 'Remove store',
                    destructive: true, action: async () => { await chatStorageApi.removeStore(name); setNotice({ text: 'Store removed.' }); },
                })}>Remove</Button>
        </>}
    </div>;
    const connect = (files: boolean) => <AddStorageDatabase key={String(files)} files={files} existing={Object.keys(storage.stores)}
        onSaved={() => { reload(); setNotice({ text: 'Connection passed. Store saved.' }); }} />;
    const cloud = names(storage).filter(name => storage.stores[name]?.kind === 'objects');
    const saveFilesIn = (assets?: string) => void run(async () => { await chatStorageApi.setRule('default', undefined, { ...storage.default, assets }); });

    const local = <>
        <StorageUsage revision={revision} busy={busy} onReload={reload} onDelete={setDeleting} />
        {deleteMode.error ? <p role="alert" className="px-md text-base">Could not read how things are deleted.</p>
            : deleteMode.data !== undefined && <DeleteChoice mode={deleteMode.data} busy={busy} onChange={mode => void run(() => saveMode(mode), 'The choice could not be saved.')} />}
        <SettingSection title="Backup and cleanup">
            <div className="divide-y divide-[var(--border-color)]">
                <div className="flex flex-wrap items-center justify-between gap-md px-lg py-md text-base">
                    <p>Chats, people and settings of this Engine in one file.</p>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(async () => { setNotice({ text: `Backup saved to ${(await profileApi.backup()).path}` }); }, 'The backup could not be made. Check the free space of this Engine.')}>Back up now</Button>
                </div>
                {media.data && <div className="flex flex-wrap items-center justify-between gap-md px-lg py-md text-base">
                    <p>Temporary media · {media.data.file_count} files · {formatBytes(media.data.total_size_bytes)}</p>
                    <Button size="sm" variant="outline" disabled={busy || !media.data.file_count} onClick={() => setConfirmation({
                        title: 'Clear temporary media', text: 'Remove the temporary media cache from this computer?', label: 'Clear cache', destructive: true,
                        action: async () => {
                            const result = await chatStorageApi.clean();
                            setNotice({ text: `Removed ${result.removed_files} temporary files.` });
                        },
                    })}>Clear</Button>
                </div>}
            </div>
        </SettingSection>
    </>;

    const external = <>
        {cloud.length > 0 && <>
            <SettingSection title="Where files are saved">
                <div role="radiogroup" aria-label="Where files are saved" className="grid gap-sm p-lg sm:grid-cols-2">
                    <SelectableCard role="radio" selected={!storage.default.assets} disabled={busy} title={primary === computer ? 'With the chats, on this computer' : `With the chats, in ${primary}`} description="No separate place for files."
                        onClick={() => { if (storage.default.assets) saveFilesIn(undefined); }} />
                    {cloud.map(name => <SelectableCard key={name} role="radio" selected={storage.default.assets === name} disabled={busy || remoteBlocked(name)} title={name} description="S3-compatible storage"
                        onClick={() => { if (storage.default.assets !== name) saveFilesIn(name); }} />)}
                </div>
            </SettingSection>
            <SettingSection title="Connected storage"><div className="divide-y divide-[var(--border-color)]">{cloud.map(name => row(name, storage.default.assets === name ? 'Files' : 'Available'))}</div></SettingSection>
        </>}
        {!cloud.length && <p className="text-base text-[var(--text-secondary)]">Files stay on this computer. Connect S3-compatible storage to keep them somewhere else.</p>}
        {connect(true)}
    </>;

    const database = <>
        <SettingSection title="Where chats are saved">
            {hasLocalOnly(storage) && stores.some(name => remoteBlocked(name)) && <p className="px-lg pt-md text-base text-[var(--text-secondary)]">{localOnlyMessage}</p>}
            <div className="divide-y divide-[var(--border-color)]">
                {stores.map(name => row(name, name === primary ? 'Main' : replicas.includes(name) ? 'Backup copy' : 'Available', name !== configuredPrimary && <>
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
                </>))}
            </div>
        </SettingSection>
        {connect(false)}
        <SettingSection title="Sync">
            <div className="space-y-sm p-lg text-base">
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
    </>;

    return <div className="space-y-lg">
        <Tabs items={tabs} value={tab} onChange={next => { setTab(next); setNotice(undefined); }} aria-label="Storage sections" />
        {notice && <p className="px-md text-base" role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
        {tab === 'local' ? local : tab === 'external' ? external : database}
        {deleting && <DeleteDialog thing={deleting} mode={modeOf(deleting)} onRun={() => runDelete(deleting, deleteMode.data ? modeOf(deleting) : undefined)} onClose={() => setDeleting(undefined)} />}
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
