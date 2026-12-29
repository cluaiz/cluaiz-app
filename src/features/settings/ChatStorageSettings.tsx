import { useCallback, useState, type ReactNode } from 'react';
import { Database } from '@cluaiz/ui/icon';
import {
    AlertCircle, Archive, ArrowLeftRight, CheckCircle2, Cloud, Download, Eraser,
    HardDrive, Layers, Lock, Plug, RefreshCw, type LucideIcon,
} from '@cluaiz/ui/icon/lucide';
import { chatStorageApi, type StorageConfig } from '../../api/engine/chat/chatStorage.api';
import { isEngineOwner, profileApi } from '../../api/engine/profile/profile.api';
import { ApiError } from '../../api/client/errors';
import { Button } from '@cluaiz/ui/button';
import { Badge, Card, type BadgeTone } from '@cluaiz/ui/display';
import { EmptyState, PageSkeleton } from '@cluaiz/ui/feedback';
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

function storeKindInfo(config: StorageConfig, name: string): { label: string; icon: LucideIcon | typeof Database } {
    if (name === computer) return { label: 'Local files on this computer', icon: HardDrive };
    const kind = config.stores[name]?.kind;
    if (kind === 'sql') return { label: 'SQL database', icon: Database };
    if (kind === 'document') return { label: 'MongoDB document database', icon: Layers };
    if (kind === 'objects') return { label: 'S3-compatible storage', icon: Cloud };
    if (kind === 'plugin') return { label: 'Storage plugin', icon: Plug };
    return { label: 'Connected store', icon: HardDrive };
}

function roleTone(role: string): { tone: BadgeTone; variant: 'soft' | 'outline'; dot: boolean } {
    if (role === 'Main' || role === 'Files') return { tone: 'accent', variant: 'soft', dot: true };
    if (role === 'Backup copy') return { tone: 'success', variant: 'soft', dot: true };
    return { tone: 'neutral', variant: 'outline', dot: false };
}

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

function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
    return <div className="flex flex-wrap items-center justify-between gap-sm px-lg max-sm:px-sm">
        <h3 className="text-2xs font-black uppercase tracking-[0.3em] text-[var(--text-muted)]">{title}</h3>
        {action}
    </div>;
}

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
    if (config.error) {
        return <Card variant="outlined" padding="lg" className="flex-row flex-wrap items-center gap-md">
            <AlertCircle size={18} aria-hidden="true" className="shrink-0 text-[var(--status-error)]" />
            <p role="alert" className="mr-auto text-base">Could not load storage settings.</p>
            <Button size="sm" variant="outline" onClick={reload}>Retry</Button>
        </Card>;
    }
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

    const row = (name: string, role: string, actions?: ReactNode) => {
        const info = storeKindInfo(storage, name);
        const StoreIcon = info.icon;
        const badge = roleTone(role);
        return <div key={name} className="flex flex-wrap items-center gap-md px-lg py-md text-base">
            <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]">
                <StoreIcon size={16} />
            </span>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-sm">
                    <span className="break-all font-semibold text-[var(--text-primary)]">{storeLabel(name)}</span>
                    <Badge size="sm" tone={badge.tone} variant={badge.variant} dot={badge.dot}>{role}</Badge>
                </div>
                <p className="text-sm text-[var(--text-secondary)]">{info.label}</p>
            </div>
            <div className="flex flex-wrap items-center gap-xs max-sm:w-full max-sm:justify-end max-sm:pt-xs">
                {actions}
                {name !== computer && <>
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run(async () => {
                        const result = await chatStorageApi.testStore(name);
                        setNotice({ text: result.ok ? 'Connection passed.' : 'Connection failed.', error: !result.ok });
                    }, 'Connection failed.')}>Test</Button>
                    <Button size="sm" variant="ghost" disabled={busy || name === configuredPrimary || replicas.includes(name) || storage.default.assets === name}
                        onClick={() => setConfirmation({
                            title: 'Remove store', text: `Remove ${name} from Settings? Its saved data stays in the store.`, label: 'Remove store',
                            destructive: true, action: async () => { await chatStorageApi.removeStore(name); setNotice({ text: 'Store removed.' }); },
                        })}>Remove</Button>
                </>}
            </div>
        </div>;
    };

    const connect = (files: boolean, buttonVariant: 'default' | 'outline' = 'outline') => (
        <AddStorageDatabase key={String(files)} files={files} buttonVariant={buttonVariant} existing={Object.keys(storage.stores)}
            onSaved={() => { reload(); setNotice({ text: 'Connection passed. Store saved.' }); }} />
    );
    const cloud = names(storage).filter(name => storage.stores[name]?.kind === 'objects');
    const saveFilesIn = (assets?: string) => void run(async () => { await chatStorageApi.setRule('default', undefined, { ...storage.default, assets }); });

    const syncHasError = Boolean(state.data?.replicas.some(replica => replica.last_error) || state.data?.records?.some(record => record.last_error));
    const syncEmpty = Boolean(state.data && !state.data.replicas.length && !Object.keys(state.data.outboxes).length && !state.data.records?.length);

    const local = <>
        <StorageUsage revision={revision} busy={busy} onReload={reload} onDelete={setDeleting} />
        {deleteMode.error ? <p role="alert" className="px-md text-base text-[var(--status-error)]">Could not read how things are deleted.</p>
            : deleteMode.data !== undefined && <DeleteChoice mode={deleteMode.data} busy={busy} onChange={mode => void run(() => saveMode(mode), 'The choice could not be saved.')} />}
        <SettingSection title="Backup and cleanup">
            <div className="grid gap-md p-lg sm:grid-cols-2">
                <Card variant="outlined" padding="md" className="justify-between bg-[var(--bg-primary)]/50">
                    <div className="flex items-start gap-md">
                        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]">
                            <Archive size={16} />
                        </span>
                        <div className="min-w-0 space-y-xs">
                            <h4 className="text-base font-semibold text-[var(--text-primary)]">Engine backup</h4>
                            <p className="text-sm text-[var(--text-secondary)]">Chats, people and settings of this Engine in one file.</p>
                        </div>
                    </div>
                    <div className="flex justify-end pt-xs">
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(async () => { setNotice({ text: `Backup saved to ${(await profileApi.backup()).path}` }); }, 'The backup could not be made. Check the free space of this Engine.')}>
                            <Download size={14} aria-hidden="true" />Back up now
                        </Button>
                    </div>
                </Card>
                {media.data && <Card variant="outlined" padding="md" className="justify-between bg-[var(--bg-primary)]/50">
                    <div className="flex items-start gap-md">
                        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]">
                            <Eraser size={16} />
                        </span>
                        <div className="min-w-0 space-y-xs">
                            <h4 className="text-base font-semibold text-[var(--text-primary)]">Temporary media</h4>
                            <p className="text-sm tabular-nums text-[var(--text-secondary)]">Temporary media · {media.data.file_count} files · {formatBytes(media.data.total_size_bytes)}</p>
                        </div>
                    </div>
                    <div className="flex justify-end pt-xs">
                        <Button size="sm" variant="outline" disabled={busy || !media.data.file_count} onClick={() => setConfirmation({
                            title: 'Clear temporary media', text: 'Remove the temporary media cache from this computer?', label: 'Clear cache', destructive: true,
                            action: async () => {
                                const result = await chatStorageApi.clean();
                                setNotice({ text: `Removed ${result.removed_files} temporary files.` });
                            },
                        })}>Clear</Button>
                    </div>
                </Card>}
            </div>
        </SettingSection>
    </>;

    const external = cloud.length > 0 ? <>
        <SettingSection title="Where files are saved">
            <div role="radiogroup" aria-label="Where files are saved" className="grid gap-md p-lg sm:grid-cols-2">
                <SelectableCard role="radio" selected={!storage.default.assets} disabled={busy}
                    icon={<HardDrive size={16} aria-hidden="true" />}
                    title={primary === computer ? 'With the chats, on this computer' : `With the chats, in ${primary}`}
                    description="No separate place for files."
                    className="gap-sm p-lg"
                    onClick={() => { if (storage.default.assets) saveFilesIn(undefined); }} />
                {cloud.map(name => <SelectableCard key={name} role="radio" selected={storage.default.assets === name} disabled={busy || remoteBlocked(name)}
                    icon={<Cloud size={16} aria-hidden="true" />}
                    title={name}
                    description="S3-compatible storage"
                    className="gap-sm p-lg"
                    onClick={() => { if (storage.default.assets !== name) saveFilesIn(name); }} />)}
            </div>
        </SettingSection>
        <div className="space-y-md">
            <SectionHeader title="Connected storage" action={connect(true, 'outline')} />
            <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]/60 divide-y divide-[var(--border-color)]">
                {cloud.map(name => row(name, storage.default.assets === name ? 'Files' : 'Available'))}
            </div>
        </div>
    </> : <>
        <Card variant="outlined" padding="lg">
            <EmptyState
                icon={<span className="flex size-12 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--accent-color)]"><Cloud size={22} /></span>}
                title="Files stay on this computer."
                description="Connect S3-compatible storage to keep uploaded files and attachments outside this computer."
                action={connect(true, 'default')}
            />
        </Card>
        <div className="grid gap-md sm:grid-cols-2">
            <Card variant="plain" padding="md" className="border border-[var(--border-color)] bg-[var(--bg-secondary)]/45">
                <div className="flex items-start gap-md">
                    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]">
                        <Cloud size={16} />
                    </span>
                    <div className="min-w-0 space-y-xs">
                        <h4 className="text-base font-semibold text-[var(--text-primary)]">S3-compatible buckets</h4>
                        <p className="text-sm text-[var(--text-secondary)]">Works with Amazon S3, Cloudflare R2, MinIO, and other S3 endpoints.</p>
                    </div>
                </div>
            </Card>
            <Card variant="plain" padding="md" className="border border-[var(--border-color)] bg-[var(--bg-secondary)]/45">
                <div className="flex items-start gap-md">
                    <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]">
                        <Lock size={16} />
                    </span>
                    <div className="min-w-0 space-y-xs">
                        <h4 className="text-base font-semibold text-[var(--text-primary)]">Respects local-only rules</h4>
                        <p className="text-sm text-[var(--text-secondary)]">Chats marked local-only stay on this computer even when external storage is connected.</p>
                    </div>
                </div>
            </Card>
        </div>
    </>;

    const database = <>
        <div className="space-y-md">
            <SectionHeader title="Where chats are saved" action={connect(false, 'outline')} />
            <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]/60">
                {hasLocalOnly(storage) && stores.some(name => remoteBlocked(name)) && <div className="flex items-start gap-sm border-b border-[var(--border-color)] bg-[var(--bg-primary)]/45 px-lg py-md text-sm text-[var(--text-secondary)]">
                    <Lock size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--text-muted)]" />
                    <p>{localOnlyMessage}</p>
                </div>}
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
                            await chatStorageApi.setRule('default', undefined, {
                                ...storage.default,
                                replicas: replicas.includes(name) ? replicas.filter(item => item !== name) : [...replicas, name],
                            });
                        })}>{replicas.includes(name) ? 'Stop backup copy' : 'Use as backup copy'}</Button>
                    </>))}
                </div>
            </div>
        </div>

        <div className={`grid items-stretch gap-lg ${stores.length > 1 ? 'lg:grid-cols-2' : ''}`}>
            <div className="flex h-full flex-col space-y-md">
                <h3 className="ml-lg text-2xs font-black uppercase tracking-[0.3em] text-[var(--text-muted)] max-sm:ml-sm">Sync</h3>
                <div className="flex flex-1 flex-col justify-between gap-md overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]/60 p-lg text-base">
                    <div className="space-y-md">
                        <div className="flex flex-wrap items-center justify-between gap-sm">
                            <div className="flex items-center gap-sm">
                                <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]">
                                    <RefreshCw size={15} />
                                </span>
                                <span className="font-semibold text-[var(--text-primary)]">Replica sync</span>
                            </div>
                            {state.data && <Badge size="sm" tone={syncHasError ? 'danger' : syncEmpty ? 'success' : 'warning'} variant="soft" dot>
                                {syncHasError ? 'Sync issue' : syncEmpty ? 'Up to date' : 'Pending'}
                            </Badge>}
                        </div>
                        {state.error ? <p role="alert" className="text-sm text-[var(--status-error)]">Could not load sync status.</p>
                            : !state.data ? <PageSkeleton variant="list" count={3} label="Loading sync status" />
                            : <div className="space-y-xs text-sm text-[var(--text-secondary)]">
                                {syncEmpty && <p>No chat copies waiting to sync.</p>}
                                {state.data.replicas.map(replica => <p key={replica.name} className="tabular-nums">
                                    <span className="font-medium text-[var(--text-primary)]">{storeLabel(replica.name)}</span> · {replica.sessions_behind} chats and {replica.events_behind} events behind
                                    {replica.last_error ? ' · Last sync failed' : replica.last_synced ? ` · ${new Date(replica.last_synced).toLocaleString()}` : ''}
                                </p>)}
                                {Object.entries(state.data.outboxes).map(([name, queue]) => <p key={name} className="tabular-nums">
                                    <span className="font-medium text-[var(--text-primary)]">{storeLabel(name)}</span> · {queue.queued_events} queued events in {queue.queued_sessions} chats
                                </p>)}
                                {state.data.records?.map(record => <p key={record.store} className="tabular-nums">
                                    <span className="font-medium text-[var(--text-primary)]">{storeLabel(record.store)}</span> · {record.sent} records sent{record.last_error ? ' · Last sync failed' : ''}
                                </p>)}
                            </div>}
                    </div>
                    <div className="flex justify-end pt-xs">
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(async () => {
                            const status = await chatStorageApi.sync();
                            const failed = status.replicas.some(row => row.last_error) || status.records?.some(row => row.last_error);
                            setNotice({ text: failed ? 'Sync finished with store errors. See sync status.' : 'Sync finished.', error: Boolean(failed) });
                        })}>
                            <RefreshCw size={14} aria-hidden="true" />Sync now
                        </Button>
                    </div>
                </div>
            </div>

            {stores.length > 1 && <div className="flex h-full flex-col space-y-md">
                <h3 className="ml-lg text-2xs font-black uppercase tracking-[0.3em] text-[var(--text-muted)] max-sm:ml-sm">Copy chats between stores</h3>
                <div className="flex flex-1 flex-col justify-between gap-md overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)]/60 p-lg text-base">
                    <div className="space-y-md">
                        <div className="flex items-center gap-sm">
                            <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]">
                                <ArrowLeftRight size={15} />
                            </span>
                            <span className="font-semibold text-[var(--text-primary)]">Manual copy</span>
                        </div>
                        <div className="grid gap-sm sm:grid-cols-2">
                            <Dropdown options={options(stores)} value={from} placeholder="From store" onChange={setFrom} disabled={busy} className="w-full" />
                            <Dropdown options={options(stores.filter(name => name !== from))} value={to} placeholder="To store" onChange={setTo} disabled={busy} className="w-full" />
                        </div>
                    </div>
                    <div className="flex justify-end pt-xs">
                        <Button size="sm" variant="outline" disabled={busy || !stores.includes(from) || !stores.includes(to) || from === to || remoteBlocked(to)}
                            onClick={() => setConfirmation({
                                title: 'Copy chats', text: `Copy chats from ${storeLabel(from)} to ${storeLabel(to)}?`, label: 'Copy chats',
                                action: async () => {
                                    if (!(await guardBulkDestination(to))) {
                                        setNotice({ text: localOnlyMessage, error: true });
                                        return;
                                    }
                                    const result = await chatStorageApi.copy(from, to);
                                    setNotice({
                                        text: result.failed.length ? `${result.checked} chats verified, ${result.failed.length} failed.` : `${result.checked} chats copied and verified.`,
                                        error: Boolean(result.failed.length),
                                    });
                                },
                            })}>Copy chats</Button>
                    </div>
                </div>
            </div>}
        </div>
    </>;

    return <div className="space-y-xl">
        <Tabs items={tabs} value={tab} onChange={next => { setTab(next); setNotice(undefined); }} aria-label="Storage sections" />
        {notice && <div
            role={notice.error ? 'alert' : 'status'}
            className={`flex items-center gap-sm rounded-[var(--radius-md)] border px-lg py-md text-base ${notice.error ? 'border-[var(--status-error)]/40 bg-[var(--status-error)]/10 text-[var(--text-primary)]' : 'border-[var(--status-success)]/40 bg-[var(--status-success)]/10 text-[var(--text-primary)]'}`}
        >
            {notice.error
                ? <AlertCircle size={18} aria-hidden="true" className="shrink-0 text-[var(--status-error)]" />
                : <CheckCircle2 size={18} aria-hidden="true" className="shrink-0 text-[var(--status-success)]" />}
            <span className="min-w-0 [overflow-wrap:anywhere]">{notice.text}</span>
        </div>}
        {tab === 'local' ? local : tab === 'external' ? external : database}
        {deleting && <DeleteDialog thing={deleting} mode={modeOf(deleting)} onRun={() => runDelete(deleting, deleteMode.data ? modeOf(deleting) : undefined)} onClose={() => setDeleting(undefined)} />}
        {confirmation && <Dialog open size="sm" tone={confirmation.destructive ? 'danger' : 'default'}
            title={confirmation.title}
            description={confirmation.text}
            onClose={() => setConfirmation(undefined)}
            actions={[
                { label: 'Cancel', variant: 'ghost', onClick: () => setConfirmation(undefined) },
                { label: confirmation.label, danger: confirmation.destructive, onClick: () => { setConfirmation(undefined); void run(confirmation.action); } },
            ]} />}
    </div>;
}
