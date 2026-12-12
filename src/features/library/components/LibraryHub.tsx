import React, { useState, useRef, useEffect } from 'react';
import * as Icons from '../../../../packages/sdk/src/icons/animated/named';
import { useIconHover } from '../../../../packages/sdk/src/icons/animated/named';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { useChatStore } from '../../../store/chat/useChatStore';
import { pushChatRoute, pushViewRoute } from '../../../core/router';
import { useLibraryAssets } from '../hooks/useLibraryAssets';
import { LibraryAsset } from '../types';
import { openAttachmentInWorkspace } from '../../chat/utils/workspaceAttachmentOpener';
import { WorkspaceEditorPane, CODE_WORKSPACE_ENABLED } from '../../workspace';
import { ResizableDivider } from '../../../components/ui/ResizableDivider';
import { ActionDropdown, ActionDropdownItem } from '../../../components/ui/dropdown/ActionDropdown';
import { ConfirmationModal } from '../../../components/ui/modal/ConfirmationModal';
import { Tooltip } from '../../../components/ui/tooltip';
import { toast } from '../../../components/ui/toast';
import { Button } from '../../../../packages/sdk/src/ui';
import { Input } from '../../../components/ui/Input';
import {
    AssetGrid,
    AssetTable,
    LibraryCategoryTabs,
    LibrarySortButton,
    LibraryViewToggle,
    SORT_OPTIONS,
    downloadAsset,
    type AssetActions,
} from './LibraryAssetParts';

// 💎 Interactive Header Branding with Parent Hover Animation
const LibraryHeaderBranding: React.FC<{ count: number }> = ({ count }) => {
    const { ref: iconRef, triggerProps } = useIconHover();
    return (
        <div {...triggerProps} className="flex items-center gap-2.5 shrink-0 group cursor-pointer">
            <div className="w-9 h-9 rounded-lg bg-[var(--accent-color)]/10 border border-[var(--accent-color)]/25 flex items-center justify-center text-[var(--accent-color)] shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                <Icons.Image ref={iconRef} className="w-5 h-5 text-[var(--accent-color)]" />
            </div>
            <div className="flex items-center gap-2 min-w-0">
                <h1 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] tracking-tight whitespace-nowrap">
                    Library
                </h1>
                <span className="text-px-10 font-mono font-bold px-2 py-0.5 rounded-full bg-[var(--accent-color)]/15 text-[var(--accent-color)] border border-[var(--accent-color)]/30 uppercase tracking-wider shrink-0 hidden xs:inline-block">
                    {count} {count === 1 ? 'Asset' : 'Assets'}
                </span>
            </div>
        </div>
    );
};

export const LibraryHub: React.FC = () => {
    const {
        assets,
        counts,
        searchQuery,
        setSearchQuery,
        activeCategory,
        setActiveCategory,
        sortOption,
        setSortOption,
        deleteAsset
    } = useLibraryAssets();

    const {
        splitPaneWidth: savedSplitPaneWidth,
        setSplitPaneWidth,
        splitReversed,
        toggleSplitReversed,
        setPreviewModalAsset
    } = useLayoutStore();

    // A width saved while the code workspace was on must not open it while it is hidden.
    const splitPaneWidth = CODE_WORKSPACE_ENABLED ? savedSplitPaneWidth : 100;
    const isSplitOpen = splitPaneWidth < 100;

    const containerRef = useRef<HTMLDivElement>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false);
    const [assetToDelete, setAssetToDelete] = useState<LibraryAsset | null>(null);

    // Split pane drag resize listener (when workspace is open)
    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!isDragging || !containerRef.current) return;
            const containerRect = containerRef.current.getBoundingClientRect();
            const relativeX = e.clientX - containerRect.left;
            const percentage = (relativeX / containerRect.width) * 100;

            const targetWidth = splitReversed ? 100 - percentage : percentage;
            if (targetWidth >= 20 && targetWidth <= 80) {
                setSplitPaneWidth(targetWidth);
            }
        };

        const handleMouseUp = () => {
            setIsDragging(false);
            document.body.style.cursor = 'default';
        };

        if (isDragging) {
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
            document.body.style.cursor = 'col-resize';
        }

        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, [isDragging, splitReversed, setSplitPaneWidth]);

    const handleBackToChat = () => {
        useLayoutStore.getState().setActiveView('chat');
        pushViewRoute('chat');
    };

    const handleJumpToChat = async (sessionId: string) => {
        await useChatStore.getState().switchSession(sessionId);
        useLayoutStore.getState().setActiveView('chat');
        pushChatRoute(sessionId);
    };

    const handleOpenInWorkspace = async (asset: LibraryAsset) => {
        try {
            await openAttachmentInWorkspace({
                name: asset.name,
                size: asset.size,
                type: asset.type,
                previewUrl: asset.previewUrl,
                pastedContent: asset.content
            });
        } catch (err) {
            console.error('Failed to open in workspace:', err);
        }
    };

    const confirmDelete = async () => {
        if (!assetToDelete) return;
        try {
            await deleteAsset(assetToDelete);
            toast.success(`Removed "${assetToDelete.name}" from Library`);
        } catch (err) {
            console.error('Failed to delete asset:', err);
            toast.error('Failed to delete asset');
        } finally {
            setAssetToDelete(null);
        }
    };

    const assetActions: AssetActions = {
        onPreview: (asset) => setPreviewModalAsset(asset),
        onOpenWorkspace: (asset) => void handleOpenInWorkspace(asset),
        onDownload: downloadAsset,
        onJumpToChat: (sessionId) => void handleJumpToChat(sessionId),
        onDelete: (asset) => setAssetToDelete(asset),
    };

    return (
        <div
            ref={containerRef}
            className={`flex-1 flex w-full h-full min-w-0 overflow-hidden relative ${splitReversed ? 'flex-row-reverse' : 'flex-row'
                }`}
            style={{ fontFamily: 'var(--font-family)' }}
        >
            {/* Primary Library Area */}
            <div
                style={{ width: splitPaneWidth < 100 ? `${splitPaneWidth}%` : '100%' }}
                className="h-full flex flex-col min-w-0 overflow-hidden bg-[var(--bg-primary)] text-[var(--text-primary)] select-none"
            >
                {/* Top Workspace Header Bar */}
                <header className="h-16 border-b border-[var(--border-color)]/80 bg-[var(--bg-secondary)]/80 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between gap-2 flex-shrink-0 z-20 min-w-0">
                    {/* Left: Library Branding (No Back Button) */}
                    <LibraryHeaderBranding count={counts.all} />

                    {/* Center: Large Prominent Search Bar */}
                    <div className="flex-1 max-w-sm sm:max-w-md mx-2 sm:mx-4 min-w-[90px]">
                        <Input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search media, code, documents..."
                            leftIcon={<Icons.Search className="w-3.5 h-3.5" />}
                            rightElement={searchQuery ? (
                                <Button variant="bare"
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                                    title="Clear search"
                                >
                                    <Icons.X className="w-3.5 h-3.5" />
                                </Button>
                            ) : undefined}
                        />
                    </div>

                    {/* Right Controls: Direct controls on wide space, 3-dots on narrow/split space */}
                    <div className="flex items-center gap-1.5 shrink-0">
                        {!isSplitOpen ? (
                            <>
                                <LibraryViewToggle className="hidden sm:flex" value={viewMode} onChange={setViewMode} />
                                <LibrarySortButton className="hidden sm:block" value={sortOption} onChange={setSortOption} />
                            </>
                        ) : null}

                        {/* 3-dots Menu Button: Active in split pane or on mobile (< 640px) */}
                        <div className={`relative ${!isSplitOpen ? 'sm:hidden' : 'block'}`}>
                            <Tooltip title="View & Sort options" position="bottom">
                                <Button variant="bare"
                                    type="button"
                                    onClick={() => setIsHeaderMenuOpen((prev) => !prev)}
                                    className="h-9 w-9 rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-[var(--text-primary)] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
                                >
                                    <Icons.MoreVertical className="w-4 h-4 text-[var(--text-muted)]" />
                                </Button>
                            </Tooltip>

                            <ActionDropdown
                                isOpen={isHeaderMenuOpen}
                                onClose={() => setIsHeaderMenuOpen(false)}
                                align="right"
                            >
                                <div className="px-2.5 py-1 text-px-10 font-mono text-[var(--text-muted)] uppercase border-b border-[var(--border-color)]/50">
                                    View Layout
                                </div>
                                <ActionDropdownItem
                                    active={viewMode === 'grid'}
                                    icon={<Icons.LayoutGrid className="w-4 h-4" size={16} />}
                                    onClick={() => {
                                        setViewMode('grid');
                                        setIsHeaderMenuOpen(false);
                                    }}
                                >
                                    Grid View
                                </ActionDropdownItem>
                                <ActionDropdownItem
                                    active={viewMode === 'list'}
                                    icon={<Icons.List className="w-4 h-4" size={16} />}
                                    onClick={() => {
                                        setViewMode('list');
                                        setIsHeaderMenuOpen(false);
                                    }}
                                >
                                    List View
                                </ActionDropdownItem>

                                <div className="px-2.5 py-1 text-px-10 font-mono text-[var(--text-muted)] uppercase border-b border-t border-[var(--border-color)]/50 mt-1">
                                    Sort By
                                </div>
                                {SORT_OPTIONS.map((opt) => (
                                    <ActionDropdownItem
                                        key={opt.id}
                                        active={sortOption === opt.id}
                                        icon={<opt.icon className="w-3.5 h-3.5" size={14} />}
                                        onClick={() => {
                                            setSortOption(opt.id);
                                            setIsHeaderMenuOpen(false);
                                        }}
                                    >
                                        {opt.label}
                                    </ActionDropdownItem>
                                ))}
                            </ActionDropdown>
                        </div>
                    </div>
                </header>

                {/* Subheader: Category Segmented Tabs */}
                <div className="px-3 sm:px-6 py-2 border-b border-[var(--border-color)]/70 bg-[var(--bg-secondary)]/30 flex items-center justify-between gap-2 flex-shrink-0">
                    <LibraryCategoryTabs counts={counts} value={activeCategory} onChange={setActiveCategory} />

                    <div className="text-xs text-[var(--text-muted)] font-mono shrink-0 hidden sm:block">
                        Showing {assets.length} of {counts.all}
                    </div>
                </div>

                {/* Main Content Area: Responsive Fluid Grid */}
                <div className="flex-1 overflow-y-auto p-6">
                    {assets.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full min-h-[380px] text-center p-8">
                            <div className="w-16 h-16 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-center text-[var(--accent-color)] mb-4 shadow-sm">
                                <Icons.Image className="w-8 h-8 opacity-80" />
                            </div>
                            <h2 className="text-base font-extrabold text-[var(--text-primary)] mb-1">
                                {searchQuery ? 'No matching assets found' : 'Your Library is empty'}
                            </h2>
                            <p className="text-xs text-[var(--text-muted)] max-w-sm mb-5 leading-relaxed">
                                {searchQuery
                                    ? `No media or files matched "${searchQuery}". Try searching with another keyword.`
                                    : 'Images, videos, code files, and documents attached in any conversation will automatically appear here.'}
                            </p>
                            {searchQuery ? (
                                <Button variant="bare"
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="px-4 py-2 text-xs font-semibold rounded-lg border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-[var(--text-primary)] transition-colors cursor-pointer"
                                >
                                    Clear Search
                                </Button>
                            ) : (
                                <Button variant="bare"
                                    type="button"
                                    onClick={handleBackToChat}
                                    className="px-4 py-2 text-xs font-bold rounded-lg bg-[var(--accent-color)] text-[var(--accent-contrast,#ffffff)] hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
                                >
                                    Go to Chat
                                </Button>
                            )}
                        </div>
                    ) : viewMode === 'grid' ? (
                        <AssetGrid assets={assets} actions={assetActions} />
                    ) : (
                        <AssetTable assets={assets} actions={assetActions} />
                    )}
                </div>
            </div>

            {/* Right: Workspace Split Pane (Only visible when user explicitly opens it) */}
            {splitPaneWidth < 100 && (
                <>
                    <ResizableDivider
                        onMouseDown={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                        }}
                        centerAction={{
                            icon: <Icons.ArrowLeftRight className="w-3.5 h-3.5" />,
                            tooltip: splitReversed ? "Swap Layout (Library on Left)" : "Swap Layout (Library on Right)",
                            onClick: () => toggleSplitReversed()
                        }}
                    />


                    <div
                        style={{ width: `${100 - splitPaneWidth}%` }}
                        className="h-full flex flex-col bg-[var(--bg-secondary)] overflow-hidden z-10"
                    >
                        <WorkspaceEditorPane />
                    </div>
                </>
            )}

            {/* Reusable ConfirmationModal for Deletion */}
            <ConfirmationModal
                open={Boolean(assetToDelete)}
                title="Delete from Library"
                message={(() => {
                    // usages has one entry per message, so count the chats, not the messages
                    const chatCount = new Set(assetToDelete?.usages.map(u => u.sessionId) ?? []).size;
                    return `Are you sure you want to remove "${assetToDelete?.name}"? It will be removed from ${chatCount > 1
                        ? `all ${chatCount} chats where it was attached`
                        : 'the chat where it was attached'
                        }.`;
                })()}
                confirmText="Delete"
                cancelText="Cancel"
                isDestructive={true}
                onConfirm={confirmDelete}
                onCancel={() => setAssetToDelete(null)}
            />
        </div>
    );
};
