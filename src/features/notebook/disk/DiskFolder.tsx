import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SlidersHorizontal } from '@cluaiz/ui/icon';
import { Dropdown, filterEntries, type DropdownEntry, type DropdownFilterCategory, type DropdownOption } from '@cluaiz/ui/select';
import { createPortal } from 'react-dom';
import * as NotebookIcons from '../icons';
import { BackButton, Button } from '@cluaiz/ui/button';
import { PageSkeleton } from '@cluaiz/ui/feedback';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { toCssPx } from '@cluaiz/ui/utils';
import {
    type DiskEntry, errorText, extOf, isPreviewable, joinPath, listFolder, makeFolder,
    removePath, renamePath, writeText, writeUpload,
} from './diskApi';
import { DiskFileView } from './DiskFileView';
import { openWorkRoute, type WorkRoute } from '../workNavigation';
import { DiskFilePreview } from './DiskFilePreview';
import { DiskDetails, DiskViewMenu, FolderItemName, FolderListCells, FolderListHeader, folderBrowserLayout, folderItemClass, folderLayout, folderPreviewSize, getFolderTotals, useFolderDetailsLayout } from './DiskBrowserView';
import { SIZES, SORTS, useFolderPreferences, type DiskView } from '../folderPreferences';
import { FolderArtwork } from '../components/FolderArtwork';
import { fsApi } from '../../../api/engine/fs';
import { CepError } from '../../../api/client/cep';
import { onWorkToolFinished } from '../../../core/workFileChanges';

/** Where each folder's list was scrolled to, by full path: coming back from a file or a sub folder shows the same place (this App session only) */
const folderScroll = new Map<string, number>();
const kindOf = (e: DiskEntry) => (e.isFolder ? 'Folder' : extOf(e.name).toUpperCase() || 'File');
type ChatReference = Pick<DiskEntry, 'path' | 'name' | 'isFolder'>;
/** One more thing the + can make here. `run` asks for a name, writes it from the open folder and says where the file
 * to open is (folders under the root); `onSelect` makes it elsewhere, with no name asked here; `items` asks which one first. */
export type DiskCreator = { label: string; icon: typeof NotebookIcons.FilePlus } & (
    | { run: (name: string, folder: string) => Promise<{ trail: string[]; file: string }> }
    | { onSelect: () => void }
    | { items: DropdownEntry[] });
/** How one entry shows and what its menu offers. `inside`: says what is in it when that is not its files, asked again each time it is pointed at; `menu`: in place of
 * Rename and Delete. */
export type DiskLook = { icon?: typeof NotebookIcons.FilePlus; text?: string; iconColor?: string; color?: string; label?: string; inside?: () => Promise<string[]>; menu?: DropdownEntry[] };
/** A fixed entry at the root: always shown, with its icon on the tile, and never renamed or deleted here. `make` writes
 * it the first time it is opened; `open` opens it some other way; `path`: where it is when that is not in this root (an
 * entry of the root with the same name is then shown too). */
export type DiskFixed = { name: string; icon: typeof NotebookIcons.FilePlus; folder: boolean; text?: string; iconColor?: string; color?: string;
    make?: () => Promise<void>; open?: () => void; path?: string; inside?: () => Promise<string[]> };
const plainPath = (path: string) => path.replace(/[\\/]+/g, '/').toLowerCase();
const isPinned = (own: DiskFixed, entry: DiskEntry) => own.name === entry.name && (!own.path || plainPath(own.path) === plainPath(entry.path));


/** The one thing a + can do: it does it at once, with no menu of a single row */
export function soleAction(adds: DropdownEntry[]): DropdownOption | undefined {
    const [first] = adds;
    return adds.length === 1 && typeof first === 'object' && 'value' in first && !first.items ? first : undefined;
}

async function loadDiskTotals(path: string) {
    const result = await fsApi.listDir({ dir_path: path, root_path: path, recursive: true });
    return getFolderTotals(result.items, result.truncated || result.skipped > 0);
}

function DiskFolderArtwork({ entry, preview, look }: { entry: DiskEntry; preview: boolean; look?: DiskLook }) {
    const [entries, setEntries] = useState<DiskEntry[] | null>(null);
    const [lines, setLines] = useState<string[] | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const inside = useRef(look?.inside);
    inside.current = look?.inside;
    useEffect(() => {
        if (!preview) return;
        let cancelled = false;
        setFailure(null);
        const read = inside.current ? inside.current().then((text) => { if (!cancelled) { setLines(text); setEntries([]); } })
            : listFolder(entry.path).then((items) => { if (!cancelled) { setLines(null); setEntries(items); } });
        read.catch((error) => {
            // A standing folder that is not made yet is empty
            if (!cancelled && error instanceof CepError && error.code === -32004) setEntries([]);
            else if (!cancelled) setFailure(errorText(error));
        });
        return () => { cancelled = true; };
    }, [entry.path, entry.modified, preview]);
    const files = (entries ?? []).filter((item) => !item.isFolder);
    const recent = files
        .sort((a, b) => b.modified.localeCompare(a.modified) || a.name.localeCompare(b.name)).slice(0, 3);
    const folderCount = entries ? entries.length - files.length : 0;
    // A folder with its own look keeps it while its count is read: swapping the drawing under the pointer loses the click
    return <FolderArtwork files={recent.map((file) => ({
        name: file.name,
        preview: preview ? <DiskFilePreview entry={file} compact /> : undefined,
    }))} folderFallback={preview && !entries && !look ? entry.name : undefined} summary={lines ?? (entries ? { files: files.length, folders: folderCount } : undefined)}
        status={failure ? 'Could not read folder' : 'Loading…'} statusDetail={failure ?? undefined}
        icon={look?.icon} iconColor={look?.iconColor} color={look?.color} />;
}

/** One file or folder as a tile, with a menu on "⋯" or right-click (opened where the click was) */
function Tile({ entry, view, selected, onSelect, onOpen, onRename, onDelete, onAddToChat, fixed = false, look }: {
    entry: DiskEntry; view: DiskView; selected: boolean; onSelect?: () => void; fixed?: boolean; look?: DiskLook;
    onOpen: () => void; onRename: () => void; onDelete: () => void;
    onAddToChat?: (entry: ChatReference) => void;
}) {
    const [menu, setMenu] = useState(false);
    const [at, setAt] = useState<{ x: number; y: number } | null>(null);
    const [showContents, setShowContents] = useState(false);
    const point = useRef<HTMLSpanElement>(null);
    const name = look?.label ?? entry.name;
    const more = look?.menu ?? (fixed ? [] : [
        { value: 'rename', label: 'Rename', icon: NotebookIcons.Edit3, onSelect: onRename },
        { type: 'separator' as const },
        { value: 'delete', label: 'Delete', icon: NotebookIcons.Trash2, danger: true, onSelect: onDelete },
    ]);
    return <>
        <div data-work-item data-work-fixed={fixed ? '' : undefined} role="button" tabIndex={0} aria-label={name} title={look?.text} aria-pressed={onSelect ? selected : undefined}
            draggable={Boolean(onAddToChat)}
            onDragStart={onAddToChat ? (event) => {
                const { path, name, isFolder } = entry;
                event.dataTransfer.effectAllowed = 'copy';
                event.dataTransfer.setData('application/cluaiz-path', JSON.stringify({ path, name, isFolder }));
                event.dataTransfer.setData('text/plain', path);
            } : undefined}
            onClick={selected || fixed ? onOpen : (onSelect ?? onOpen)}
            onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter') onOpen();
                if (e.key === ' ') { e.preventDefault(); (onSelect ?? onOpen)(); }
            }}
            onMouseEnter={() => { if (entry.isFolder) setShowContents(true); }}
            onMouseLeave={() => setShowContents(false)}
            onFocus={(event) => { if (entry.isFolder && event.currentTarget === event.target) setShowContents(true); }}
            onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setShowContents(false); }}
            onContextMenu={(e) => { e.preventDefault(); setAt({ x: e.clientX, y: e.clientY }); setMenu(true); }}
            className={folderItemClass(view, selected)}>
            {view !== 'list' && <div className={`flex items-end justify-center ${folderPreviewSize[view]}`}>
                {entry.isFolder ? <DiskFolderArtwork entry={entry} preview={showContents} look={look} />
                    : <DiskFilePreview entry={entry} iconSize={view === 'large' ? 64 : 40} />}
            </div>}
            {view === 'list'
                ? <FolderListCells name={name} folder={entry.isFolder} modified={entry.modified}
                    kind={kindOf(entry)} bytes={entry.isFolder ? undefined : entry.length} />
                : <FolderItemName name={name} folder={entry.isFolder} />}
        </div>
        {at && createPortal(<span ref={point} aria-hidden style={{ position: 'fixed', left: toCssPx(at.x), top: toCssPx(at.y), width: 0, height: 0 }} />, document.body)}
        <Dropdown open={menu} onOpenChange={setMenu} anchorRef={point} align="start" panelClassName="w-44" options={[
            { value: 'open', label: 'Open', icon: NotebookIcons.ArrowUpRight, onSelect: onOpen },
            ...(onAddToChat ? [{ value: 'chat', label: 'Add to chat', icon: NotebookIcons.MessageSquare, onSelect: () => onAddToChat(entry) }] : []),
            ...more,
        ]} />
    </>;
}

/** Asks for one name (a new page, a new folder, or a rename) */
function NameDialog({ value, onClose, onSave }: { value: { title: string; initial: string; action: string } | null; onClose: () => void; onSave: (name: string) => void }) {
    const [name, setName] = useState('');
    useLayoutEffect(() => { if (value) setName(value.initial); }, [value]);
    const bad = /[\\/:*?"<>|]/.test(name);
    return <Dialog open={value !== null} onClose={onClose} size="sm" title={value?.title}
        onSubmit={() => { if (name.trim() && !bad) { onSave(name.trim()); onClose(); } }}
        actions={[
            { label: 'Cancel', variant: 'ghost', onClick: onClose },
            { label: value?.action, type: 'submit', disabled: !name.trim() || bad },
        ]}>
        <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" maxLength={120} />
        {bad && <p className="mt-1.5 text-xs text-[var(--status-error)]">A name cannot contain \ / : * ? " &lt; &gt; |</p>}
    </Dialog>;
}

/**
 * A project that is a real folder: everything in it as tiles, read from disk each time it opens, with a search,
 * the Toolkit filter menu and one "+" (new page as a .md file, new folder, upload). Folders open in place with a
 * path bar; files open in DiskFileView. What is added or changed here is changed on disk.
 */
export function DiskFolder({ root, rootName, description, header, route, study = false, onAddToChat, onRoute = openWorkRoute, creators = [], rich = false, emptyWhenMissing = false, fixed = [], hide = [], tools = true, preferences, onOpenFolder, missingFile, showPath = true, newPage = true, newFolder = true, canUpload = true, onlyFixed = false, look, pathOf, openFile, revision, emptyText, onBack }: {
    root: string; rootName: string; description?: React.ReactNode; header?: React.ReactNode; route: WorkRoute; study?: boolean;
    onAddToChat?: (entry: ChatReference) => void;
    /** Where opening a folder or file goes. Default: the Work address. */
    onRoute?: (route: WorkRoute) => void;
    creators?: DiskCreator[];
    /** Markdown files open in the page editor */
    rich?: boolean;
    /** The root need not exist yet: it shows as empty and is made with the first thing added */
    emptyWhenMissing?: boolean;
    /** Entries always shown at the root (a missing folder is made with the first thing added to it) */
    fixed?: DiskFixed[];
    /** Names not shown at the root */
    hide?: string[];
    /** The search, view, filter and + row */
    tools?: boolean;
    /** Whose view, size, sort and filter choices to use (default: this root's own) */
    preferences?: string;
    /** The full path beside the folder trail */
    showPath?: boolean;
    /** "New page" and "New folder" in the + */
    newPage?: boolean;
    newFolder?: boolean;
    /** "Upload" in the + */
    canUpload?: boolean;
    /** The root shows its fixed entries only, whatever else is on disk there */
    onlyFixed?: boolean;
    /** How an entry of the open folder shows, when not as a plain file or folder */
    look?: (entry: DiskEntry) => DiskLook | undefined;
    /** Where the folder at this trail really is, when not at the same place under the root; it need not exist yet */
    pathOf?: (trail: string[]) => string | undefined;
    /** Shows a file some other way; undefined opens it as usual */
    openFile?: (entry: DiskEntry, back: () => void) => React.ReactNode;
    /** Another value reads the folder again */
    revision?: string;
    emptyText?: string;
    /** Opens a folder at this trail some other way; true when it did */
    onOpenFolder?: (trail: string[]) => boolean;
    /** Shown in place of "no longer in this folder" for the file in `route`; `reload` reads the folder again */
    missingFile?: (reload: () => void) => React.ReactNode;
    /** Back from the root folder (inside a folder, Back goes up one folder) */
    onBack?: () => void;
}) {
    const { trail, file } = route;
    const elsewhere = pathOf?.(trail);
    const here = elsewhere ?? joinPath(root, ...trail);
    /** This folder may not be on disk yet: then it is shown empty */
    const mayBeMissing = emptyWhenMissing && (elsewhere !== undefined || !trail.length || (trail.length === 1 && fixed.some((entry) => entry.folder && entry.name === trail[0])));
    const [entries, setEntries] = useState<DiskEntry[]>([]);
    const [loadedPath, setLoadedPath] = useState<string | null>(null);
    const [fileRevision, setFileRevision] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(0);
    const { view, details, sort, kinds, sizes, setView, toggleDetails, setSort, toggleFilter, clearFilters } =
        useFolderPreferences(preferences ?? `disk:${root}`);
    const { containerRef, detailsAvailable, selection, setSelection } = useFolderDetailsLayout();
    const filesRef = useRef<HTMLDivElement>(null);
    /** The folder whose saved scroll was put back into the list now on screen */
    const restoredFor = useRef<string | null>(null);
    useLayoutEffect(() => {
        const list = filesRef.current;
        if (file || !list) { restoredFor.current = null; return; }
        // Only once this folder's own list is there (right after a move the old folder's entries are still shown)
        if (restoredFor.current === here || loadedPath !== here || !entries.length) return;
        restoredFor.current = here;
        list.scrollTop = folderScroll.get(here) ?? 0;
    });
    const showDetails = detailsAvailable && details;
    const [query, setQuery] = useState('');
    const [addOpen, setAddOpen] = useState(false);
    const [naming, setNaming] = useState<{ title: string; initial: string; action: string; run: (name: string) => Promise<unknown> } | null>(null);
    const [deleting, setDeleting] = useState<DiskEntry | null>(null);
    const addRef = useRef<HTMLButtonElement>(null);
    const fileInput = useRef<HTMLInputElement>(null);
    const listRequest = useRef(0);
    /** The folder shown now: a reload left over from a folder just left (after making something that opened
     * elsewhere) must not replace the new folder's list */
    const shownPath = useRef(here);
    shownPath.current = here;

    const load = useCallback(async (background = false) => {
        if (here !== shownPath.current) return;
        const request = ++listRequest.current;
        if (!background) setLoading(true);
        try {
            const result = await listFolder(here);
            if (request === listRequest.current) {
                setEntries(result);
                setError(null);
                if (background) setFileRevision(revision => revision + 1);
            }
        } catch (e) {
            if (request === listRequest.current && mayBeMissing && e instanceof CepError && e.code === -32004) {
                setEntries([]);
                setError(null);
            } else if (request === listRequest.current) {
                if (!background || (e instanceof CepError && e.code === -32004)) setEntries([]);
                setError(errorText(e));
            }
        } finally {
            if (request === listRequest.current) {
                setLoadedPath(here);
                setLoading(false);
            }
        }
    }, [here, mayBeMissing]);
    useEffect(() => {
        setEntries([]);
        setSelection(null);
        void load();
        return () => { listRequest.current++; };
    }, [load]);
    const readRevision = useRef(revision);
    useEffect(() => {
        if (readRevision.current === revision) return;
        readRevision.current = revision;
        void load(true);
    }, [load, revision]);
    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const stop = onWorkToolFinished(route.projectId, () => {
            if (timer !== undefined) return;
            timer = setTimeout(() => {
                timer = undefined;
                void load(true);
            }, 75);
        });
        return () => { stop(); clearTimeout(timer); };
    }, [load, route.projectId]);

    const act = async (work: () => Promise<unknown>) => {
        setBusy((n) => n + 1);
        try { await work(); setError(null); } catch (e) { setError(errorText(e)); } finally { setBusy((n) => n - 1); void load(); }
    };
    const goToFolder = (nextTrail: string[]) => { if (!onOpenFolder?.(nextTrail)) onRoute({ ...route, trail: nextTrail, file: undefined }); };
    const fixedAt = (entry: DiskEntry) => (trail.length ? undefined : fixed.find((own) => isPinned(own, entry)));
    const open = (entry: DiskEntry) => {
        const own = fixedAt(entry);
        if (own?.open) { own.open(); return; }
        if (own?.make && !entries.some((item) => item.name === own.name)) {
            if (busy > 0) return;
            const make = own.make;
            // Made once, then opened straight away (not through `open` again: its list is from before)
            void act(async () => {
                await make();
                if (own.folder) goToFolder([own.name]); else onRoute({ ...route, file: own.name });
            });
            return;
        }
        if (entry.isFolder) goToFolder([...trail, entry.name]);
        else onRoute({ ...route, file: entry.name });
    };
    /** The folder is there before something is added to it */
    const add = (work: () => Promise<unknown>) => act(async () => {
        if (mayBeMissing && !entries.length) await makeFolder(here);
        await work();
    });
    const create = (creator: Exclude<DiskCreator, { items: DropdownEntry[] }>) => {
        if ('onSelect' in creator) { creator.onSelect(); return; }
        setNaming({ title: creator.label, initial: '', action: 'Create', run: async (name) => {
            const made = await creator.run(name, here);
            onRoute({ ...route, trail: made.trail, file: made.file });
        } });
    };
    const newNote = () => {
        setAddOpen(false);
        setNaming({
            title: study ? 'New note' : 'New page', initial: '', action: 'Create',
            run: async (name) => {
                const filename = /\.md$/i.test(name) ? name : `${name}.md`;
                if ((await listFolder(here)).some((entry) => entry.name.toLowerCase() === filename.toLowerCase())) {
                    throw new Error('A file or folder with that name already exists.');
                }
                await writeText(joinPath(here, filename), `# ${name.replace(/\.md$/i, '')}\n\n`);
            },
        });
    };
    const upload = (files: FileList | null) => {
        if (!files?.length) return;
        void add(async () => { for (const file of Array.from(files)) await writeUpload(joinPath(here, file.name), file); });
        if (fileInput.current) fileInput.current.value = '';
    };

    if (file) {
        const back = () => { goToFolder(trail); void load(); };
        if (loadedPath !== here || loading) return <PageSkeleton variant="document" label="Loading file" />;
        const opened = entries.find((entry) => !entry.isFolder && entry.name === file);
        const shownOtherwise = opened && openFile?.(opened, back);
        if (shownOtherwise) return shownOtherwise;
        if (opened) return <DiskFileView key={opened.path} entry={opened} onBack={back} study={study} revision={fileRevision} rich={rich}
            onAddToChat={onAddToChat ? () => onAddToChat(opened) : undefined} />;
        if (missingFile && !error) return missingFile(() => void load());
        return <div role="status" className="space-y-md p-lg text-base">
            <p>{error ?? 'This file is no longer in this folder.'}</p>
            <Button size="sm" onClick={back}>Back to folder</Button>
        </div>;
    }

    const listed = trail.length ? entries : entries.filter((entry) => !hide.includes(entry.name) && (!onlyFixed || fixed.some((own) => isPinned(own, entry))));
    const onDisk = study ? listed.filter((entry) => entry.isFolder || ['md', 'txt'].includes(extOf(entry.name)) || isPreviewable(entry.name)) : listed;
    const materials = trail.length || loading ? onDisk : [...onDisk, ...fixed.filter((own) => !onDisk.some((entry) => isPinned(own, entry)))
        .map((own): DiskEntry => ({ name: own.name, path: own.path ?? joinPath(here, own.name), isFolder: own.folder, length: 0, modified: '' }))];
    const present = [...new Set(materials.map(kindOf))].sort((a, b) => (a === 'Folder' ? -1 : b === 'Folder' ? 1 : a.localeCompare(b)));
    const needle = query.trim().toLowerCase();
    // Fixed entries stay first, whatever the search, filters or sort
    const rank = (e: DiskEntry) => { const at = trail.length ? -1 : fixed.findIndex((own) => isPinned(own, e)); return at < 0 ? fixed.length : at; };
    const shown = materials
        .filter((e) => rank(e) < fixed.length || ((!needle || e.name.toLowerCase().includes(needle))
            && (!kinds.length || kinds.includes(kindOf(e)))
            && (!sizes.length || (!e.isFolder && SIZES.some((s) => sizes.includes(s.id) && s.test(e.length))))))
        .sort((a, b) => {
            if (rank(a) !== rank(b)) return rank(a) - rank(b);
            if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
            const t = (e: DiskEntry) => new Date(e.modified).getTime() || 0;
            switch (sort) {
                case 'name_desc': return b.name.localeCompare(a.name);
                case 'newest': return t(b) - t(a);
                case 'oldest': return t(a) - t(b);
                case 'largest': return b.length - a.length;
                case 'smallest': return a.length - b.length;
                default: return a.name.localeCompare(b.name);
            }
        });
    const adds: DropdownEntry[] = [
        ...creators.map((creator) => ({ value: creator.label, label: creator.label, icon: creator.icon,
            ...('items' in creator ? { items: creator.items } : { onSelect: () => create(creator) }) })),
        ...(!study && newPage ? [{ value: 'page', label: 'New page', icon: NotebookIcons.FilePlus, onSelect: newNote }] : []),
        ...(newFolder ? [{ value: 'folder', label: 'New folder', icon: NotebookIcons.FolderPlus,
            onSelect: () => setNaming({ title: 'New folder', initial: '', action: 'Create', run: (n: string) => makeFolder(joinPath(here, n)) }) }] : []),
        ...(canUpload ? [{ value: 'upload', label: 'Upload', icon: NotebookIcons.Upload, onSelect: () => fileInput.current?.click() }] : []),
    ];
    const only = soleAction(adds);
    /** Fixed entries never move, so there is nothing to search or filter */
    const bare = onlyFixed && !trail.length;
    const categories: DropdownFilterCategory[] = [
        { id: 'kind', label: 'Kind', icon: NotebookIcons.Layers, isMultiSelect: true, selectedValue: kinds, options: present.map((k) => ({ value: k, label: k })), onSelect: (v) => toggleFilter('kinds', v) },
        { id: 'size', label: 'File size', icon: NotebookIcons.HardDrive, isMultiSelect: true, selectedValue: sizes, options: SIZES.map((s) => ({ value: s.id, label: s.label })), onSelect: (v) => toggleFilter('sizes', v) },
        { id: 'sort', label: 'Sort by', icon: NotebookIcons.ArrowDownWideNarrow, selectedValue: sort, options: SORTS.map((s) => ({ value: s.id, label: s.label })), onSelect: setSort },
    ];

    return <div ref={containerRef} data-work-split={showDetails ? '' : undefined} className={folderBrowserLayout(showDetails)}>
        <div className="flex min-h-0 min-w-0 flex-col">
        <div className={showDetails ? "shrink-0 pr-md" : "shrink-0"}>
        {header}
        {/* Where we are inside the project folder */}
        <nav className="mb-md flex min-w-0 flex-wrap items-center gap-xs text-sm text-[var(--text-muted)]" aria-label="Folder path">
            {(trail.length > 0 || onBack) && <BackButton className="mr-xs" label={trail.length ? 'Up one folder' : 'Back'}
                onClick={() => (trail.length ? goToFolder(trail.slice(0, -1)) : onBack?.())} />}
            {[rootName, ...trail].map((name, i) => <React.Fragment key={i}>
                {i > 0 && <NotebookIcons.ChevronRight className="h-3 w-3" />}
                <Button variant="bare" type="button" onClick={() => goToFolder(trail.slice(0, i))} className={`truncate max-w-[180px] cursor-pointer hover:text-[var(--text-primary)] ${i === trail.length ? 'font-semibold text-[var(--text-primary)]' : ''}`}>{name}</Button>
            </React.Fragment>)}
            {showPath && <span className="ml-sm truncate text-2xs opacity-70" title={here}>{here}</span>}
        </nav>

        {tools && <div className="mb-lg flex items-center gap-sm">
            {onAddToChat && <Button size="sm" variant="secondary" className="shrink-0"
                aria-label="Add current folder to chat" title="Add current folder to chat"
                onClick={() => onAddToChat({ path: here, name: trail.at(-1) ?? rootName, isFolder: true })}>
                <NotebookIcons.MessageSquare size={15} aria-hidden="true" />
            </Button>}
            {!bare && <div className="min-w-0 flex-1 max-w-md">
                <Input sizeVariant="sm" placeholder={study ? 'Search study materials…' : 'Search in this folder...'} value={query} onChange={(e) => setQuery(e.target.value)} leftIcon={<NotebookIcons.Search size="sm" />} wrapperClassName="w-full" />
            </div>}
            <DiskViewMenu view={view} details={showDetails} onView={setView} onDetails={detailsAvailable ? () => {
                toggleDetails();
                setSelection(null);
            } : undefined} />
            <div className="ml-auto flex items-center gap-sm">
                {study && <Button size="sm" onClick={newNote} disabled={busy > 0}>New note</Button>}
                {!bare && <Dropdown trigger="icon" aria-label="Filters" size="sm" icon={SlidersHorizontal} title="Filter options" badge={kinds.length + sizes.length} align="end" options={filterEntries(categories, { activeCount: kinds.length + sizes.length, onClearAll: clearFilters })} />}
                {adds.length > 0 && <Button ref={addRef} size="sm" className="h-8 w-8 !px-0 justify-center" aria-label={only?.label ?? 'Add'} title={only?.label} aria-expanded={only ? undefined : addOpen} disabled={busy > 0} onClick={() => (only ? only.onSelect?.() : setAddOpen(!addOpen))}>
                    {busy > 0 ? <NotebookIcons.Loader2 size="sm" className="animate-spin" /> : <NotebookIcons.Plus size="sm" />}
                </Button>}
                <Dropdown open={addOpen} onOpenChange={setAddOpen} anchorRef={addRef} align="end" panelClassName="w-44" options={adds} />
                <input ref={fileInput} type="file" multiple hidden onChange={(e) => upload(e.target.files)} />
            </div>
        </div>}

        {error && <p className="mb-md rounded-[var(--radius-md)] border border-[var(--status-error)]/30 bg-[var(--status-error)]/10 px-md py-sm text-sm text-[var(--status-error)]">{error}</p>}
        </div>
        <div ref={filesRef} data-work-files onScroll={(e) => { if (restoredFor.current === here) folderScroll.set(here, e.currentTarget.scrollTop); }}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-md">
        {loading && !entries.length ? <PageSkeleton variant="cards" count={8} label="Reading folder" />
            : shown.length === 0 ? <p className="py-12 text-center text-base text-[var(--text-muted)]">{materials.length ? 'Nothing here matches the search or filters.' : study ? 'Add a note or upload study materials.' : emptyText ?? 'This folder is empty. Use + to write a page, make a folder or upload a file.'}</p>
            : <div className={`min-w-0 ${folderLayout[view]}`}>
                {view === 'list' && <FolderListHeader />}
                {shown.map((entry) => <Tile key={entry.path} entry={entry} view={view} selected={selection === entry.path}
                    onAddToChat={onAddToChat} fixed={Boolean(fixedAt(entry))} look={fixedAt(entry) ?? look?.(entry)}
                    onSelect={showDetails ? () => setSelection(entry.path) : undefined} onOpen={() => open(entry)}
                    onRename={() => setNaming({ title: `Rename ${entry.isFolder ? 'folder' : 'file'}`, initial: entry.name, action: 'Rename', run: (n) => renamePath(entry.path, joinPath(here, n)) })}
                    onDelete={() => setDeleting(entry)} />)}
            </div>}
        </div>
        </div>
        {showDetails && <DiskDetails entry={shown.find((entry) => entry.path === selection)} onOpen={open}
            overview={{ path: here, name: trail.at(-1) ?? rootName, description: trail.length ? undefined : description,
                entries: materials, loading, loadTotals: loadDiskTotals }} />}

        <NameDialog value={naming} onClose={() => setNaming(null)} onSave={(name) => { const run = naming!.run; void add(() => run(name)); }} />
        <Dialog open={deleting !== null} size="sm" tone="danger"
            title={`Delete ${deleting?.isFolder ? 'folder' : 'file'} from disk?`}
            description={`"${deleting?.name}"${deleting?.isFolder ? ' and everything inside it' : ''} will be deleted from your computer.`}
            onClose={() => setDeleting(null)}
            actions={[
                { label: 'Cancel', onClick: () => setDeleting(null) },
                { label: 'Delete', danger: true, onClick: () => { const target = deleting!; setDeleting(null); void act(() => removePath(target.path)); } },
            ]} />
    </div>;
}
