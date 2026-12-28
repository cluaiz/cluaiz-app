import React, { useEffect, useRef, useState } from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { useIconHover } from '@cluaiz/ui/icon';
import { FileIcon } from 'react-material-icon-theme';
import { CODE_WORKSPACE_ENABLED } from '../../workspace';
import { useProjectStore } from '../../../store/workspace/useProjectStore';
import { Dropdown, DropdownItem } from '@cluaiz/ui/select';
import { Tooltip } from '@cluaiz/ui/feedback';
import { toast } from '@cluaiz/ui/feedback';
import { Button } from '@cluaiz/ui/button';
import { kindWord, whenWords } from '../libraryList';
import { inTurn } from '../cardPreview';
import { AssetPreview } from './AssetPreview';
import type { LibraryAsset, LibraryCategory, LibrarySortOption } from '../types';

// Shared pieces of the Library page: category tabs, sort, view toggle, asset grid and table. The Library page
// and the project Files panel both use them, so assets look and behave the same in both places.

export function formatBytes(bytes?: number | null): string {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function formatDate(timestamp: number): string {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    if (isToday) {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export const SORT_OPTIONS: ReadonlyArray<{ id: LibrarySortOption; label: string; icon: React.ComponentType<{ className?: string; size?: number }> }> = [
    { id: 'newest', label: 'Newest First', icon: Icons.ClockArrowDown },
    { id: 'oldest', label: 'Oldest First', icon: Icons.ClockArrowUp },
    { id: 'largest', label: 'Size (Largest)', icon: Icons.HardDrive },
    { id: 'name', label: 'Name (A-Z)', icon: Icons.ArrowUpAZ },
];

/** Category filter, search and sort, used by the Library page and project files. */
export function filterLibraryAssets(all: LibraryAsset[], category: LibraryCategory, query: string, sort: LibrarySortOption): LibraryAsset[] {
    let result = category === 'all' ? all : all.filter((a) => a.category === category);
    const q = query.toLowerCase().trim();
    if (q) {
        result = result.filter((a) =>
            a.name.toLowerCase().includes(q) ||
            a.extension.toLowerCase().includes(q) ||
            Boolean(a.project?.toLowerCase().includes(q)) ||
            a.usages.some((u) => u.sessionTitle.toLowerCase().includes(q)));
    }
    return [...result].sort((a, b) => {
        switch (sort) {
            case 'oldest': return a.latestTimestamp - b.latestTimestamp;
            case 'largest': return b.size - a.size;
            case 'name': return a.name.localeCompare(b.name);
            default: return b.latestTimestamp - a.latestTimestamp;
        }
    });
}

export function countLibraryAssets(all: LibraryAsset[]): Record<LibraryCategory, number> {
    const media = all.filter((a) => a.category === 'media').length;
    return { all: all.length, media, files: all.length - media };
}

/** Saves an asset to disk from its data URL or its text content. */
export function downloadAsset(asset: LibraryAsset) {
    const href = asset.previewUrl
        || (asset.content !== undefined ? URL.createObjectURL(new Blob([asset.content], { type: 'text/plain' })) : null);
    if (!href) {
        toast.info('No direct download available for this file.');
        return;
    }
    try {
        const a = document.createElement('a');
        a.href = href;
        a.download = asset.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast.success(`Downloaded ${asset.name}`);
    } catch (err) {
        console.error('Download error:', err);
        toast.error('Failed to download asset');
    } finally {
        if (!asset.previewUrl) URL.revokeObjectURL(href);
    }
}

/** The picture of an asset; one that must be read first waits until it is near the screen. */
const AssetPicture: React.FC<{ asset: LibraryAsset; className: string }> = ({ asset, className }) => {
    const { previewUrl, thumb } = asset;
    const [read, setRead] = useState<string>();
    const place = useRef<HTMLSpanElement>(null), reader = useRef(thumb);
    reader.current = thumb;
    // A list that is made again brings a new `thumb` for the same picture, which must not be read again
    const readable = !previewUrl && Boolean(thumb);
    useEffect(() => {
        if (!readable || !place.current) return;
        let gone = false, address: string | undefined;
        const near = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            near.disconnect();
            void inTurn(() => reader.current!(), () => !gone).then(found => { if (!found) return; if (gone) URL.revokeObjectURL(found); else setRead(address = found); }, () => { /* The file type is shown */ });
        }, { rootMargin: '200px' });
        near.observe(place.current);
        return () => { gone = true; near.disconnect(); setRead(undefined); if (address) URL.revokeObjectURL(address); };
    }, [readable, asset.id, asset.item?.version]);
    const source = previewUrl ?? read;
    return source ? <img src={source} alt={asset.name} className={className} onError={event => { event.currentTarget.style.display = 'none'; }} />
        : <span ref={place}><FileIcon fileName={asset.name} fileExtension={asset.extension || 'file'} size={26} /></span>;
};

/** One All / Media / Files tab button with its count. */
export const CategoryTabButton: React.FC<{
    label: string;
    count: number;
    icon: React.ComponentType<any>;
    isActive: boolean;
    onClick: () => void;
}> = ({ label, count, icon: IconComponent, isActive, onClick }) => {
    const { ref: iconRef, triggerProps } = useIconHover();
    return (
        <Button variant="bare"
            type="button"
            onClick={onClick}
            aria-pressed={isActive}
            {...triggerProps}
            className={`shrink-0 whitespace-nowrap px-md sm:px-lg py-1.5 rounded-[var(--radius-md)] text-sm font-semibold transition-all flex items-center gap-sm cursor-pointer ${
                isActive
                    ? 'bg-[var(--accent-color)] text-[var(--accent-contrast,#ffffff)] shadow-[var(--shadow-sm)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
            }`}
        >
            <IconComponent ref={iconRef} className="w-3.5 h-3.5" />
            <span>{label}</span>
            {count > 0 && <span
                className={`text-px-9.5 font-mono px-1.5 py-0.2 rounded-full font-bold ${
                    isActive
                        ? 'bg-black/25 text-[var(--accent-contrast,#ffffff)]'
                        : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)] border border-[var(--border-color)]/60'
                }`}
            >
                {count}
            </span>}
        </Button>
    );
};

export const LibraryCategoryTabs: React.FC<{
    counts: Record<LibraryCategory, number>;
    value: LibraryCategory;
    onChange: (category: LibraryCategory) => void;
}> = ({ counts, value, onChange }) => (
    <div className="flex items-center p-xs rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] shadow-xs">
        {(
            [
                { id: 'all', label: 'All', icon: Icons.Layers },
                { id: 'media', label: 'Media', icon: Icons.Image },
                { id: 'files', label: 'Files', icon: Icons.FileText },
            ] as const
        ).map((tab) => (
            <CategoryTabButton
                key={tab.id}
                label={tab.label}
                count={counts[tab.id]}
                icon={tab.icon}
                isActive={value === tab.id}
                onClick={() => onChange(tab.id)}
            />
        ))}
    </div>
);

export const LibraryViewToggle: React.FC<{ value: 'grid' | 'list'; onChange: (mode: 'grid' | 'list') => void; className?: string }> = ({ value, onChange, className = '' }) => (
    <div className={`flex items-center p-0.5 rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-tertiary)]/50 ${className}`}>
        {([['grid', 'Grid View', Icons.LayoutGrid], ['list', 'List View', Icons.List]] as const).map(([mode, title, ModeIcon]) => (
            <Tooltip key={mode} title={title} position="bottom">
                <Button variant="bare"
                    type="button"
                    aria-label={title}
                    onClick={() => onChange(mode)}
                    className={`p-1.5 rounded-[var(--radius-md)] transition-all cursor-pointer ${
                        value === mode
                            ? 'bg-[var(--accent-color)] text-[var(--accent-contrast,#ffffff)] shadow-xs font-bold'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                >
                    <ModeIcon className="w-4 h-4" size={16} />
                </Button>
            </Tooltip>
        ))}
    </div>
);

export const LibrarySortButton: React.FC<{ value: LibrarySortOption; onChange: (sort: LibrarySortOption) => void; className?: string; options?: typeof SORT_OPTIONS }> = ({ value, onChange, className = '', options = SORT_OPTIONS }) => {
    const current = options.find((o) => o.id === value) ?? SORT_OPTIONS[0];
    const label = current.label;
    const CurrentIcon = current.icon;
    return (
        <div className={`relative ${className}`}>
            <Dropdown align="end" panelClassName="w-44" value={value} onChange={next => onChange(next as LibrarySortOption)}
                options={options.map(opt => ({ value: opt.id, label: opt.label, icon: opt.icon }))} trigger={<Button variant="bare"
                type="button"
                className="h-9 px-md rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-sm text-[var(--text-primary)] flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                title={`Sort: ${label}`}
            >
                {/* The selected order's own icon; the old ArrowUpDown (a Lottie animation) drew nothing until hovered */}
                <CurrentIcon className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" size={14} />
                <span className="text-[var(--text-muted)] hidden md:inline">Sort:</span>
                <span className="font-semibold">{label}</span>
                <Icons.ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
            </Button>} />
        </div>
    );
};

/** The rows of a menu that opens with its first row in focus, so the arrow keys and Enter work: the Dropdown does that only for `options`. */
export const MenuRows: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const place = useRef<HTMLDivElement>(null);
    useEffect(() => {
        // The panel is hidden until it has its place
        const frame = requestAnimationFrame(() => place.current?.querySelector<HTMLElement>('.ui-dd-item')?.focus({ preventScroll: true }));
        return () => cancelAnimationFrame(frame);
    }, []);
    return <div ref={place} className="contents">{children}</div>;
};

/** The "..." menu of one asset (card and table share it). */
interface AssetActionMenuProps {
    asset: LibraryAsset;
    isOpen: boolean;
    onToggle: () => void;
    onClose: () => void;
    onPreview: () => void;
    onOpenWorkspace: () => void;
    onDownload: () => void;
    onJumpToChat: (sessionId: string) => void;
    onDelete: () => void;
    /** Rows in place of the usual ones */
    rows?: React.ReactNode;
    variant?: 'overlay' | 'default';
}

export const AssetActionMenu: React.FC<AssetActionMenuProps> = ({
    asset,
    isOpen,
    onToggle,
    onClose,
    onPreview,
    onOpenWorkspace,
    onDownload,
    onJumpToChat,
    onDelete,
    rows,
    variant = 'overlay',
}) => {
    const triggerRef = useRef<HTMLButtonElement>(null);
    const hasLinkedWorkspace = useProjectStore((s) =>
        CODE_WORKSPACE_ENABLED && Boolean(s.activeProjectId && s.projects[s.activeProjectId] && s.isWorkspaceOpen)
    );
    const usages = asset.usages || [];
    const hasMultipleUsages = usages.length > 1;
    const hasSingleUsage = usages.length === 1;
    const primaryUsage = usages[0];

    const triggerButtonClass =
        variant === 'overlay'
            ? 'w-7 h-7 rounded-full bg-black/60 hover:bg-black/75 flex items-center justify-center text-white/90 hover:text-white backdrop-blur-md border border-white/10 transition-colors cursor-pointer shadow-xs'
            : 'w-7 h-7 rounded-full hover:bg-[var(--state-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer';

    return (
        <div className="relative inline-block text-left" onClick={(e) => e.stopPropagation()}>
            <Button variant="bare"
                ref={triggerRef}
                type="button"
                onClick={(e) => {
                    e.stopPropagation();
                    onToggle();
                }}
                className={triggerButtonClass}
                title="More options"
            >
                <Icons.Lucide.MoreVertical className="w-3.5 h-3.5" />
            </Button>

            <Dropdown open={isOpen} onOpenChange={open => { if (!open) onClose(); }} anchorRef={triggerRef} align="end">
                <MenuRows>{rows ?? <>
                <DropdownItem
                    icon={<Icons.Lucide.Eye className="w-3.5 h-3.5" />}
                    onClick={onPreview}
                >
                    Preview
                </DropdownItem>

                {hasLinkedWorkspace && (
                <DropdownItem
                    icon={<Icons.Lucide.ExternalLink className="w-3.5 h-3.5" />}
                    onClick={onOpenWorkspace}
                >
                    Open in Workspace
                </DropdownItem>
                )}

                {asset.previewUrl && (
                    <DropdownItem
                        icon={<Icons.Lucide.Download className="w-3.5 h-3.5" />}
                        onClick={onDownload}
                    >
                        Download
                    </DropdownItem>
                )}

                {hasSingleUsage && primaryUsage ? (
                    <DropdownItem
                        icon={<Icons.Lucide.MessageSquare className="w-3.5 h-3.5" />}
                        onClick={() => onJumpToChat(primaryUsage.sessionId)}
                    >
                        View in Chat ({primaryUsage.sessionTitle})
                    </DropdownItem>
                ) : hasMultipleUsages ? (
                    <>
                        <div className="px-2.5 py-xs text-2xs font-mono text-[var(--text-muted)] uppercase border-t border-[var(--border-color)]/50 mt-xs">
                            Referenced Chats ({usages.length})
                        </div>
                        {usages.map((u, uIdx) => (
                            <DropdownItem
                                key={`${u.sessionId}_${uIdx}`}
                                icon={<Icons.Lucide.MessageSquare className="w-3.5 h-3.5" />}
                                onClick={() => onJumpToChat(u.sessionId)}
                            >
                                {u.sessionTitle}
                            </DropdownItem>
                        ))}
                    </>
                ) : null}

                <div role="separator" className="ui-dd-separator" />

                <DropdownItem
                    danger
                    icon={<Icons.Lucide.Trash2 className="w-3.5 h-3.5 text-[var(--status-error)]" />}
                    onClick={onDelete}
                >
                    Delete
                </DropdownItem>
                </>}</MenuRows>
            </Dropdown>
        </div>
    );
};

/** The star and the pin before a name. */
const AssetMarks: React.FC<{ asset: LibraryAsset }> = ({ asset }) => <>
    {asset.pinned && <Icons.Lucide.Pin className="mr-1 inline h-3 w-3 align-[-1px] text-[var(--text-muted)]" aria-label="Pinned" />}
    {asset.starred && <Icons.Lucide.Star className="mr-1 inline h-3 w-3 align-[-1px] fill-current text-[var(--text-muted)]" aria-label="Starred" />}
</>;

/** Who it is from, and its project. Nothing for a file of a list that does not say it. */
const AssetOrigin: React.FC<{ asset: LibraryAsset }> = ({ asset }) => {
    if (!asset.item && !asset.file) return null;
    const Icon = asset.item ? Icons.Lucide.Sparkles : Icons.Lucide.Send;
    return <p className="flex min-w-0 items-center gap-xs text-sm text-[var(--text-muted)]">
        <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /><span className="shrink-0">{asset.item ? 'Made by AI' : 'Sent by you'}</span>
        {asset.project && <span className="min-w-0 truncate" title={asset.project}>in {asset.project}</span>}
    </p>;
};

/** One asset as a card: what is in it, its name, kind, time and origin, and a "..." menu. */
interface AssetCardProps {
    asset: LibraryAsset;
    isActionDropdownOpen: boolean;
    onToggleActionDropdown: () => void;
    onCloseActionDropdown: () => void;
    onPreview: () => void;
    onOpenWorkspace: () => void;
    onDownload: () => void;
    onJumpToChat: (sessionId: string) => void;
    onDelete: () => void;
    menuRows?: React.ReactNode;
}

export const AssetCard: React.FC<AssetCardProps> = ({
    asset,
    isActionDropdownOpen,
    onToggleActionDropdown,
    onCloseActionDropdown,
    onPreview,
    onOpenWorkspace,
    onDownload,
    onJumpToChat,
    onDelete,
    menuRows,
}) => {
    return (
        <div
            className={`group rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:border-[var(--accent-color)]/60 hover:shadow-[var(--shadow-overlay)] transition-all duration-normal flex min-w-0 flex-col relative ${
                isActionDropdownOpen ? 'z-dropdown' : 'z-base'
            }`}
        >
            {/* Top Right Standard 3-dots Menu */}
            <div className="absolute top-2 right-2 z-30">
                <AssetActionMenu
                    asset={asset}
                    isOpen={isActionDropdownOpen}
                    onToggle={onToggleActionDropdown}
                    onClose={onCloseActionDropdown}
                    onPreview={onPreview}
                    onOpenWorkspace={onOpenWorkspace}
                    onDownload={onDownload}
                    onJumpToChat={onJumpToChat}
                    onDelete={onDelete}
                    rows={menuRows}
                />
            </div>

            <div data-asset-preview className="aspect-[16/10] w-full cursor-pointer overflow-hidden rounded-t-[var(--radius-lg)] bg-[var(--bg-tertiary)]" onClick={onPreview}>
                <AssetPreview asset={asset} />
            </div>
            <div className="flex flex-1 flex-col gap-xs border-t border-[var(--border-color)] p-md">
                <Button variant="bare" type="button" data-asset-name onClick={onPreview} title={asset.name}
                    className="line-clamp-2 cursor-pointer text-left text-base font-semibold leading-snug text-[var(--text-primary)] [overflow-wrap:anywhere]">
                    <AssetMarks asset={asset} />{asset.name}
                </Button>
                <p className="mt-auto truncate text-sm text-[var(--text-secondary)]" title={formatBytes(asset.size)}>{[kindWord(asset), whenWords(asset.latestTimestamp)].filter(Boolean).join(' · ')}</p>
                <AssetOrigin asset={asset} />
            </div>
        </div>
    );
};

export interface AssetActions {
    onPreview: (asset: LibraryAsset) => void;
    onOpenWorkspace: (asset: LibraryAsset) => void;
    onDownload: (asset: LibraryAsset) => void;
    onJumpToChat: (sessionId: string) => void;
    onDelete: (asset: LibraryAsset) => void;
    /** The rows of the "..." menu, in place of the usual ones */
    menu?: (asset: LibraryAsset) => React.ReactNode;
}

/** Responsive grid of asset cards. */
export const AssetGrid: React.FC<{ assets: LibraryAsset[]; actions: AssetActions }> = ({ assets, actions }) => {
    const [openActionId, setOpenActionId] = useState<string | null>(null);
    const run = (fn: () => void) => () => { setOpenActionId(null); fn(); };
    return (
        <div className="grid gap-lg" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 17rem), 1fr))' }}>
            {assets.map((asset) => (
                <AssetCard
                    key={asset.id}
                    asset={asset}
                    isActionDropdownOpen={openActionId === asset.id}
                    onToggleActionDropdown={() => setOpenActionId(openActionId === asset.id ? null : asset.id)}
                    onCloseActionDropdown={() => setOpenActionId(null)}
                    onPreview={run(() => actions.onPreview(asset))}
                    onOpenWorkspace={run(() => actions.onOpenWorkspace(asset))}
                    onDownload={run(() => actions.onDownload(asset))}
                    onJumpToChat={(sessionId) => { setOpenActionId(null); actions.onJumpToChat(sessionId); }}
                    onDelete={run(() => actions.onDelete(asset))}
                    menuRows={actions.menu?.(asset)}
                />
            ))}
        </div>
    );
};

/** Table of assets (list view): name, category, size, chats, date and the "..." menu. */
export const AssetTable: React.FC<{ assets: LibraryAsset[]; actions: AssetActions; showChatUsage?: boolean }> = ({ assets, actions, showChatUsage = true }) => {
    const [openChatId, setOpenChatId] = useState<string | null>(null);
    const [openActionId, setOpenActionId] = useState<string | null>(null);
    return (
        <div className="border border-[var(--border-color)] rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] p-xs shadow-xs">
            <table className="w-full text-left text-sm">
                <thead className="text-[var(--text-muted)] font-semibold">
                    <tr>
                        <th className="py-md px-lg">Name</th>
                        <th className="py-md px-lg hidden sm:table-cell">Kind</th>
                        <th className="py-md px-lg hidden md:table-cell">Size</th>
                        {showChatUsage && <th className="py-md px-lg hidden lg:table-cell">Used in Chat(s)</th>}
                        <th className="py-md px-lg hidden md:table-cell">Date</th>
                        <th className="py-md px-lg text-right">Actions</th>
                    </tr>
                </thead>
                <tbody className="text-[var(--text-secondary)]">
                    {assets.map((asset) => {
                        const usages = asset.usages || [];
                        const hasMultipleUsages = usages.length > 1;
                        const hasSingleUsage = usages.length === 1;
                        const primaryUsage = usages[0];
                        const isChatDropdownOpen = openChatId === asset.id;
                        const isActionDropdownOpen = openActionId === asset.id;

                        return (
                            <tr
                                key={asset.id}
                                className="group transition-colors hover:bg-[var(--state-hover)] [&>td:first-child]:rounded-l-[var(--radius-md)] [&>td:last-child]:rounded-r-[var(--radius-md)]"
                            >
                                {/* 1. Name with Large Prominent Preview Thumbnail */}
                                <td className="py-md px-lg font-semibold text-[var(--text-primary)]">
                                    <div className="flex items-center gap-3.5 max-w-xs md:max-w-md truncate">
                                        <div
                                            className="shrink-0 flex items-center justify-center w-12 h-12 rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] overflow-hidden border border-[var(--border-color)] shadow-xs cursor-pointer group-hover:border-[var(--accent-color)]/50 transition-colors"
                                            onClick={() => actions.onPreview(asset)}
                                            title="Click to preview"
                                        >
                                            {asset.thumb || (asset.category === 'media' && asset.previewUrl) ? (
                                                <AssetPicture asset={asset} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-slow" />
                                            ) : (
                                                <FileIcon
                                                    fileName={asset.name}
                                                    fileExtension={asset.extension || 'file'}
                                                    size={26}
                                                />
                                            )}
                                        </div>
                                        <div className="flex flex-col min-w-0">
                                            <span
                                                className="truncate cursor-pointer hover:text-[var(--accent-color)] font-bold text-sm"
                                                onClick={() => actions.onPreview(asset)}
                                                title={asset.name}
                                            >
                                                <AssetMarks asset={asset} />{asset.name}
                                            </span>
                                            <span className="truncate text-sm font-normal text-[var(--text-muted)] md:hidden">{whenWords(asset.latestTimestamp)}</span>
                                            <AssetOrigin asset={asset} />
                                        </div>
                                    </div>
                                </td>

                                {/* 2. Category Pill (hidden on <640px) */}
                                <td className="py-md px-lg hidden sm:table-cell">
                                    {kindWord(asset)}
                                </td>

                                {/* 3. Size (hidden on <768px) */}
                                <td className="py-md px-lg text-sm tabular-nums hidden md:table-cell">
                                    {formatBytes(asset.size)}
                                </td>

                                {/* 4. Chat Link (hidden on <1024px; accessible via 3-dots on smaller screens) */}
                                {showChatUsage && <td className="py-md px-lg hidden lg:table-cell">
                                    <div className="relative">
                                        {hasMultipleUsages ? (
                                            <>
                                                <Dropdown open={isChatDropdownOpen} onOpenChange={open => setOpenChatId(open ? asset.id : null)} align="start" trigger={<Button variant="bare"
                                                    type="button"
                                                    className="flex items-center gap-1.5 px-sm py-xs rounded-[var(--radius-md)] bg-[var(--bg-tertiary)] hover:bg-[var(--accent-color)]/10 text-[var(--accent-color)] text-sm font-medium cursor-pointer"
                                                >
                                                    <Icons.Layers className="w-3.5 h-3.5 shrink-0" />
                                                    <span>{usages.length} chats</span>
                                                    <Icons.ChevronDown className="w-3 h-3 opacity-60" />
                                                </Button>}>
                                                    {usages.map((u, uIdx) => (
                                                        <DropdownItem
                                                            key={`${u.sessionId}_${uIdx}`}
                                                            icon={
                                                                <Icons.MessageSquare className="w-3.5 h-3.5" />
                                                            }
                                                            onClick={() => { setOpenChatId(null); actions.onJumpToChat(u.sessionId); }}
                                                        >
                                                            {u.sessionTitle}
                                                        </DropdownItem>
                                                    ))}
                                                </Dropdown>
                                            </>
                                        ) : hasSingleUsage && primaryUsage ? (
                                            <Button variant="bare"
                                                type="button"
                                                onClick={() => actions.onJumpToChat(primaryUsage.sessionId)}
                                                className="flex items-center gap-1.5 text-sm text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors cursor-pointer truncate max-w-[200px]"
                                                title={`Switch to ${primaryUsage.sessionTitle}`}
                                            >
                                                <Icons.MessageSquare className="w-3.5 h-3.5 text-[var(--accent-color)] shrink-0" />
                                                <span className="truncate">
                                                    {primaryUsage.sessionTitle}
                                                </span>
                                            </Button>
                                        ) : (
                                            <div className="flex items-center gap-xs text-xs text-[var(--text-muted)] opacity-60">
                                                <Icons.MessageSquare className="w-3 h-3 shrink-0 opacity-40" />
                                                <span>No chat</span>
                                            </div>
                                        )}
                                    </div>
                                </td>}

                                {/* 5. Date (hidden on <768px) */}
                                <td className="py-md px-lg text-sm hidden md:table-cell">
                                    {whenWords(asset.latestTimestamp)}
                                </td>

                                {/* 6. Action 3-dots Menu */}
                                <td className="py-md px-lg text-right">
                                    <AssetActionMenu
                                        variant="default"
                                        asset={asset}
                                        isOpen={isActionDropdownOpen}
                                        onToggle={() => setOpenActionId(isActionDropdownOpen ? null : asset.id)}
                                        onClose={() => setOpenActionId(null)}
                                        onPreview={() => { setOpenActionId(null); actions.onPreview(asset); }}
                                        onOpenWorkspace={() => { setOpenActionId(null); actions.onOpenWorkspace(asset); }}
                                        onDownload={() => { setOpenActionId(null); actions.onDownload(asset); }}
                                        onJumpToChat={(sessionId) => { setOpenActionId(null); actions.onJumpToChat(sessionId); }}
                                        onDelete={() => { setOpenActionId(null); actions.onDelete(asset); }}
                                        rows={actions.menu?.(asset)}
                                    />
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
};
