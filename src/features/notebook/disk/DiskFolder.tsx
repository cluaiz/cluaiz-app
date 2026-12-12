import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as NotebookIcons from '../icons';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/Dialog';
import { ActionDropdown } from '../../../components/ui/dropdown/ActionDropdown';
import { MultiLevelDropdown, type MultiLevelCategory } from '../../../components/ui/dropdown';
import { ConfirmationModal } from '../../../components/ui/modal/ConfirmationModal';
import { toCssPx } from '../../../core/appZoom';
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

const kindOf = (e: DiskEntry) => (e.isFolder ? 'Folder' : extOf(e.name).toUpperCase() || 'File');
type ChatReference = Pick<DiskEntry, 'path' | 'name' | 'isFolder'>;


async function loadDiskTotals(path: string) {
    const result = await fsApi.listDir({ dir_path: path, root_path: path, recursive: true });
    return getFolderTotals(result.items, result.truncated || result.skipped > 0);
}

function DiskFolderArtwork({ entry, preview }: { entry: DiskEntry; preview: boolean }) {
    const [entries, setEntries] = useState<DiskEntry[] | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    useEffect(() => {
        if (!preview) return;
        let cancelled = false;
        setFailure(null);
        listFolder(entry.path).then((items) => {
            if (!cancelled) setEntries(items);
        }).catch((error) => { if (!cancelled) setFailure(errorText(error)); });
        return () => { cancelled = true; };
    }, [entry.path, entry.modified, preview]);
    const files = (entries ?? []).filter((item) => !item.isFolder);
    const recent = files
        .sort((a, b) => b.modified.localeCompare(a.modified) || a.name.localeCompare(b.name)).slice(0, 3);
    const folderCount = entries ? entries.length - files.length : 0;
    return <FolderArtwork files={recent.map((file) => ({
        name: file.name,
        preview: preview ? <DiskFilePreview entry={file} compact /> : undefined,
    }))} folderFallback={preview && !entries ? entry.name : undefined} summary={entries ? { files: files.length, folders: folderCount } : undefined}
        status={failure ? 'Could not read folder' : 'Loading…'} statusDetail={failure ?? undefined} />;
}

/** One file or folder as a tile, with a menu on "⋯" or right-click (opened where the click was) */
function Tile({ entry, view, selected, onSelect, onOpen, onRename, onDelete, onAddToChat }: {
    entry: DiskEntry; view: DiskView; selected: boolean; onSelect?: () => void;
    onOpen: () => void; onRename: () => void; onDelete: () => void;
    onAddToChat?: (entry: ChatReference) => void;
}) {
    const [menu, setMenu] = useState(false);
    const [at, setAt] = useState<{ x: number; y: number } | null>(null);
    const [showContents, setShowContents] = useState(false);
    const point = useRef<HTMLSpanElement>(null);
    const row = 'w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 cursor-pointer whitespace-nowrap';
    return <>
        <div data-work-item role="button" tabIndex={0} aria-label={entry.name} aria-pressed={onSelect ? selected : undefined}
            draggable={Boolean(onAddToChat)}
            onDragStart={onAddToChat ? (event) => {
                const { path, name, isFolder } = entry;
                event.dataTransfer.effectAllowed = 'copy';
                event.dataTransfer.setData('application/cluaiz-path', JSON.stringify({ path, name, isFolder }));
                event.dataTransfer.setData('text/plain', path);
            } : undefined}
            onClick={selected ? onOpen : (onSelect ?? onOpen)}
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
                {entry.isFolder ? <DiskFolderArtwork entry={entry} preview={showContents} />
                    : <DiskFilePreview entry={entry} iconSize={view === 'large' ? 64 : 40} />}
            </div>}
            {view === 'list'
                ? <FolderListCells name={entry.name} folder={entry.isFolder} modified={entry.modified}
                    kind={kindOf(entry)} bytes={entry.isFolder ? undefined : entry.length} />
                : <FolderItemName name={entry.name} folder={entry.isFolder} />}
        </div>
        {at && createPortal(<span ref={point} aria-hidden style={{ position: 'fixed', left: toCssPx(at.x), top: toCssPx(at.y), width: 0, height: 0 }} />, document.body)}
        <ActionDropdown isOpen={menu} onClose={() => setMenu(false)} triggerRef={point} floating align="left" className="w-44 p-1.5">
            <Button variant="bare" type="button" className={`${row} text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]`} onClick={() => { setMenu(false); onOpen(); }}><NotebookIcons.ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />Open</Button>
            {onAddToChat && <Button variant="bare" type="button" className={`${row} text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]`}
                onClick={() => { setMenu(false); onAddToChat(entry); }}>
                <NotebookIcons.MessageSquare size={14} aria-hidden="true" /> Add to chat
            </Button>}
            <Button variant="bare" type="button" className={`${row} text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]`} onClick={() => { setMenu(false); onRename(); }}><NotebookIcons.Edit3 className="h-3.5 w-3.5 text-[var(--text-muted)]" />Rename</Button>
            <div className="my-1 h-px bg-[var(--border-color)]" />
            <Button variant="bare" type="button" className={`${row} text-rose-400 hover:bg-rose-500/10`} onClick={() => { setMenu(false); onDelete(); }}><NotebookIcons.Trash2 className="h-3.5 w-3.5" />Delete</Button>
        </ActionDropdown>
    </>;
}

/** Asks for one name (a new page, a new folder, or a rename) */
function NameDialog({ value, onClose, onSave }: { value: { title: string; initial: string; action: string } | null; onClose: () => void; onSave: (name: string) => void }) {
    const [name, setName] = useState('');
    useLayoutEffect(() => { if (value) setName(value.initial); }, [value]);
    const bad = /[\\/:*?"<>|]/.test(name);
    return <Dialog open={value !== null} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="p-6 max-w-sm bg-[var(--bg-secondary)]">
            <form onSubmit={(e) => { e.preventDefault(); if (name.trim() && !bad) { onSave(name.trim()); onClose(); } }}>
                <DialogHeader><DialogTitle className="text-sm font-bold">{value?.title}</DialogTitle></DialogHeader>
                <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" maxLength={120} />
                {bad && <p className="mt-1.5 text-px-11 text-rose-400">A name cannot contain \ / : * ? " &lt; &gt; |</p>}
                <DialogFooter className="mt-5 flex items-center justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" disabled={!name.trim() || bad}>{value?.action}</Button>
                </DialogFooter>
            </form>
        </DialogContent>
    </Dialog>;
}

/**
 * A project that is a real folder: everything in it as tiles, read from disk each time it opens, with a search,
 * the Toolkit filter menu and one "+" (new page as a .md file, new folder, upload). Folders open in place with a
 * path bar; files open in DiskFileView. What is added or changed here is changed on disk.
 */
export function DiskFolder({ root, rootName, description, header, route, study = false, onAddToChat }: {
    root: string; rootName: string; description?: React.ReactNode; header?: React.ReactNode; route: WorkRoute; study?: boolean;
    onAddToChat?: (entry: ChatReference) => void;
}) {
    const { trail, file } = route;
    const here = joinPath(root, ...trail);
    const [entries, setEntries] = useState<DiskEntry[]>([]);
    const [loadedPath, setLoadedPath] = useState<string | null>(null);
    const [fileRevision, setFileRevision] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(0);
    const { view, details, sort, kinds, sizes, setView, toggleDetails, setSort, toggleFilter, clearFilters } =
        useFolderPreferences(`disk:${root}`);
    const { containerRef, detailsAvailable, selection, setSelection } = useFolderDetailsLayout();
    const showDetails = detailsAvailable && details;
    const [query, setQuery] = useState('');
    const [addOpen, setAddOpen] = useState(false);
    const [naming, setNaming] = useState<{ title: string; initial: string; action: string; run: (name: string) => Promise<unknown> } | null>(null);
    const [deleting, setDeleting] = useState<DiskEntry | null>(null);
    const addRef = useRef<HTMLButtonElement>(null);
    const fileInput = useRef<HTMLInputElement>(null);
    const listRequest = useRef(0);

    const load = useCallback(async (background = false) => {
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
            if (request === listRequest.current) {
                if (!background || (e instanceof CepError && e.code === -32004)) setEntries([]);
                setError(errorText(e));
            }
        } finally {
            if (request === listRequest.current) {
                setLoadedPath(here);
                setLoading(false);
            }
        }
    }, [here]);
    useEffect(() => {
        setEntries([]);
        setSelection(null);
        void load();
        return () => { listRequest.current++; };
    }, [load]);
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
    const goToFolder = (nextTrail: string[]) => openWorkRoute({ ...route, trail: nextTrail, file: undefined });
    const open = (entry: DiskEntry) => {
        if (entry.isFolder) goToFolder([...trail, entry.name]);
        else openWorkRoute({ ...route, file: entry.name });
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
        void act(async () => { for (const file of Array.from(files)) await writeUpload(joinPath(here, file.name), file); });
        if (fileInput.current) fileInput.current.value = '';
    };

    if (file) {
        const back = () => { goToFolder(trail); void load(); };
        if (loadedPath !== here || loading) return <p className="p-4 text-sm" role="status">Loading file…</p>;
        const opened = entries.find((entry) => !entry.isFolder && entry.name === file);
        if (opened) return <DiskFileView key={opened.path} entry={opened} onBack={back} study={study} revision={fileRevision}
            onAddToChat={onAddToChat ? () => onAddToChat(opened) : undefined} />;
        return <div role="status" className="space-y-3 p-4 text-sm">
            <p>{error ?? 'This file is no longer in this folder.'}</p>
            <Button size="sm" onClick={back}>Back to folder</Button>
        </div>;
    }

    const materials = study ? entries.filter((entry) => entry.isFolder || ['md', 'txt'].includes(extOf(entry.name)) || isPreviewable(entry.name)) : entries;
    const present = [...new Set(materials.map(kindOf))].sort((a, b) => (a === 'Folder' ? -1 : b === 'Folder' ? 1 : a.localeCompare(b)));
    const needle = query.trim().toLowerCase();
    const shown = materials
        .filter((e) => !needle || e.name.toLowerCase().includes(needle))
        .filter((e) => !kinds.length || kinds.includes(kindOf(e)))
        .filter((e) => !sizes.length || (!e.isFolder && SIZES.some((s) => sizes.includes(s.id) && s.test(e.length))))
        .sort((a, b) => {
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
    const categories: MultiLevelCategory[] = [
        { id: 'kind', label: 'Kind', icon: NotebookIcons.Layers, isMultiSelect: true, selectedValue: kinds, options: present.map((k) => ({ value: k, label: k })), onSelect: (v) => toggleFilter('kinds', v) },
        { id: 'size', label: 'File size', icon: NotebookIcons.HardDrive, isMultiSelect: true, selectedValue: sizes, options: SIZES.map((s) => ({ value: s.id, label: s.label })), onSelect: (v) => toggleFilter('sizes', v) },
        { id: 'sort', label: 'Sort by', icon: NotebookIcons.ArrowDownWideNarrow, selectedValue: sort, options: SORTS.map((s) => ({ value: s.id, label: s.label })), onSelect: setSort },
    ];
    const addRow = 'w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 cursor-pointer whitespace-nowrap text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]';

    return <div ref={containerRef} data-work-split={showDetails ? '' : undefined} className={folderBrowserLayout(showDetails)}>
        <div className="flex min-h-0 min-w-0 flex-col">
        <div className={showDetails ? "shrink-0 pr-3" : "shrink-0"}>
        {header}
        {/* Where we are inside the project folder */}
        <nav className="mb-3 flex min-w-0 flex-wrap items-center gap-1 text-xs text-[var(--text-muted)]" aria-label="Folder path">
            {[rootName, ...trail].map((name, i) => <React.Fragment key={i}>
                {i > 0 && <NotebookIcons.ChevronRight className="h-3 w-3" />}
                <Button variant="bare" type="button" onClick={() => goToFolder(trail.slice(0, i))} className={`truncate max-w-[180px] cursor-pointer hover:text-[var(--text-primary)] ${i === trail.length ? 'font-semibold text-[var(--text-primary)]' : ''}`}>{name}</Button>
            </React.Fragment>)}
            <span className="ml-2 truncate text-px-10 opacity-70" title={here}>{here}</span>
        </nav>

        <div className="mb-4 flex items-center gap-2">
            {onAddToChat && <Button size="sm" variant="secondary" className="shrink-0"
                aria-label="Add current folder to chat" title="Add current folder to chat"
                onClick={() => onAddToChat({ path: here, name: trail.at(-1) ?? rootName, isFolder: true })}>
                <NotebookIcons.MessageSquare size={15} aria-hidden="true" />
            </Button>}
            <div className="min-w-0 flex-1 max-w-md">
                <Input sizeVariant="sm" className="!h-8" placeholder={study ? 'Search study materials…' : 'Search in this folder...'} value={query} onChange={(e) => setQuery(e.target.value)} leftIcon={<NotebookIcons.Search size="sm" />} wrapperClassName="w-full" />
            </div>
            <DiskViewMenu view={view} details={showDetails} onView={setView} onDetails={detailsAvailable ? () => {
                toggleDetails();
                setSelection(null);
            } : undefined} />
            <div className="ml-auto flex items-center gap-2">
                {study && <Button size="sm" onClick={newNote} disabled={busy > 0}>New note</Button>}
                <MultiLevelDropdown categories={categories} activeCount={kinds.length + sizes.length} onClearAll={clearFilters} iconOnly />
                <Button ref={addRef} size="sm" className="h-8 w-8 !px-0 justify-center" aria-label="Add" aria-expanded={addOpen} disabled={busy > 0} onClick={() => setAddOpen(!addOpen)}>
                    {busy > 0 ? <NotebookIcons.Loader2 size="sm" className="animate-spin" /> : <NotebookIcons.Plus size="sm" />}
                </Button>
                <ActionDropdown isOpen={addOpen} onClose={() => setAddOpen(false)} triggerRef={addRef} floating align="right" className="w-44 p-1.5">
                    {!study && <Button variant="bare" type="button" className={addRow} onClick={newNote}>
                        <NotebookIcons.FilePlus className="h-3.5 w-3.5 text-[var(--text-muted)]" />New page
                    </Button>}
                    <Button variant="bare" type="button" className={addRow} onClick={() => { setAddOpen(false); setNaming({ title: 'New folder', initial: '', action: 'Create', run: (n) => makeFolder(joinPath(here, n)) }); }}>
                        <NotebookIcons.FolderPlus className="h-3.5 w-3.5 text-[var(--text-muted)]" />New folder
                    </Button>
                    <Button variant="bare" type="button" className={addRow} onClick={() => { setAddOpen(false); fileInput.current?.click(); }}>
                        <NotebookIcons.Upload className="h-3.5 w-3.5 text-[var(--text-muted)]" />Upload
                    </Button>
                </ActionDropdown>
                <input ref={fileInput} type="file" multiple hidden onChange={(e) => upload(e.target.files)} />
            </div>
        </div>

        {error && <p className="mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</p>}
        </div>
        <div data-work-files className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-3">
        {loading && !entries.length ? <p className="py-12 text-center text-sm text-[var(--text-muted)]">Reading the folder…</p>
            : shown.length === 0 ? <p className="py-12 text-center text-sm text-[var(--text-muted)]">{materials.length ? 'Nothing here matches the search or filters.' : study ? 'Add a note or upload study materials.' : 'This folder is empty. Use + to write a page, make a folder or upload a file.'}</p>
            : <div className={`min-w-0 ${folderLayout[view]}`}>
                {view === 'list' && <FolderListHeader />}
                {shown.map((entry) => <Tile key={entry.path} entry={entry} view={view} selected={selection === entry.path}
                    onAddToChat={onAddToChat}
                    onSelect={showDetails ? () => setSelection(entry.path) : undefined} onOpen={() => open(entry)}
                    onRename={() => setNaming({ title: `Rename ${entry.isFolder ? 'folder' : 'file'}`, initial: entry.name, action: 'Rename', run: (n) => renamePath(entry.path, joinPath(here, n)) })}
                    onDelete={() => setDeleting(entry)} />)}
            </div>}
        </div>
        </div>
        {showDetails && <DiskDetails entry={shown.find((entry) => entry.path === selection)} onOpen={open}
            overview={{ path: here, name: trail.at(-1) ?? rootName, description: trail.length ? undefined : description,
                entries: materials, loading, loadTotals: loadDiskTotals }} />}

        <NameDialog value={naming} onClose={() => setNaming(null)} onSave={(name) => { const run = naming!.run; void act(() => run(name)); }} />
        <ConfirmationModal open={deleting !== null} isDestructive title={`Delete ${deleting?.isFolder ? 'folder' : 'file'} from disk?`}
            message={`"${deleting?.name}"${deleting?.isFolder ? ' and everything inside it' : ''} will be deleted from your computer.`}
            confirmText="Delete" cancelText="Cancel" onCancel={() => setDeleting(null)}
            onConfirm={() => { const target = deleting!; setDeleting(null); void act(() => removePath(target.path)); }} />
    </div>;
}
