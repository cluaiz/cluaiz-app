import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as NotebookIcons from '../icons';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../../../components/ui/Dialog';
import { ActionDropdown } from '../../../components/ui/dropdown/ActionDropdown';
import { ConfirmationModal } from '../../../components/ui/modal/ConfirmationModal';
import { MultiLevelDropdown, type MultiLevelCategory } from '../../../components/ui/dropdown';
import { ProjectIconPicker } from '../../projects/ProjectIcons';
import { type Notebook, useNotebookStore } from '../../../store/notebook/useNotebookStore';
import { readWorkFile } from '../../../store/notebook/workFiles';
import { toCssPx } from '../../../core/appZoom';
import { NotebookIcon, fromPickerValue, toPickerValue } from './NotebookIcon';
import { FolderArtwork } from './FolderArtwork';
import { WorkItemIcon } from './WorkItemIcon';
import { WorkPdfThumbnail } from './WorkPdfThumbnail';
import { DiskDetails, DiskViewMenu, FolderItemName, FolderListCells, FolderListHeader, folderBrowserLayout, folderItemClass, folderLayout, folderPreviewSize, getFolderTotals, useFolderDetailsLayout } from '../disk/DiskBrowserView';
import { SIZES, SORTS, useFolderPreferences, type DiskView } from '../folderPreferences';

/** What kind of row this is, in words: a folder, an editor page, or the uploaded file's type */
export function kindOf(item: Notebook): string {
    if (item.itemType === 'book') return 'Folder';
    if (!item.file) return 'Page';
    const ext = item.file.name.split('.').pop()?.toUpperCase();
    return ext && ext.length <= 5 ? ext : 'File';
}


/** A file-type icon, image, or first PDF page. */
function Preview({ item, compact = false, iconSize = 48 }: { item: Notebook; compact?: boolean; iconSize?: number }) {
    const [url, setUrl] = useState<string | null>(null);
    const [ready, setReady] = useState<string | null>(null);
    const file = item.file;
    useEffect(() => {
        if (!file) return;
        let active = true;
        setUrl(null);
        if (!file.type.startsWith('image/') && !(navigator.pdfViewerEnabled && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)))) return;
        let made: string | null = null;
        readWorkFile(file.id).then((blob) => {
            if (!active || !blob) return;
            made = URL.createObjectURL(blob);
            setUrl(made);
        }).catch(() => undefined);
        return () => { active = false; if (made) URL.revokeObjectURL(made); };
    }, [file]);
    const box = `${compact ? 'h-full' : 'h-32'} w-full overflow-hidden`;
    return <div className={`${box} relative`}>
        {(!url || ready !== url) && <div className="absolute inset-0 grid place-items-center" data-preview-fallback>
            <WorkItemIcon name={file?.name ?? `${item.title}.md`} size={iconSize} />
        </div>}
        {file && url && (file.type.startsWith('image/')
            ? <img src={url} alt="" className={`absolute inset-0 h-full w-full object-cover ${ready === url ? '' : 'opacity-0'}`}
                onLoad={() => setReady(url)} onError={() => setUrl(null)} />
            : <WorkPdfThumbnail name={item.title} url={url} ready={ready === url}
                onLoad={() => setReady(url)} onError={() => setUrl(null)} />)}
    </div>;
}

/** One tile: a preview, the name and kind, and a "⋯" menu (also on right-click, opened where the click was) */
function Row({ item, view, selected, onSelect, onOpen, onRename }: {
    item: Notebook; view: DiskView; selected: boolean; onSelect?: () => void;
    onOpen: () => void; onRename: () => void;
}) {
    const { deleteItem, getChildren } = useNotebookStore();
    const [menu, setMenu] = useState(false);
    const [at, setAt] = useState<{ x: number; y: number } | null>(null);
    const [confirm, setConfirm] = useState(false);
    const point = useRef<HTMLSpanElement>(null);
    const item_ = 'w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 cursor-pointer whitespace-nowrap';
    const children = item.itemType === 'book' ? getChildren(item.id) : [];
    const files = children.filter((child) => child.itemType === 'page');
    const recentFiles = files.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3);
    return <>
        <div data-work-item role="button" tabIndex={0} aria-label={item.title} aria-pressed={onSelect ? selected : undefined}
            onClick={selected ? onOpen : (onSelect ?? onOpen)}
            onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === 'Enter') onOpen();
                if (e.key === ' ') { e.preventDefault(); (onSelect ?? onOpen)(); }
            }}
            onContextMenu={(e) => { e.preventDefault(); setAt({ x: e.clientX, y: e.clientY }); setMenu(true); }}
            className={folderItemClass(view, selected)}>
            {view !== 'list' && <div className={`flex items-end justify-center ${folderPreviewSize[view]}`}>
            {item.itemType === 'book'
                ? <FolderArtwork files={recentFiles.map((child) => ({
                    name: child.file?.name || child.title,
                    preview: <Preview item={child} compact iconSize={24} />,
                }))} summary={{ files: files.length, folders: children.length - files.length }} status="No files" />
                : <Preview item={item} compact iconSize={view === 'large' ? 64 : 40} />}
            </div>}
            {view === 'list'
                ? <FolderListCells name={item.title} folder={item.itemType === 'book'} modified={item.updatedAt}
                    kind={kindOf(item)} bytes={item.file?.size} />
                : <FolderItemName name={item.file?.name ?? (item.itemType === 'page' ? `${item.title}.md` : item.title)} folder={item.itemType === 'book'} label={item.title} />}
        </div>
        {at && createPortal(<span ref={point} aria-hidden style={{ position: 'fixed', left: toCssPx(at.x), top: toCssPx(at.y), width: 0, height: 0 }} />, document.body)}
        <ActionDropdown isOpen={menu} onClose={() => setMenu(false)} triggerRef={point} floating align="left" className="w-44 p-1.5">
            <Button variant="bare" type="button" className={`${item_} text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]`} onClick={() => { setMenu(false); onOpen(); }}>
                <NotebookIcons.ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />Open
            </Button>
            <Button variant="bare" type="button" className={`${item_} text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]`} onClick={() => { setMenu(false); onRename(); }}>
                <NotebookIcons.Edit3 className="h-3.5 w-3.5 text-[var(--text-muted)]" />Rename
            </Button>
            <div className="my-1 h-px bg-[var(--border-color)]" />
            <Button variant="bare" type="button" className={`${item_} text-rose-400 hover:bg-rose-500/10`} onClick={() => { setMenu(false); setConfirm(true); }}>
                <NotebookIcons.Trash2 className="h-3.5 w-3.5" />Delete
            </Button>
        </ActionDropdown>
        <ConfirmationModal open={confirm} isDestructive title={`Delete ${kindOf(item) === 'Folder' ? 'folder' : 'page'}?`}
            message={item.itemType === 'book' ? `"${item.title}" and everything inside it will be deleted.` : `"${item.title}" will be deleted.`}
            confirmText="Delete" cancelText="Cancel" onConfirm={() => { deleteItem(item.id); setConfirm(false); }} onCancel={() => setConfirm(false)} />
    </>;
}

/** Make or rename a folder or page: an icon or emoji (pages that are uploaded files keep their file icon) and a name */
export function ItemDialog({ value, onClose, onSave }: {
    value: { kind: 'folder' | 'page'; item?: Notebook } | null; onClose: () => void; onSave: (title: string, icon: string) => void;
}) {
    const [title, setTitle] = useState('');
    const [icon, setIcon] = useState('Folder');
    useLayoutEffect(() => {
        if (!value) return;
        setTitle(value.item?.title ?? '');
        setIcon(value.item?.icon ? toPickerValue(value.item.icon) : value.kind === 'folder' ? 'Folder' : 'FileText');
    }, [value]);
    const isFile = Boolean(value?.item?.file);
    const word = value?.kind === 'folder' ? 'folder' : 'page';
    return <Dialog open={value !== null} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="p-6 max-w-sm bg-[var(--bg-secondary)]">
            <form onSubmit={(e) => { e.preventDefault(); if (title.trim()) { onSave(title.trim(), fromPickerValue(icon)); onClose(); } }}
                onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } }}>
                <DialogHeader><DialogTitle className="text-sm font-bold">{value?.item ? `Rename ${word}` : `New ${word}`}</DialogTitle></DialogHeader>
                <div className="flex items-center gap-3">
                    {!isFile && <ProjectIconPicker value={icon} onChange={setIcon} size="md" />}
                    <Input autoFocus required aria-label={`${word} name`} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder={`${word[0].toUpperCase()}${word.slice(1)} name`} />
                </div>
                <DialogFooter className="mt-5 flex items-center justify-end gap-2">
                    <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button type="submit" disabled={!title.trim()}>{value?.item ? 'Save' : 'Create'}</Button>
                </DialogFooter>
            </form>
        </DialogContent>
    </Dialog>;
}

const notebookEntry = (item: Notebook) => ({
    path: item.id, name: item.file?.name ?? item.title, isFolder: item.itemType === 'book', length: item.file?.size ?? 0,
    modified: new Date(item.updatedAt).toISOString(), created: new Date(item.createdAt).toISOString(),
});
const listNotebookContents = async (id: string) => useNotebookStore.getState().getChildren(id).map(notebookEntry);
async function loadNotebookTotals(id: string) {
    const { getChildren } = useNotebookStore.getState();
    const pending = [...getChildren(id)];
    const seen = new Set([id]);
    const entries: ReturnType<typeof notebookEntry>[] = [];
    while (pending.length) {
        const item = pending.pop()!;
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        entries.push(notebookEntry(item));
        if (item.itemType === 'book') pending.push(...getChildren(item.id));
    }
    return getFolderTotals(entries);
}

/**
 * Everything inside a folder as tiles, with a search box on the left and one Filter menu on the right: a sort
 * method, and several filters that can be combined (kind, made from the kinds really present, and file size).
 * Folders stay first whatever the sort.
 */
export function FolderGrid({ header, description, folder, items, onOpen, onRename, onNewPage, onNewFolder, onUpload, uploading }: {
    header?: React.ReactNode;
    description?: React.ReactNode;
    folder: Notebook;
    items: Notebook[]; onOpen: (item: Notebook) => void; onRename: (item: Notebook) => void;
    onNewPage: () => void; onNewFolder: () => void; onUpload: () => void; uploading: number;
}) {
    const [addOpen, setAddOpen] = useState(false);
    const addRef = useRef<HTMLButtonElement>(null);
    const addItem = 'w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 cursor-pointer whitespace-nowrap text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]';
    const [query, setQuery] = useState('');
    const { view, details, sort, kinds, sizes, setView, toggleDetails, setSort, toggleFilter, clearFilters } =
        useFolderPreferences(`notebook:${folder.id}`);
    const { containerRef, detailsAvailable, selection, setSelection } = useFolderDetailsLayout();
    const showDetails = detailsAvailable && details;
    const present = [...new Set(items.map(kindOf))].sort((a, b) => (a === 'Folder' ? -1 : b === 'Folder' ? 1 : a.localeCompare(b)));
    const active = kinds.length + sizes.length;
    const needle = query.trim().toLowerCase();
    const shown = items
        .filter((item) => !needle || `${item.title} ${item.file?.name ?? ''} ${item.textContent ?? ''}`.toLowerCase().includes(needle))
        .filter((item) => !kinds.length || kinds.includes(kindOf(item)))
        .filter((item) => !sizes.length || (item.file ? SIZES.some((s) => sizes.includes(s.id) && s.test(item.file!.size)) : false))
        .sort((a, b) => {
            if (a.itemType !== b.itemType) return a.itemType === 'book' ? -1 : 1;
            const bytes = (n: Notebook) => n.file?.size ?? 0;
            switch (sort) {
                case 'name_desc': return b.title.localeCompare(a.title);
                case 'newest': return b.updatedAt - a.updatedAt;
                case 'oldest': return a.updatedAt - b.updatedAt;
                case 'largest': return bytes(b) - bytes(a);
                case 'smallest': return bytes(a) - bytes(b);
                default: return a.title.localeCompare(b.title);
            }
        });
    const selected = shown.find((item) => item.id === selection);
    // The same filter menu as the Toolkit: one icon button, a category list, each category opening its options
    const categories: MultiLevelCategory[] = [
        { id: 'kind', label: 'Kind', icon: NotebookIcons.Layers, isMultiSelect: true, selectedValue: kinds,
            options: present.map((k) => ({ value: k, label: k })), onSelect: (value) => toggleFilter('kinds', value) },
        { id: 'size', label: 'File size', icon: NotebookIcons.HardDrive, isMultiSelect: true, selectedValue: sizes,
            options: SIZES.map((s) => ({ value: s.id, label: s.label })), onSelect: (value) => toggleFilter('sizes', value) },
        { id: 'sort', label: 'Sort by', icon: NotebookIcons.ArrowDownWideNarrow, selectedValue: sort,
            options: SORTS.map((s) => ({ value: s.id, label: s.label })), onSelect: setSort },
    ];

    return <div ref={containerRef} data-work-split={showDetails ? '' : undefined} className={folderBrowserLayout(showDetails)}>
        <div className="flex min-h-0 min-w-0 flex-col">
        <div className={showDetails ? "shrink-0 pr-3" : "shrink-0"}>
        {header}
        <div className="mb-4 flex items-center gap-2">
            <div className="min-w-0 flex-1 max-w-md">
                <Input sizeVariant="sm" className="!h-8" placeholder="Search in this folder..." value={query} onChange={(e) => setQuery(e.target.value)} leftIcon={<NotebookIcons.Search size="sm" />} wrapperClassName="w-full" />
            </div>
            <DiskViewMenu view={view} details={showDetails} onView={setView} onDetails={detailsAvailable ? () => {
                toggleDetails();
                setSelection(null);
            } : undefined} />
            <div className="ml-auto flex items-center gap-2">
                <MultiLevelDropdown categories={categories} activeCount={active} onClearAll={clearFilters} iconOnly />
                {/* One "+" for everything that adds: a page, a folder, or uploaded files */}
                <Button ref={addRef} size="sm" className="h-8 w-8 !px-0 justify-center" aria-label="Add" aria-expanded={addOpen} disabled={uploading > 0} onClick={() => setAddOpen(!addOpen)}>
                    {uploading > 0 ? <NotebookIcons.Loader2 size="sm" className="animate-spin" /> : <NotebookIcons.Plus size="sm" />}
                </Button>
                <ActionDropdown isOpen={addOpen} onClose={() => setAddOpen(false)} triggerRef={addRef} floating align="right" className="w-44 p-1.5">
                    <Button variant="bare" type="button" className={addItem} onClick={() => { setAddOpen(false); onNewPage(); }}><NotebookIcons.FilePlus className="h-3.5 w-3.5 text-[var(--text-muted)]" />New page</Button>
                    <Button variant="bare" type="button" className={addItem} onClick={() => { setAddOpen(false); onNewFolder(); }}><NotebookIcons.FolderPlus className="h-3.5 w-3.5 text-[var(--text-muted)]" />New folder</Button>
                    <Button variant="bare" type="button" className={addItem} onClick={() => { setAddOpen(false); onUpload(); }}><NotebookIcons.Upload className="h-3.5 w-3.5 text-[var(--text-muted)]" />Upload</Button>
                </ActionDropdown>
            </div>
        </div>
        </div>
        <div data-work-files className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-3">
        {shown.length === 0
            ? <p className="py-12 text-center text-sm text-[var(--text-muted)]">{items.length ? 'Nothing here matches the search or filters.' : 'This folder is empty. Use + to write a page, make a folder or upload a document.'}</p>
            : <div className={`min-w-0 ${folderLayout[view]}`}>
                {view === 'list' && <FolderListHeader />}
                {shown.map((item) => <Row key={item.id} item={item} view={view} selected={selection === item.id}
                    onSelect={showDetails ? () => setSelection(item.id) : undefined}
                    onOpen={() => onOpen(item)} onRename={() => onRename(item)} />)}
            </div>}
        </div>
        </div>
        {showDetails && <DiskDetails entry={selected && notebookEntry(selected)} read={listNotebookContents} showPath={false}
            overview={{ path: folder.id, name: folder.title, description, entries: items.map(notebookEntry), loadTotals: loadNotebookTotals }}
            preview={selected && <Preview item={selected} />} onOpen={() => { if (selected) onOpen(selected); }} />}
    </div>;
}
