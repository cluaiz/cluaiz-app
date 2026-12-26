import React, { useState, useEffect } from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { useChatStore } from '../../../store/chat/useChatStore';
import { artifactsOffered, useArtifactItems } from '../../../store/library/useArtifactItems';
import { pushChatRoute, pushViewRoute } from '../../../core/router';
import { useLibraryAssets } from '../hooks/useLibraryAssets';
import { LibraryAsset } from '../types';
import { openAttachmentInWorkspace } from '../../chat/utils/workspaceAttachmentOpener';
import { Dialog } from '@cluaiz/ui/overlay';
import { PageSkeleton, toast } from '@cluaiz/ui/feedback';
import { Button } from '@cluaiz/ui/button';
import {
    AssetGrid,
    AssetTable,
    LibraryCategoryTabs,
    downloadAsset,
    type AssetActions,
} from './LibraryAssetParts';
import { LibraryLayout } from './LibraryLayout';
import { LibraryPage } from './LibraryPage';

/** The Library with an Engine that keeps artifacts and an index of the sent files; with an older one, what the chats hold. */
export const LibraryHub: React.FC = () => {
    const offered = useArtifactItems(state => state.offered), epoch = useArtifactItems(state => state.epoch);
    const [asked, setAsked] = useState(-1);
    useEffect(() => { void artifactsOffered().then(() => setAsked(epoch)); }, [epoch]);
    if (offered) return <LibraryPage />;
    return offered === false || asked === epoch ? <ChatFilesLibrary /> : <PageSkeleton variant="cards" count={8} label="Loading the Library" />;
};

const ChatFilesLibrary: React.FC = () => {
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

    const setPreviewModalAsset = useLayoutStore(state => state.setPreviewModalAsset);
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [assetToDelete, setAssetToDelete] = useState<LibraryAsset | null>(null);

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
        <>
            <LibraryLayout title="Library" icon={Icons.Image} count={counts.all} units={['Asset', 'Assets']} placeholder="Search media, code, documents..."
                searchQuery={searchQuery} setSearchQuery={setSearchQuery} viewMode={viewMode} setViewMode={setViewMode} sortOption={sortOption} setSortOption={setSortOption}
                tabs={<LibraryCategoryTabs counts={counts} value={activeCategory} onChange={setActiveCategory} />} status={`Showing ${assets.length} of ${counts.all}`}>
                    {assets.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full min-h-[380px] text-center p-2xl">
                            <div className="w-16 h-16 rounded-[var(--radius-lg)] bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-center justify-center text-[var(--accent-color)] mb-lg shadow-[var(--shadow-sm)]">
                                <Icons.Image className="w-8 h-8 opacity-80" />
                            </div>
                            <h2 className="text-lg font-extrabold text-[var(--text-primary)] mb-xs">
                                {searchQuery ? 'No matching assets found' : 'Your Library is empty'}
                            </h2>
                            <p className="text-sm text-[var(--text-muted)] max-w-sm mb-5 leading-relaxed">
                                {searchQuery
                                    ? `No media or files matched "${searchQuery}". Try searching with another keyword.`
                                    : 'Images, videos, code files, and documents attached in any conversation will automatically appear here.'}
                            </p>
                            {searchQuery ? (
                                <Button variant="bare"
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="px-lg py-sm text-sm font-semibold rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-[var(--text-primary)] transition-colors cursor-pointer"
                                >
                                    Clear Search
                                </Button>
                            ) : (
                                <Button variant="bare"
                                    type="button"
                                    onClick={handleBackToChat}
                                    className="px-lg py-sm text-sm font-bold rounded-[var(--radius-md)] bg-[var(--accent-color)] text-[var(--accent-contrast,#ffffff)] hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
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
            </LibraryLayout>

            {/* Delete confirm */}
            <Dialog open={Boolean(assetToDelete)} size="sm" tone="danger"
                title="Delete from Library"
                description={(() => {
                    // usages has one entry per message, so count the chats, not the messages
                    const chatCount = new Set(assetToDelete?.usages.map(u => u.sessionId) ?? []).size;
                    return `Are you sure you want to remove "${assetToDelete?.name}"? It will be removed from ${chatCount > 1
                        ? `all ${chatCount} chats where it was attached`
                        : 'the chat where it was attached'
                        }.`;
                })()}
                onClose={() => setAssetToDelete(null)}
                actions={[
                    { label: 'Cancel', onClick: () => setAssetToDelete(null) },
                    { label: 'Delete', danger: true, onClick: confirmDelete },
                ]} />
        </>
    );
};
