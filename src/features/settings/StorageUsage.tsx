import { useEffect, useState, type CSSProperties } from 'react';
import {
    AlertCircle, Archive, Box, ChevronRight, Clock, Cpu, Download, FileCode,
    FileText, Flame, HardDrive, Image, Layers, MessageSquare, Plug, Trash2, type LucideIcon,
} from '@cluaiz/ui/icon/lucide';
import { Button } from '@cluaiz/ui/button';
import { SelectableCard } from '@cluaiz/ui/choice';
import { Badge } from '@cluaiz/ui/display';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { chatStorageApi } from '../../api/engine/chat/chatStorage.api';
import { modelsApi } from '../../api/engine/models/models.api';
import { storageUsageApi, type DeleteMode, type StorageUsage as Usage, type UsageKind } from '../../api/engine/storage/storageUsage.api';
import { formatBytes } from '../../utils/formatBytes';
import { useModelDownloadStore } from '../extensions/modelDownloadStore';
import { useProfileQuery } from '../profile/useProfileQuery';
import { BIN, type Deleting } from './DeleteThing';
import { SettingSection } from './SharedComponents';

interface KindMeta {
    label: string;
    icon: LucideIcon;
    many?: string;
    text?: string;
    open?: boolean;
    swatch: CSSProperties;
}

/** Each kind carries a distinct theme-token colour and pattern so segments stay readable in monochrome themes too. */
const kinds: Record<UsageKind, KindMeta> = {
    models: {
        label: 'Models', icon: Box, many: 'models', open: true,
        swatch: { background: 'var(--accent-color)' },
    },
    downloads: {
        label: 'Unfinished downloads', icon: Download, many: 'downloads', open: true,
        swatch: { background: 'repeating-linear-gradient(-45deg, var(--status-warning) 0 6px, color-mix(in srgb, var(--status-warning) 48%, var(--bg-primary)) 6px 10px)' },
    },
    engine: {
        label: 'Engine and App', icon: Cpu, text: 'Needed to run',
        swatch: { background: 'repeating-linear-gradient(90deg, color-mix(in srgb, var(--accent-color) 62%, var(--bg-primary)) 0 4px, color-mix(in srgb, var(--accent-color) 24%, var(--bg-primary)) 4px 7px)' },
    },
    backups: {
        label: 'Backups', icon: Archive, many: 'backups', open: true,
        swatch: { background: 'repeating-linear-gradient(45deg, var(--status-success) 0 5px, color-mix(in srgb, var(--status-success) 45%, var(--bg-primary)) 5px 9px)' },
    },
    chats: {
        label: 'Chats', icon: MessageSquare, many: 'chats', open: true,
        swatch: {
            backgroundColor: 'var(--status-info)',
            backgroundImage: 'radial-gradient(color-mix(in srgb, var(--bg-primary) 55%, transparent) 1.4px, transparent 1.4px)',
            backgroundSize: '6px 6px',
        },
    },
    artifacts: {
        label: 'Artifacts', icon: FileCode, many: 'items', open: true,
        swatch: { background: 'repeating-linear-gradient(0deg, color-mix(in srgb, var(--status-info) 65%, var(--accent-color)) 0 3px, color-mix(in srgb, var(--status-info) 28%, var(--bg-primary)) 3px 6px)' },
    },
    projects: {
        label: 'Projects', icon: Layers, text: 'Without linked folders', open: true,
        swatch: { background: 'repeating-linear-gradient(135deg, color-mix(in srgb, var(--status-success) 60%, var(--status-info)) 0 3px, color-mix(in srgb, var(--status-success) 25%, var(--bg-primary)) 3px 7px)' },
    },
    media: {
        label: 'Temporary media', icon: Image, many: 'files',
        swatch: { background: 'repeating-linear-gradient(-60deg, color-mix(in srgb, var(--status-warning) 62%, var(--status-error)) 0 3px, color-mix(in srgb, var(--status-error) 28%, var(--bg-primary)) 3px 6px)' },
    },
    tools: {
        label: 'Tools and skills', icon: Plug, open: true,
        swatch: {
            backgroundColor: 'color-mix(in srgb, var(--accent-color) 40%, var(--status-error))',
            backgroundImage: 'radial-gradient(color-mix(in srgb, var(--accent-color) 55%, var(--bg-primary)) 1.5px, transparent 1.5px)',
            backgroundSize: '5px 5px',
        },
    },
    other: {
        label: 'Other', icon: FileText, text: 'Logs, settings and the rest',
        swatch: { background: 'var(--text-secondary)' },
    },
};

const OTHER_FILES_SWATCH: CSSProperties = {
    background: 'repeating-linear-gradient(135deg, color-mix(in srgb, var(--text-muted) 42%, var(--bg-tertiary)) 0 5px, color-mix(in srgb, var(--text-muted) 18%, var(--bg-tertiary)) 5px 10px)',
};

const FREE_SPACE_SWATCH: CSSProperties = {
    background: 'var(--bg-primary)',
    boxShadow: 'inset 0 0 0 1px var(--border-color)',
};

/** Below this part of the disk the page warns */
const LOW = 0.05;
const COUNTING_MS = 2000;

const removers: Partial<Record<UsageKind, Pick<Deleting, 'forGood'> & { run: (id: string, mode?: DeleteMode) => Promise<DeleteMode | undefined> }>> = {
    models: { run: async (id, mode) => (await modelsApi.deleteModel(id, undefined, mode)).went },
    downloads: { forGood: true, run: async id => { await modelsApi.discardDownload(id); return undefined; } },
};

/** `known`: an Engine that does not count; only what it says of itself is there, with its models as `largest` */
type Counted = Usage & { known?: boolean };

interface BarSegment {
    key: string;
    label: string;
    bytes: number;
    swatch: CSSProperties;
    dimmed?: boolean;
}

const segmentStyle = (bytes: number, swatch: CSSProperties, dimmed?: boolean): CSSProperties => ({
    ...swatch,
    flex: `${bytes} 0 0`,
    opacity: dimmed ? 0.35 : 1,
});

const fillStyle = (bytes: number, total: number, swatch: CSSProperties): CSSProperties => ({
    ...swatch,
    width: `${total > 0 ? Math.min(100, Math.max(2, (bytes / total) * 100)) : 0}%`,
});

const formatList = (items: string[]): string => {
    if (items.length <= 1) return items[0] ?? '';
    return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
};

const formatShare = (part: number, whole: number): string => {
    if (whole <= 0 || part <= 0) return '0%';
    const pct = (part / whole) * 100;
    return pct < 1 ? '<1%' : `${Math.round(pct)}%`;
};

/** The sizes an Engine without `storage.usage` tells anyway: of its models and temporary media. Nothing is estimated. */
async function readUsage(signal: AbortSignal): Promise<Counted> {
    const counted = await storageUsageApi.usage(signal);
    if (counted) return counted;
    const [{ installed }, media] = await Promise.all([modelsApi.getInstalled(signal), chatStorageApi.mediaStatus(signal)]);
    const largest = installed.map(model => ({ id: model.id, name: model.name || model.id, bytes: typeof model.size === 'number' ? model.size : 0 })).sort((a, b) => b.bytes - a.bytes);
    const bytes = largest.reduce((sum, model) => sum + model.bytes, 0);
    return {
        known: true, disk: null, used_bytes: bytes + media.total_size_bytes, counted_at: '', counting: false, largest,
        kinds: [{ kind: 'models', bytes, count: installed.length }, { kind: 'media', bytes: media.total_size_bytes, count: media.file_count }],
    };
}

export function StorageUsage({ revision, busy, onReload, onDelete }: {
    revision: number; busy: boolean; onReload: () => void; onDelete: (thing: Deleting) => void;
}) {
    const usage = useProfileQuery(readUsage, revision, true);
    const [open, setOpen] = useState<UsageKind>();
    const [hovered, setHovered] = useState<string>();
    const counting = usage.data?.counting;
    useEffect(() => {
        if (!counting) return;
        const timer = setTimeout(onReload, COUNTING_MS);
        return () => clearTimeout(timer);
    }, [counting, onReload, usage.data]);

    if (usage.error) {
        return <SettingSection title="Used space">
            <div className="flex flex-wrap items-center gap-md p-lg text-base">
                <AlertCircle size={18} aria-hidden="true" className="shrink-0 text-[var(--status-error)]" />
                <p role="alert" className="mr-auto">Could not read the used space.</p>
                <Button size="sm" variant="outline" onClick={onReload}>Retry</Button>
            </div>
        </SettingSection>;
    }
    if (!usage.data) return <PageSkeleton variant="list" count={4} label="Loading used space" />;
    if (usage.data.counted_at === null) {
        return <SettingSection title="Used space">
            <div className="flex items-center gap-md p-lg text-base text-[var(--text-secondary)]">
                <Clock size={18} aria-hidden="true" className="shrink-0 animate-pulse text-[var(--accent-color)]" />
                <p role="status">Counting the files…</p>
            </div>
        </SettingSection>;
    }

    const { used_bytes: used, disk, known, largest } = usage.data;
    const counted = usage.data.kinds.filter(row => (known || row.bytes > 0) && kinds[row.kind]).sort((a, b) => b.bytes - a.bytes);
    const uncounted = known
        ? (Object.keys(kinds) as UsageKind[]).filter(kind => !counted.some(row => row.kind === kind)).map(kind => kinds[kind].label)
        : [];
    const unfinished = counted.find(row => row.kind === 'downloads');
    const diskName = disk?.name.replace(/[:\\]+$/, '');
    const otherFiles = disk ? Math.max(0, disk.total_bytes - disk.free_bytes - used) : 0;
    const lowSpace = Boolean(disk && disk.free_bytes < disk.total_bytes * LOW);

    const segments: BarSegment[] = counted
        .filter(row => row.bytes > 0)
        .map(row => ({ key: row.kind, label: kinds[row.kind].label, bytes: row.bytes, swatch: kinds[row.kind].swatch }));
    if (disk) {
        if (otherFiles > 0) segments.push({ key: 'other-files', label: 'Other files', bytes: otherFiles, swatch: OTHER_FILES_SWATCH });
        if (disk.free_bytes > 0) segments.push({ key: 'free', label: 'Free', bytes: disk.free_bytes, swatch: FREE_SPACE_SWATCH });
    }

    const remove = (kind: UsageKind, item: { id: string; name: string; bytes: number }): Deleting | undefined => {
        const remover = removers[kind];
        return remover && {
            name: item.name, size: formatBytes(item.bytes), forGood: remover.forGood,
            run: async mode => { const went = await remover.run(item.id, mode); useModelDownloadStore.getState().installedChanged(); return went; },
        };
    };

    return <>
        <SettingSection title="Used space">
            <div className="space-y-lg p-xl max-sm:p-lg text-base">
                <div className="flex flex-wrap items-end justify-between gap-lg">
                    <div className="min-w-0 space-y-xs">
                        <div className="flex flex-wrap items-center gap-sm">
                            <span className="text-4xl max-sm:text-3xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">{formatBytes(used)}</span>
                            {disk && diskName && <Badge variant="soft" tone="neutral" icon={<HardDrive size={12} />}>Disk {diskName}</Badge>}
                            {disk && used > 0 && <Badge variant="outline" tone={lowSpace ? 'warning' : 'neutral'}>{formatShare(used, disk.total_bytes)} of disk</Badge>}
                            {known && <Badge variant="soft" tone="neutral">{counted.length} of {Object.keys(kinds).length} kinds counted</Badge>}
                        </div>
                        <p className="text-sm text-[var(--text-secondary)]">
                            {known ? 'in models and temporary media. A newer Engine counts the rest too.' : 'used by Cluaiz'}
                            {disk && ` on disk ${diskName}, which holds ${formatBytes(disk.total_bytes)}`}
                        </p>
                    </div>
                    {disk && <div className="flex flex-wrap gap-sm max-sm:w-full">
                        <div className="min-w-28 max-sm:flex-1 rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-primary)]/70 px-md py-sm">
                            <span className="flex items-center gap-xs text-xs text-[var(--text-muted)]">
                                <span aria-hidden="true" className="size-2 shrink-0 rounded-[var(--radius-sm)] border border-[var(--border-color)]" style={OTHER_FILES_SWATCH} />
                                Other files
                            </span>
                            <span className="mt-0.5 block text-lg font-semibold tabular-nums text-[var(--text-primary)]">{formatBytes(otherFiles)}</span>
                        </div>
                        <div className={`min-w-28 max-sm:flex-1 rounded-[var(--radius-md)] border px-md py-sm ${lowSpace ? 'border-[var(--status-warning)]/50 bg-[var(--status-warning)]/10' : 'border-[var(--border-color)] bg-[var(--bg-primary)]/70'}`}>
                            <span className="flex items-center gap-xs text-xs text-[var(--text-muted)]">
                                <span aria-hidden="true" className="size-2 shrink-0 rounded-[var(--radius-sm)] border border-[var(--border-color)]" style={FREE_SPACE_SWATCH} />
                                Free
                            </span>
                            <span className="mt-0.5 block text-lg font-semibold tabular-nums text-[var(--text-primary)]">{formatBytes(disk.free_bytes)}</span>
                        </div>
                    </div>}
                </div>

                {segments.length > 0 && <StorageBar segments={segments} hovered={hovered} onHover={setHovered} />}

                {lowSpace && disk && <div className="flex flex-wrap items-center gap-md rounded-[var(--radius-md)] border border-[var(--status-warning)]/40 bg-[var(--status-warning)]/12 px-md py-sm">
                    <AlertCircle size={18} aria-hidden="true" className="shrink-0 text-[var(--status-warning)]" />
                    <p className="min-w-40 flex-1 text-base text-[var(--text-primary)]">
                        Only {formatBytes(disk.free_bytes)} is free.{unfinished && ` Unfinished downloads take ${formatBytes(unfinished.bytes)}.`}
                    </p>
                    {unfinished && open !== 'downloads' && <Button size="sm" variant="outline" onClick={() => setOpen('downloads')}>Show them</Button>}
                </div>}
            </div>
        </SettingSection>

        <SettingSection title="What takes the space">
            <ul className="m-0 list-none divide-y divide-[var(--border-color)] p-0">
                {counted.map(row => {
                    const { label, icon: Icon, many, text, swatch } = kinds[row.kind];
                    const opens = Boolean(kinds[row.kind].open);
                    const shown = opens && open === row.kind;
                    const subtitle = text ?? (many && row.count !== null ? `${row.count.toLocaleString()} ${row.count === 1 ? many.slice(0, -1) : many}` : undefined);
                    const content = <>
                        <span aria-hidden="true" className="relative flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]">
                            <Icon size={16} />
                            <span className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-[var(--radius-full)] border border-[var(--bg-primary)]" style={swatch} />
                        </span>
                        <span className="min-w-0 flex-1 sm:w-52 sm:flex-none">
                            <span className="block font-semibold text-[var(--text-primary)]">{label}</span>
                            {subtitle && <span className="block text-sm text-[var(--text-secondary)]">{subtitle}</span>}
                        </span>
                        <span aria-hidden="true" className="hidden h-2 min-w-0 flex-1 overflow-hidden rounded-[var(--radius-full)] border border-[var(--border-color)]/50 bg-[var(--bg-tertiary)] sm:block">
                            {row.bytes > 0 && <span className="block h-full rounded-[var(--radius-full)]" style={fillStyle(row.bytes, used, swatch)} />}
                        </span>
                        <span className="w-20 shrink-0 text-right tabular-nums max-sm:w-auto">
                            <span className="block font-semibold text-[var(--text-primary)]">{formatBytes(row.bytes)}</span>
                            {used > 0 && row.bytes > 0 && <span className="hidden text-xs text-[var(--text-muted)] sm:block">{formatShare(row.bytes, used)}</span>}
                        </span>
                        <ChevronRight size={16} aria-hidden="true" className={`shrink-0 text-[var(--text-muted)] transition-transform duration-fast ${opens ? '' : 'invisible'} ${shown ? 'rotate-90 text-[var(--text-primary)]' : ''}`} />
                    </>;
                    const look = 'flex min-h-16 w-full items-center gap-md px-lg py-sm text-left text-base';
                    return <li key={row.kind} onMouseEnter={() => setHovered(row.kind)} onMouseLeave={() => setHovered(undefined)}>
                        {opens
                            ? <Button variant="bare" type="button" data-no-press aria-expanded={shown} onClick={() => setOpen(shown ? undefined : row.kind)} className={`state-layer cursor-pointer ${look}`}>{content}</Button>
                            : <div className={look}>{content}</div>}
                        {shown && <Largest key={row.kind} kind={row.kind} revision={revision} busy={busy} items={known ? largest : undefined} remove={item => remove(row.kind, item)} onDelete={onDelete} />}
                    </li>;
                })}
            </ul>
            {uncounted.length > 0 && <div className="flex items-start gap-sm border-t border-[var(--border-color)] bg-[var(--bg-primary)]/40 px-lg py-md text-sm text-[var(--text-secondary)]">
                <Clock size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--text-muted)]" />
                <p className="min-w-0">Not counted yet on this Engine: {formatList(uncounted)}.</p>
            </div>}
        </SettingSection>
    </>;
}

function StorageBar({ segments, hovered, onHover }: {
    segments: BarSegment[];
    hovered?: string;
    onHover: (key?: string) => void;
}) {
    return <div className="space-y-md">
        <div
            aria-hidden="true"
            className="flex h-6 w-full gap-0.5 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)] p-0.5"
        >
            {segments.map(part => (
                <span
                    key={part.key}
                    title={`${part.label}: ${formatBytes(part.bytes)}`}
                    onMouseEnter={() => onHover(part.key)}
                    onMouseLeave={() => onHover(undefined)}
                    className="h-full min-w-[var(--space-2)] rounded-[var(--radius-sm)] transition-opacity duration-fast"
                    style={segmentStyle(part.bytes, part.swatch, Boolean(hovered && hovered !== part.key))}
                />
            ))}
        </div>
        <ul className="m-0 flex list-none flex-wrap gap-x-lg gap-y-sm p-0 text-sm">
            {segments.map(part => {
                const dimmed = Boolean(hovered && hovered !== part.key);
                return <li
                    key={part.key}
                    onMouseEnter={() => onHover(part.key)}
                    onMouseLeave={() => onHover(undefined)}
                    className={`flex items-center gap-sm transition-opacity duration-fast ${dimmed ? 'opacity-50' : ''}`}
                >
                    <span aria-hidden="true" className="size-3 shrink-0 rounded-[var(--radius-sm)] border border-[var(--border-color)]" style={part.swatch} />
                    <span className="font-medium text-[var(--text-primary)]">{part.label}</span>
                    <span className="tabular-nums text-[var(--text-secondary)]">{formatBytes(part.bytes)}</span>
                </li>;
            })}
        </ul>
    </div>;
}

/** `items`: the list, when it is known already */
function Largest({ kind, revision, busy, items, remove, onDelete }: {
    kind: UsageKind; items?: Usage['largest']; revision: number; busy: boolean; remove: (item: { id: string; name: string; bytes: number }) => Deleting | undefined; onDelete: (thing: Deleting) => void;
}) {
    const [read] = useState(() => (signal: AbortSignal) => items ? Promise.resolve(items) : storageUsageApi.largest(kind, signal));
    const answer = useProfileQuery(read, revision, true), error = answer.error, data = items ?? answer.data;
    if (error) return <p role="alert" className="border-t border-[var(--border-color)] bg-[var(--bg-primary)]/40 px-lg py-md text-base text-[var(--status-error)]">Could not read the list.</p>;
    if (!data) return <div className="border-t border-[var(--border-color)] bg-[var(--bg-primary)]/40 px-lg py-md"><PageSkeleton variant="list" count={3} label="Loading the largest" /></div>;
    return <ul className="m-0 list-none divide-y divide-[var(--border-color)]/60 border-t border-[var(--border-color)] bg-[var(--bg-primary)]/45 px-lg py-xs max-sm:px-md sm:pl-[4.75rem]">
        {data.map(item => {
            const thing = remove(item);
            return <li key={item.id} className="flex min-h-12 flex-wrap items-center gap-md py-sm text-base">
                <span className="min-w-0 flex-1 font-medium text-[var(--text-primary)] [overflow-wrap:anywhere]">{item.name}</span>
                <span className="shrink-0 text-sm font-medium tabular-nums text-[var(--text-secondary)]">{formatBytes(item.bytes)}</span>
                {thing && <Button size="sm" variant="outline" disabled={busy} aria-label={`Delete ${item.name}`} onClick={() => onDelete(thing)}>
                    <Trash2 size={14} aria-hidden="true" />Delete
                </Button>}
            </li>;
        })}
    </ul>;
}

const choices: { mode: DeleteMode; title: string; text: string; badge: string; tone: 'success' | 'danger'; icon: LucideIcon }[] = [
    {
        mode: 'bin',
        title: `Move to ${BIN}`,
        text: 'It can be put back from there. The space is free after the bin is emptied.',
        badge: 'Recoverable',
        tone: 'success',
        icon: Trash2,
    },
    {
        mode: 'permanent',
        title: 'Delete permanently',
        text: 'It cannot be put back. The space is free at once.',
        badge: 'Frees space at once',
        tone: 'danger',
        icon: Flame,
    },
];

/** `mode` null: an Engine that knows only one way */
export function DeleteChoice({ mode, busy, onChange }: { mode: DeleteMode | null; busy: boolean; onChange: (mode: DeleteMode) => void }) {
    return <SettingSection title="When something is deleted">
        <div className="space-y-md p-lg">
            <div role="radiogroup" aria-label="When something is deleted" className="grid gap-md sm:grid-cols-2">
                {choices.map(item => <SelectableCard
                    key={item.mode}
                    role="radio"
                    selected={(mode ?? 'permanent') === item.mode}
                    disabled={busy || !mode}
                    icon={<item.icon size={16} aria-hidden="true" />}
                    title={item.title}
                    description={item.text}
                    className="gap-sm p-lg"
                    onClick={() => { if (mode !== item.mode) onChange(item.mode); }}
                >
                    <Badge size="sm" tone={item.tone} variant="soft" className="mt-xs">{item.badge}</Badge>
                </SelectableCard>)}
            </div>
            <p className="text-sm text-[var(--text-secondary)]">
                {mode ? `On a server, or for things in a database, there is no ${BIN}: it is deleted permanently. You are always asked first.` : 'This Engine always deletes permanently, and asks first. The choice opens with a newer Engine.'}
            </p>
        </div>
    </SettingSection>;
}
