import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Lucide } from '../../../../packages/sdk/src/icons';
import * as NotebookIcons from '../icons';
import { Button } from '../../../components/ui/Button';
import { ActionDropdown } from '../../../components/ui/dropdown/ActionDropdown';
import { ToggleSwitch } from '../../../components/ui/ToggleSwitch';
import { useViewport } from '../../../core/viewport';
import { type DiskEntry, listFolder } from './diskApi';
import { DiskFilePreview } from './DiskFilePreview';
import { WorkItemIcon } from '../components/WorkItemIcon';
import type { DiskView } from '../folderPreferences';
import './workScroll.css';

const views = [
    { id: 'large', label: 'Extra large', icon: NotebookIcons.Maximize },
    { id: 'medium', label: 'Medium', icon: NotebookIcons.LayoutGrid },
    { id: 'list', label: 'List', icon: NotebookIcons.List },
] as const;
export const folderLayout = {
    list: 'grid gap-0.5 overflow-x-auto',
    large: 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,200px),1fr))] gap-4',
    medium: 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,126px),1fr))] gap-3',
};
export const folderPreviewSize = { large: 'h-32', medium: 'work-preview-compact h-24' };
export function folderBrowserLayout(details: boolean) {
    return details
        ? '-mr-3 grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(13.5rem,27%)] grid-rows-[minmax(0,1fr)] overflow-hidden'
        : 'grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)]';
}

export function useFolderDetailsLayout() {
    const [container, containerRef] = useState<HTMLDivElement | null>(null);
    const [wide, setWide] = useState(false);
    const [selection, setSelection] = useState<string | null>(null);
    const viewport = useViewport();
    useEffect(() => {
        if (!container) return;
        const measure = () => {
            const frame = container.parentElement;
            setWide((frame?.clientWidth ?? container.clientWidth) >= 724);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(container);
        if (container.parentElement) observer.observe(container.parentElement);
        return () => observer.disconnect();
    }, [container]);
    useEffect(() => {
        if (!container || selection === null) return;
        const clearOutside = (event: MouseEvent) => {
            const target = event.target;
            if (!(target instanceof Element)) return;
            const itemOrPanel = target.closest('[data-work-item], [data-work-details]');
            if (itemOrPanel && container.contains(itemOrPanel)) return;
            setSelection(null);
        };
        document.addEventListener('click', clearOutside, true);
        return () => document.removeEventListener('click', clearOutside, true);
    }, [container, selection]);
    return { containerRef, detailsAvailable: viewport === 'desktop' && wide, selection, setSelection };
}

export function FolderItemName({ name, folder, label = name }: { name: string; folder: boolean; label?: string }) {
    return (
        <span className="flex min-w-0 items-center justify-center gap-0.5 px-1 pt-1 text-xs text-[var(--text-primary)]" title={label}>
            <span className="flex shrink-0"><WorkItemIcon name={name} folder={folder} size={12} /></span>
            <span className="truncate">{label}</span>
        </span>
    );
}
const listColumns = 'grid min-w-[26rem] grid-cols-[minmax(0,1fr)_8rem_5.5rem_4.5rem] items-center gap-2 px-2 text-xs';
export function FolderListHeader() {
    return <div className={`${listColumns} border-b border-[var(--border-color)] py-1.5 text-[var(--text-muted)]`}>
        <span>Name</span><span>Date modified</span><span>Type</span><span className="text-right">Size</span>
    </div>;
}

export function FolderListCells({ name, modified, kind, bytes, folder }: {
    name: string; modified: number | string; kind: string; bytes?: number; folder: boolean;
}) {
    const date = new Date(modified);
    return <>
        <span className="flex min-w-0 items-center gap-1" title={name}>
            <span className="shrink-0"><WorkItemIcon name={name} folder={folder} size={15} /></span>
            <span className="truncate">{name}</span>
        </span>
        <time className="truncate text-[var(--text-muted)]" dateTime={Number.isNaN(date.getTime()) ? undefined : date.toISOString()}>
            {Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString()}
        </time>
        <span className="truncate text-[var(--text-muted)]" title={kind}>{kind}</span>
        <span className="text-right tabular-nums text-[var(--text-muted)]">{bytes === undefined ? '—' : formatFolderBytes(bytes)}</span>
    </>;
}

function formatFolderBytes(bytes: number) {
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const index = bytes ? Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1) : 0;
    return `${(bytes / 1024 ** index).toLocaleString(undefined, { maximumFractionDigits: index ? 2 : 0 })} ${units[index]}`;
}
export function folderItemClass(view: DiskView, selected: boolean) {
    return `group relative min-w-0 cursor-pointer rounded-md transition-colors focus-visible:outline
        ${view === 'list' ? `${listColumns} py-1` : 'px-1.5 pb-2 pt-1.5 text-center'}
        ${selected ? 'bg-[var(--accent-color)]/15' : 'hover:bg-[var(--bg-tertiary)]'}`;
}
type ListContents = (path: string) => Promise<DiskEntry[]>;

export type FolderTotals = { files: number; folders: number; bytes: number; partial: boolean };
export function getFolderTotals(entries: DiskEntry[], partial = false): FolderTotals {
    return entries.reduce((totals, item) => {
        if (item.isFolder) totals.folders++;
        else { totals.files++; totals.bytes += item.length; }
        return totals;
    }, { files: 0, folders: 0, bytes: 0, partial });
}

type FolderOverview = {
    path: string;
    name: string;
    description?: ReactNode;
    entries: DiskEntry[];
    loading?: boolean;
    loadTotals: (path: string) => Promise<FolderTotals>;
};

function FolderOverviewContent({ overview, read, showPath }: { overview: FolderOverview; read: ListContents; showPath: boolean }) {
    const { path, loadTotals, entries, loading } = overview;
    const [totals, setTotals] = useState<FolderTotals | null>(null);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        let active = true;
        setTotals(null);
        setFailed(false);
        if (loading) return;
        loadTotals(path).then((value) => { if (active) setTotals(value); })
            .catch(() => { if (active) setFailed(true); });
        return () => { active = false; };
    }, [path, loadTotals, entries, loading]);
    const present = totals ?? getFolderTotals(entries);
    return <>
        <div className="mb-3"><WorkItemIcon name={overview.name} folder size={32} /></div>
        {overview.description}
        {showPath && <p className="mt-1 break-all text-[var(--text-muted)]">{path}</p>}
        <dl className="my-4 grid grid-cols-[1fr_auto] gap-2 text-[var(--text-muted)]">
            <dt>Files</dt><dd>{present.files}</dd>
            <dt>Folders</dt><dd>{present.folders}</dd>
            <dt>Size</dt><dd title={`${present.bytes.toLocaleString()} bytes`}>{formatFolderBytes(present.bytes)}</dd>
        </dl>
        <p role="status" className="mb-3 text-[var(--text-muted)]">
            {totals ? (totals.partial ? 'Partial totals. Some contents could not be counted.' : 'Includes subfolders.')
                : (failed ? 'Showing this folder only. Subfolder totals are unavailable.' : 'Counting files in subfolders…')}
        </p>
        <div aria-label="Folder contents">
            <h3 className="mb-2 font-semibold">Contents</h3>
            <FolderTree entries={entries} read={read} />
        </div>
    </>;
}

export function DiskViewMenu({ view, details, onView, onDetails }: {
    view: DiskView; details: boolean; onView: (view: DiskView) => void; onDetails?: () => void;
}) {
    const [open, setOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const ViewIcon = views.find((option) => option.id === view)?.icon ?? NotebookIcons.LayoutGrid;
    const row = 'flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs hover:bg-[var(--bg-tertiary)]';
    const iconSize = '!size-[1em] shrink-0 [&>span]:!size-full [&_svg]:!size-full';
    return <>
        <Button ref={trigger} variant="secondary" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
            <ViewIcon className={iconSize} /> View
        </Button>
        <ActionDropdown triggerRef={trigger} isOpen={open} onClose={() => setOpen(false)} align="right" floating className="w-52 p-1.5">
            <div role="group" aria-label="Layout">
                {views.map(({ id, label, icon: Icon }) => (
                    <Button variant="bare" key={id} type="button" aria-pressed={view === id} className={row}
                        onClick={() => { onView(id); setOpen(false); }}>
                        <Icon className={iconSize} /> {label}
                        {view === id && <NotebookIcons.Check className={`ml-auto ${iconSize}`} />}
                    </Button>
                ))}
            </div>
            {onDetails && <>
                <div className="my-1 h-px bg-[var(--border-color)]" />
                <div className={`${row} justify-between`} onClick={onDetails}>
                    <span className="whitespace-nowrap">Details preview</span>
                    <ToggleSwitch active={details} onToggle={onDetails} size="sm" aria-label="Details preview" />
                </div>
            </>}
        </ActionDropdown>
    </>;
}

function FolderContents({ path, read }: { path: string; read: ListContents }) {
    const [entries, setEntries] = useState<DiskEntry[] | null>(null);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        let active = true;
        read(path).then((items) => { if (active) setEntries(items); })
            .catch(() => { if (active) setFailed(true); });
        return () => { active = false; };
    }, [path, read]);
    if (failed) return <p role="status">Unable to read this folder.</p>;
    if (!entries) return <p role="status">Reading contents…</p>;
    return <FolderTree entries={entries} read={read} />;
}

function FolderTree({ entries, read }: { entries: DiskEntry[]; read: ListContents }) {
    if (!entries.length) return <p>No items to show</p>;
    return <ul className="space-y-1">
        {entries.map((entry) => <li key={entry.path}><TreeEntry entry={entry} read={read} /></li>)}
    </ul>;
}

function TreeEntry({ entry, read }: { entry: DiskEntry; read: ListContents }) {
    const [expanded, setExpanded] = useState(false);
    const name = <>
        <span className="shrink-0"><WorkItemIcon name={entry.name} folder={entry.isFolder} size={15} /></span>
        <span className="truncate" title={entry.name}>{entry.name}</span>
    </>;
    if (!entry.isFolder) return <div className="flex min-w-0 items-center gap-2 py-1">{name}</div>;
    return <>
        <Button variant="bare" type="button" aria-expanded={expanded} className="group/folder flex max-w-full cursor-pointer items-center gap-2 py-1 hover:text-[var(--text-primary)]"
            onClick={() => setExpanded(!expanded)}>
            {name}
            <Lucide.ChevronRight aria-hidden="true" size={12}
                className="shrink-0 motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out group-aria-expanded/folder:rotate-90 motion-safe:group-aria-[expanded=false]/folder:group-hover/folder:translate-x-0.5" />
        </Button>
        {expanded && <div className="ml-2 border-l border-[var(--border-color)] pl-3"><FolderContents path={entry.path} read={read} /></div>}
    </>;
}

export function DiskDetails({ entry, onOpen, read = listFolder, preview, showPath = true, overview }: {
    entry: DiskEntry | undefined; onOpen: (entry: DiskEntry) => void; read?: ListContents;
    preview?: ReactNode; showPath?: boolean; overview: FolderOverview;
}) {
    return <aside data-work-details aria-label="Item details"
        className="no-scrollbar min-h-0 min-w-0 overflow-y-auto overscroll-contain border-l border-[var(--border-color)] bg-[var(--bg-secondary)] p-4 text-xs">
        {!entry ? <FolderOverviewContent key={overview.path} overview={overview} read={read} showPath={showPath} /> : <>
            <h2 className="flex items-center gap-2 break-all text-sm font-semibold">
                <span className="shrink-0"><WorkItemIcon name={entry.name} folder={entry.isFolder} size={20} /></span>
                {entry.name}
            </h2>
            <dl className="my-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[var(--text-muted)]">
                <dt>Type</dt><dd>{entry.isFolder ? 'Folder' : 'File'}</dd>
                <dt>Modified</dt><dd>{Number.isNaN(Date.parse(entry.modified)) ? 'Unavailable' : new Date(entry.modified).toLocaleString()}</dd>
                <dt>Created</dt><dd>{entry.created && !Number.isNaN(Date.parse(entry.created)) ? new Date(entry.created).toLocaleString() : 'Unavailable'}</dd>
                {!entry.isFolder && (showPath || entry.length > 0) && <><dt>Size</dt><dd>{entry.length.toLocaleString()} bytes</dd></>}
                {showPath && <><dt>Path</dt><dd className="break-all">{entry.path}</dd></>}
            </dl>
            {entry.isFolder ? <div className="mb-3 text-[var(--text-muted)]" aria-label="Folder contents">
                <h3 className="mb-2 font-semibold text-[var(--text-primary)]">Contents</h3>
                <FolderContents key={entry.path} path={entry.path} read={read} />
            </div> : <div className="mb-3 overflow-hidden rounded-lg">{preview ?? <DiskFilePreview entry={entry} />}</div>}
            <Button size="sm" variant="secondary" onClick={() => onOpen(entry)}>Open</Button>
        </>}
    </aside>;
}
