import React, { useMemo, useRef, useState } from 'react';
import { Icons } from '../../components/animate-ui/icons';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useLayoutStore } from '../../store/ui/useLayoutStore';
import {
    useChatProjectsStore,
    fileToProjectAttachment,
    type ChatProject,
    type ChatProjectAttachment,
} from '../../store/chat/useChatProjectsStore';
import { openAttachmentInWorkspace } from '../chat/utils/workspaceAttachmentOpener';
import type { LibraryAsset, LibraryCategory, LibrarySortOption } from '../library/types';
import {
    AssetGrid,
    AssetTable,
    LibraryCategoryTabs,
    LibrarySortButton,
    LibraryViewToggle,
    countLibraryAssets,
    downloadAsset,
    filterLibraryAssets,
    type AssetActions,
} from '../library/components/LibraryAssetParts';

const MEDIA_RE = /\.(png|jpe?g|webp|gif|svg|bmp|ico|tiff|mp4|webm|mov|mkv)$/i;

/** A project file in the Library's asset shape, so the Library cards, table and preview modal show it. */
function toAsset(att: ChatProjectAttachment): LibraryAsset {
    const type = att.type || 'application/octet-stream';
    const isMedia = type.startsWith('image/') || type.startsWith('video/') || MEDIA_RE.test(att.name);
    return {
        id: att.id,
        name: att.name,
        size: att.size,
        type,
        previewUrl: att.dataUri,
        content: att.textContent,
        category: isMedia ? 'media' : 'files',
        extension: att.name.includes('.') ? att.name.split('.').pop()!.toLowerCase() : '',
        usages: [],
        latestTimestamp: att.addedAt,
    };
}

/** The project's files with the Library look: All / Media / Files tabs, search, sort, grid or list. */
export const ProjectFilesPanel: React.FC<{ project: ChatProject }> = ({ project }) => {
    const addAttachments = useChatProjectsStore((s) => s.addAttachments);
    const removeAttachment = useChatProjectsStore((s) => s.removeAttachment);
    const [category, setCategory] = useState<LibraryCategory>('all');
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState<LibrarySortOption>('newest');
    const [view, setView] = useState<'grid' | 'list'>('grid');
    const [dragDepth, setDragDepth] = useState(0);
    const [reading, setReading] = useState(false);
    const [readError, setReadError] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const all = useMemo(() => project.attachments.map(toAsset), [project.attachments]);
    const shown = useMemo(() => filterLibraryAssets(all, category, query, sort), [all, category, query, sort]);
    const counts = useMemo(() => countLibraryAssets(all), [all]);

    const addFiles = async (files: FileList | null) => {
        if (!files || files.length === 0) return;
        setReading(true);
        setReadError(null);
        try {
            addAttachments(project.id, await Promise.all(Array.from(files).map(fileToProjectAttachment)));
        } catch (error) {
            setReadError(`Could not read a file: ${String(error)}`);
        } finally {
            setReading(false);
            if (inputRef.current) inputRef.current.value = '';
        }
    };

    const actions: AssetActions = {
        onPreview: (asset) => useLayoutStore.getState().setPreviewModalAsset(asset),
        onOpenWorkspace: (asset) => void openAttachmentInWorkspace({
            name: asset.name, size: asset.size, type: asset.type, previewUrl: asset.previewUrl, pastedContent: asset.content,
        }),
        onDownload: downloadAsset,
        onJumpToChat: () => {},
        onDelete: (asset) => removeAttachment(project.id, asset.id),
    };

    const dragging = dragDepth > 0;

    return (
        <div
            className={`relative space-y-3 rounded-2xl ${dragging ? 'outline-2 outline-dashed outline-[var(--accent-color)] outline-offset-4' : ''}`}
            onDragEnter={(e) => { e.preventDefault(); setDragDepth((d) => d + 1); }}
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={() => setDragDepth((d) => Math.max(0, d - 1))}
            onDrop={(e) => { e.preventDefault(); setDragDepth(0); void addFiles(e.dataTransfer.files); }}
        >
            <div className="flex flex-wrap items-center gap-2">
                <LibraryCategoryTabs counts={counts} value={category} onChange={setCategory} />
                <Input
                    wrapperClassName="flex-1 min-w-[140px]"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search files..."
                    leftIcon={<Icons.Search className="w-3.5 h-3.5" />}
                />
                <LibrarySortButton value={sort} onChange={setSort} />
                <LibraryViewToggle value={view} onChange={setView} />
                <Button size="sm" onClick={() => inputRef.current?.click()} disabled={reading} className="gap-1.5 !h-9">
                    <Icons.Plus className="w-3.5 h-3.5" />
                    {reading ? 'Reading...' : 'Add files'}
                </Button>
                <input ref={inputRef} type="file" multiple className="hidden" onChange={(e) => void addFiles(e.target.files)} />
            </div>

            {readError && <p role="alert" className="text-px-11 text-[var(--status-error)]">{readError}</p>}

            {shown.length > 0 ? (
                view === 'grid' ? <AssetGrid assets={shown} actions={actions} /> : <AssetTable assets={shown} actions={actions} />
            ) : (
                <button
                    type="button"
                    onClick={() => (query ? setQuery('') : inputRef.current?.click())}
                    className="w-full py-12 rounded-2xl border border-dashed border-[var(--border-color)] flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer hover:border-[var(--accent-color)]/60 hover:bg-[var(--bg-tertiary)]/40 transition-colors"
                >
                    <Icons.UploadCloud className="w-5 h-5 text-[var(--text-muted)]" />
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                        {query ? `No files match "${query}". Click to clear the search.` : 'Drop files here or click to add them'}
                    </span>
                    {!query && <span className="text-px-11 text-[var(--text-muted)]">Every chat in this project gets these files</span>}
                </button>
            )}
        </div>
    );
};
