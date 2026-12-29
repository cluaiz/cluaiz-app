import { useEffect, useState } from 'react';
import { AlertCircle, ChevronRight } from '@cluaiz/ui/icon/lucide';
import { Button } from '@cluaiz/ui/button';
import { SelectableCard } from '@cluaiz/ui/choice';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { chatStorageApi } from '../../api/engine/chat/chatStorage.api';
import { modelsApi } from '../../api/engine/models/models.api';
import { storageUsageApi, type DeleteMode, type DeleteWay, type StorageUsage as Usage, type UsageKind } from '../../api/engine/storage/storageUsage.api';
import { formatBytes } from '../../utils/formatBytes';
import { useModelDownloadStore } from '../extensions/modelDownloadStore';
import { useProfileQuery } from '../profile/useProfileQuery';
import { BIN, type Deleting } from './DeleteThing';
import { SettingSection } from './SharedComponents';

/** `many`: what is counted. `open`: its largest things can be listed. */
const kinds: Record<UsageKind, { label: string; many?: string; text?: string; open?: boolean }> = {
    models: { label: 'Models', many: 'models', open: true },
    downloads: { label: 'Unfinished downloads', many: 'downloads', open: true },
    engine: { label: 'Engine and App', text: 'Needed to run' },
    backups: { label: 'Backups', many: 'backups', open: true },
    chats: { label: 'Chats', many: 'chats', open: true },
    artifacts: { label: 'Artifacts', many: 'items', open: true },
    projects: { label: 'Projects', text: 'Without linked folders', open: true },
    media: { label: 'Temporary media', many: 'files' },
    tools: { label: 'Tools and skills', open: true },
    other: { label: 'Other', text: 'Logs, settings and the rest' },
};
/** Below this part of the disk the page warns */
const LOW = 0.05;
const COUNTING_MS = 2000;

const removers: Partial<Record<UsageKind, Pick<Deleting, 'forGood'> & { run: (id: string, way?: DeleteWay) => Promise<DeleteWay | undefined> }>> = {
    models: { run: async (id, way) => (await modelsApi.deleteModel(id, undefined, way)).went },
    downloads: { forGood: true, run: async id => { await modelsApi.discardDownload(id); return undefined; } },
};

type Row = Omit<Usage['kinds'][number], 'bytes'> & { bytes: number | null };
/** `known`: an Engine that does not count; only what it says of itself is there, with its models as `largest` */
type Counted = Usage & { known?: boolean };

/** The sizes an Engine without `storage.usage` tells anyway: of its models and temporary media. Nothing is estimated. */
async function readUsage(signal: AbortSignal): Promise<Counted> {
    const counted = await storageUsageApi.usage(signal);
    if (counted) return counted;
    const [{ installed }, media] = await Promise.all([modelsApi.getInstalled(signal), chatStorageApi.mediaStatus(signal)]);
    const largest = installed.map(model => ({ id: model.id, name: model.name || model.id, bytes: typeof model.size === 'number' ? model.size : 0 })).sort((a, b) => b.bytes - a.bytes);
    const bytes = largest.reduce((sum, model) => sum + model.bytes, 0);
    return { known: true, disk: null, used_bytes: bytes + media.total_size_bytes, counted_at: '', counting: false, largest,
        kinds: [{ kind: 'models', bytes, count: installed.length }, { kind: 'media', bytes: media.total_size_bytes, count: media.file_count }] };
}

export function StorageUsage({ revision, busy, onReload, onDelete }: {
    revision: number; busy: boolean; onReload: () => void; onDelete: (thing: Deleting) => void;
}) {
    const usage = useProfileQuery(readUsage, revision, true);
    const [open, setOpen] = useState<UsageKind>();
    const counting = usage.data?.counting;
    useEffect(() => {
        if (!counting) return;
        const timer = setTimeout(onReload, COUNTING_MS);
        return () => clearTimeout(timer);
    }, [counting, onReload, usage.data]);

    if (usage.error) return <SettingSection title="Used space"><div className="flex flex-wrap items-center gap-md p-md text-base">
        <p role="alert" className="mr-auto">Could not read the used space.</p><Button size="sm" variant="outline" onClick={onReload}>Retry</Button></div></SettingSection>;
    if (!usage.data) return <PageSkeleton variant="list" count={4} label="Loading used space" />;
    if (usage.data.counted_at === null) return <SettingSection title="Used space"><p role="status" className="p-md text-base">Counting the files…</p></SettingSection>;

    const { used_bytes: used, disk, known, largest } = usage.data;
    const counted = usage.data.kinds.filter(row => (known || row.bytes > 0) && kinds[row.kind]).sort((a, b) => b.bytes - a.bytes);
    const rows: Row[] = !known ? counted : [...counted, ...(Object.keys(kinds) as UsageKind[]).filter(kind => !counted.some(row => row.kind === kind)).map(kind => ({ kind, bytes: null, count: null }))];
    const unfinished = counted.find(row => row.kind === 'downloads');
    const remove = (kind: UsageKind, item: { id: string; name: string; bytes: number }): Deleting | undefined => {
        const remover = removers[kind];
        return remover && { name: item.name, size: formatBytes(item.bytes), forGood: remover.forGood,
            run: async way => { const went = await remover.run(item.id, way); useModelDownloadStore.getState().installedChanged(); return went; } };
    };
    return <>
        <SettingSection title="Used space">
            <div className="space-y-md p-lg text-base">
                <p className="flex flex-wrap items-baseline gap-x-md"><span className="text-3xl font-bold tabular-nums">{formatBytes(used)}</span>
                    <span className="text-[var(--text-secondary)]">{known ? 'in models and temporary media. A newer Engine counts the rest too.' : 'used by Cluaiz'}{disk && ` on disk ${disk.name.replace(/[:\\]+$/, '')}, which holds ${formatBytes(disk.total_bytes)}`}</span></p>
                {disk && <DiskBar used={used} total={disk.total_bytes} free={disk.free_bytes} />}
                {disk && disk.free_bytes < disk.total_bytes * LOW && <div className="flex flex-wrap items-center gap-md rounded-[var(--radius-md)] bg-[var(--status-warning)]/15 p-md">
                    <AlertCircle size={18} aria-hidden="true" className="shrink-0" />
                    <p className="min-w-40 flex-1">Only {formatBytes(disk.free_bytes)} is free.{unfinished && ` Unfinished downloads take ${formatBytes(unfinished.bytes)}.`}</p>
                    {unfinished && open !== 'downloads' && <Button size="sm" variant="outline" onClick={() => setOpen('downloads')}>Show them</Button>}
                </div>}
            </div>
        </SettingSection>
        <SettingSection title="What takes the space">
            <ul className="m-0 list-none divide-y divide-[var(--border-color)] p-0">
                {rows.map(row => {
                    const { label, many, text } = kinds[row.kind], opens = kinds[row.kind].open && row.bytes !== null, shown = opens && open === row.kind;
                    const content = <>
                        <span className="w-44 shrink-0 max-sm:w-auto max-sm:flex-1"><span className="block">{label}</span>
                            {(text || (many && row.count !== null)) && <span className="block text-sm text-[var(--text-secondary)]">{text ?? `${row.count?.toLocaleString()} ${row.count === 1 ? many?.slice(0, -1) : many}`}</span>}</span>
                        <span aria-hidden="true" className="h-[var(--space-2)] min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--bg-tertiary)] max-sm:hidden">
                            <span className="block h-full min-w-[var(--space-1)] rounded-full bg-[var(--accent-color)]" hidden={!row.bytes} style={{ width: `${(row.bytes ?? 0) / used * 100}%` }} /></span>
                        <span className={`shrink-0 text-right tabular-nums ${row.bytes === null ? 'text-[var(--text-secondary)]' : 'w-20 font-semibold'}`}>{row.bytes === null ? 'Not counted yet' : formatBytes(row.bytes)}</span>
                        <ChevronRight size={16} aria-hidden="true" className={`shrink-0 transition-transform ${opens ? '' : 'invisible'} ${shown ? 'rotate-90' : ''}`} />
                    </>;
                    const look = 'flex min-h-14 w-full items-center gap-lg px-lg py-sm text-left text-base';
                    return <li key={row.kind}>
                        {opens ? <Button variant="bare" type="button" data-no-press aria-expanded={shown} onClick={() => setOpen(shown ? undefined : row.kind)} className={`state-layer cursor-pointer ${look}`}>{content}</Button>
                            : <div className={look}>{content}</div>}
                        {shown && <Largest key={row.kind} kind={row.kind} revision={revision} busy={busy} items={known ? largest : undefined} remove={item => remove(row.kind, item)} onDelete={onDelete} />}
                    </li>;
                })}
            </ul>
        </SettingSection>
    </>;
}

function DiskBar({ used, total, free }: { used: number; total: number; free: number }) {
    const parts = [
        { label: 'Cluaiz', bytes: used, color: 'bg-[var(--accent-color)]' },
        { label: 'Other files', bytes: Math.max(0, total - free - used), color: 'bg-[var(--text-muted)]' },
        { label: 'Free', bytes: free, color: 'bg-[var(--bg-tertiary)] ring-1 ring-inset ring-[var(--border-color)]' },
    ];
    return <div className="space-y-sm">
        <div aria-hidden="true" className="flex h-5 gap-0.5 overflow-hidden rounded-[var(--radius-sm)]">
            {parts.map(part => <span key={part.label} className={`min-w-[var(--space-1)] ${part.color}`} style={{ flex: `${part.bytes} 0 0` }} />)}</div>
        <ul className="m-0 flex list-none flex-wrap gap-x-xl gap-y-xs p-0 text-sm">
            {parts.map(part => <li key={part.label} className="flex items-center gap-sm"><span aria-hidden="true" className={`size-2.5 rounded-[var(--radius-sm)] ${part.color}`} />{part.label} {formatBytes(part.bytes)}</li>)}</ul>
    </div>;
}

/** `items`: the list, when it is known already */
function Largest({ kind, revision, busy, items, remove, onDelete }: {
    kind: UsageKind; items?: Usage['largest']; revision: number; busy: boolean; remove: (item: { id: string; name: string; bytes: number }) => Deleting | undefined; onDelete: (thing: Deleting) => void;
}) {
    const [read] = useState(() => (signal: AbortSignal) => items ? Promise.resolve(items) : storageUsageApi.largest(kind, signal));
    const answer = useProfileQuery(read, revision, true), error = answer.error, data = items ?? answer.data;
    if (error) return <p role="alert" className="px-lg pb-md text-base">Could not read the list.</p>;
    if (!data) return <div className="px-lg pb-md"><PageSkeleton variant="list" count={3} label="Loading the largest" /></div>;
    return <ul className="m-0 list-none space-y-xs pb-md pl-2xl pr-lg max-sm:pl-lg">
        {data.map(item => {
            const thing = remove(item);
            return <li key={item.id} className="flex min-h-10 items-center gap-md text-base">
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item.name}</span><span className="shrink-0 tabular-nums">{formatBytes(item.bytes)}</span>
                {thing && <Button size="sm" variant="outline" disabled={busy} aria-label={`Delete ${item.name}`} onClick={() => onDelete(thing)}>Delete</Button>}
            </li>;
        })}
    </ul>;
}

const choices: { mode: DeleteMode; title: string; text: string }[] = [
    { mode: 'bin', title: `Move to ${BIN}`, text: 'It can be put back from there. The space is free after the bin is emptied.' },
    { mode: 'ask', title: 'Ask every time', text: 'A small window asks before each delete.' },
    { mode: 'permanent', title: 'Delete for good', text: 'The space is free at once. It cannot be put back.' },
];

/** `mode` null: an Engine that knows only one way */
export function DeleteChoice({ mode, busy, onChange }: { mode: DeleteMode | null; busy: boolean; onChange: (mode: DeleteMode) => void }) {
    return <SettingSection title="When something is deleted">
        <div className="space-y-md p-lg">
            <div role="radiogroup" aria-label="When something is deleted" className="grid gap-sm sm:grid-cols-3">
                {choices.map(item => <SelectableCard key={item.mode} role="radio" selected={(mode ?? 'permanent') === item.mode} disabled={busy || !mode} title={item.title} description={item.text}
                    onClick={() => { if (mode !== item.mode) onChange(item.mode); }} />)}
            </div>
            <p className="text-sm text-[var(--text-secondary)]">{mode ? `On a server, or for things in a database, there is no ${BIN}. There it is deleted for good.` : 'This Engine always deletes for good, after a question. The choice opens with a newer Engine.'}</p>
        </div>
    </SettingSection>;
}
