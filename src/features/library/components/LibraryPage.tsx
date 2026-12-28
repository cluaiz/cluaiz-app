import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as Icons from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { Dialog } from '@cluaiz/ui/overlay';
import { Dropdown, DropdownItem } from '@cluaiz/ui/select';
import { EmptyState, toast } from '@cluaiz/ui/feedback';
import { loadArtifacts, refreshArtifacts, useArtifactItems } from '../../../store/library/useArtifactItems';
import { useListedChats } from '../../../store/chat/listedChats';
import { useNotebookStore } from '../../../store/notebook/useNotebookStore';
import { loadWorkProjects } from '../../../store/notebook/workProjects';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { pushViewRoute } from '../../../core/router';
import { openWorkRoute } from '../../notebook/workNavigation';
import { openChatAt } from '../../chat/utils/openChatAt';
import { useSentFiles } from '../hooks/useSentFiles';
import { belongsTo, type ArtifactHome } from '../homeArtifacts';
import { countGroups, filtered, madeAsset, sentAssets, sentKey, type LibraryFilter } from '../libraryList';
import { withPreview } from '../cardPreview';
import { removeSent, sentContent, sentPicture } from '../sentFile';
import { LIBRARY_SEARCH } from '../searchEvent';
import type { LibraryAsset, LibraryGroup, LibrarySortOption } from '../types';
import { ItemView } from './ItemView';
import { CardsPlaceholder, TabsPlaceholder } from './LibraryOpening';
import { LibraryLayout } from './LibraryLayout';
import { AssetGrid, AssetTable, CategoryTabButton, downloadAsset, filterLibraryAssets, formatBytes, type AssetActions } from './LibraryAssetParts';
import { downloadItem, tried, useItemActions } from './useItemActions';

const TABS: { id: 'all' | LibraryGroup; label: string; icon: React.ComponentType<any> }[] = [
    { id: 'all', label: 'All', icon: Icons.Layers },
    { id: 'pages', label: 'Websites and apps', icon: Icons.Globe },
    { id: 'documents', label: 'Documents', icon: Icons.FileText },
    { id: 'pictures', label: 'Pictures', icon: Icons.Image },
    { id: 'data', label: 'Data', icon: Icons.Table },
];
const FILTERS: { id: LibraryFilter; label: string; icon: React.ComponentType<any> }[] = [
    { id: 'all', label: 'Everything', icon: Icons.Lucide.Layers },
    { id: 'made', label: 'Made by AI', icon: Icons.Lucide.Sparkles },
    { id: 'sent', label: 'Sent by you', icon: Icons.Lucide.Send },
    { id: 'starred', label: 'Starred', icon: Icons.Lucide.Star },
    { id: 'trash', label: 'Trash', icon: Icons.Lucide.Trash2 },
];
/** Drawn at first, and added each time the end of the list comes near */
const STEP = 60;

interface LibraryPageProps {
    /** Only what the AI made: the Artifacts page */
    made?: boolean;
    /** The item that is open; without `onOpen` the page keeps it itself */
    openId?: string;
    onOpen?: (id: string | null) => void;
    /** Only what belongs to this project, or to Personal; `onBack` leads there */
    home?: ArtifactHome;
    onBack?: () => void;
}

/** Everything the AI made and every file the user sent, in one list. The Artifacts page is the same list without the sent files. */
export const LibraryPage: React.FC<LibraryPageProps> = ({ made = false, openId, onOpen, home, onBack }) => {
    const [ownId, setOwnId] = useState<string | null>(null);
    const open = onOpen ?? setOwnId, id = onOpen ? openId : ownId;
    useEffect(() => {
        if (!id) return;
        const close = () => open(null);
        document.addEventListener(LIBRARY_SEARCH, close);
        return () => document.removeEventListener(LIBRARY_SEARCH, close);
    }, [id, open]);
    // The list stays behind an open item, so its search and place are still there
    return <div className="relative flex h-full min-h-0 w-full min-w-0 flex-1">
        <LibraryList made={made} home={home} onBack={onBack} onOpen={open} hidden={Boolean(id)} />
        {id && <div className="absolute inset-0 z-30 flex flex-col bg-[var(--bg-primary)]"><ItemView key={id} id={id} onBack={() => open(null)} /></div>}
    </div>;
};

function LibraryList({ made, home, onBack, onOpen, hidden }: Pick<LibraryPageProps, 'home' | 'onBack'> & { made: boolean; onOpen: (id: string) => void; hidden: boolean }) {
    const { items, status, error, epoch } = useArtifactItems();
    // Not drawn again for each word of an answer that is written meanwhile
    const chats = useListedChats(), projects = useNotebookStore(state => state.notebooks);
    const sent = useSentFiles(!made, epoch);
    const [query, setQuery] = useState(''), [tab, setTab] = useState<'all' | LibraryGroup>('all');
    const [filter, setFilter] = useState<LibraryFilter>('all');
    const [sort, setSort] = useState<LibrarySortOption>('newest'), [view, setView] = useState<'grid' | 'list'>('grid');
    const [removing, setRemoving] = useState<LibraryAsset | null>(null);
    const { menu, dialogs } = useItemActions({ open: onOpen });
    useEffect(() => { void refreshArtifacts(); }, [epoch]);
    // Only for the names of the projects; without them the entries still stand
    useEffect(() => { if (!Object.keys(useNotebookStore.getState().notebooks).length) void loadWorkProjects().catch(() => undefined); }, [epoch]);

    const homeId = home?.projectId, inHome = Boolean(home), homeName = home?.name ?? '';
    const everything = useMemo(() => {
        // Inside a home every entry is of that home: its name on each card says nothing
        const names = { chat: (chat: string) => chats[chat]?.title, project: (project: string) => inHome ? undefined : projects[project]?.title };
        const here = Object.values(items).filter(item => !inHome || belongsTo({ projectId: homeId, name: homeName }, item));
        return [...here.map(item => madeAsset(item, names)), ...sentAssets(sent.files, names, sentPicture, chat => chats[chat]?.engineProjectId)].map(withPreview);
    }, [items, sent.files, chats, projects, inHome, homeId, homeName]);
    const picked = useMemo(() => filtered(everything, filter), [everything, filter]);
    const counts = useMemo(() => countGroups(picked), [picked]);
    const total = useMemo(() => filtered(everything, 'all').length, [everything]);
    const shown = useMemo(() => filterLibraryAssets(tab === 'all' ? picked : picked.filter(({ group }) => group === tab), 'all', query, sort), [picked, tab, query, sort]);

    const [drawn, setDrawn] = useState(STEP), end = useRef<HTMLDivElement>(null);
    useEffect(() => setDrawn(STEP), [tab, filter, query, sort]);
    const rest = shown.length > drawn;
    useEffect(() => {
        if (!rest || !end.current) return;
        const near = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) setDrawn(now => now + STEP); }, { rootMargin: '400px' });
        near.observe(end.current);
        return () => near.disconnect();
    }, [rest, drawn]);

    const place = (asset: LibraryAsset) => openChatAt(asset.usages[0].sessionId, asset.usages[0].messageId);
    const preview = async (asset: LibraryAsset) => {
        if (asset.item) return onOpen(asset.item.id);
        const read = await sentContent(asset);
        if (read) useLayoutStore.getState().setPreviewModalAsset(read);
        else await place(asset);
    };
    const download = async (asset: LibraryAsset) => {
        if (asset.item) return downloadItem(asset.item);
        const read = await sentContent(asset);
        if (read) downloadAsset(read);
    };
    const inChat = (asset: LibraryAsset, chatId: string) => void openChatAt(chatId, asset.usages.find(usage => usage.sessionId === chatId)?.messageId);
    const icon = 'h-3.5 w-3.5';
    const actions: AssetActions = {
        onPreview: asset => void tried(preview(asset)),
        onOpenWorkspace: () => undefined,
        onDownload: asset => void tried(download(asset)),
        onJumpToChat: chatId => void openChatAt(chatId),
        onDelete: setRemoving,
        menu: asset => asset.item ? menu(asset.item) : <>
            {(asset.file?.ref || asset.file?.url) && <>
                <DropdownItem icon={<Icons.Lucide.Eye className={icon} />} onClick={() => void tried(preview(asset))}>Open</DropdownItem>
                <DropdownItem icon={<Icons.Lucide.Download className={icon} />} onClick={() => void tried(download(asset))}>Download</DropdownItem>
            </>}
            {[...new Map(asset.usages.map(usage => [usage.sessionId, usage])).values()].map((usage, _, all) =>
                <DropdownItem key={usage.sessionId} icon={<Icons.Lucide.MessageSquare className={icon} />} onClick={() => inChat(asset, usage.sessionId)}>
                    {all.length > 1 ? usage.sessionTitle : 'Open chat'}</DropdownItem>)}
            <div role="separator" className="ui-dd-separator" />
            <DropdownItem danger icon={<Icons.Lucide.Trash2 className={icon} />} onClick={() => setRemoving(asset)}>Delete</DropdownItem>
        </>,
    };
    const remove = async (asset: LibraryAsset) => {
        setRemoving(null);
        const { file: gone } = asset;
        if (!gone || !await tried(removeSent(gone, asset.usages))) return;
        const places = new Set(asset.usages.map(usage => `${usage.sessionId}\n${usage.messageId}`));
        sent.forget(file => sentKey(file) === sentKey(gone) && places.has(`${file.session_id}\n${file.message_id}`));
        toast.success(`"${asset.name}" is removed`);
    };

    const inTrash = filter === 'trash';
    const startChat = () => {
        if (home?.projectId) return openWorkRoute({ viewId: 'all', projectId: home.projectId, area: 'chats', chatId: null });
        useLayoutStore.getState().setActiveView('chat');
        pushViewRoute('chat');
    };
    // A tab with nothing in it is not offered
    const tabs = TABS.filter(({ id }) => id === 'all' || id === tab || counts[id] > 0);
    const empty = query ? { title: 'Nothing matches', description: `Nothing here has "${query}" in its name, project or chat.` }
        : inTrash ? { title: 'Trash is empty', description: 'What you move to Trash waits here until you restore it or delete it forever.' }
            : filter === 'starred' ? { title: 'Nothing is starred', description: 'Star an item in its menu to find it here.' }
                : tab !== 'all' && picked.length ? { title: `No ${TABS.find(({ id }) => id === tab)!.label.toLowerCase()} here`, description: 'The other tabs have items.' }
                    : filter === 'sent' ? { title: 'No files from you yet', description: 'Every file and picture you send in a chat is listed here by itself.' }
                        : { title: made ? 'No artifacts yet' : 'Nothing here yet', start: true, description: `Ask in ${home?.projectId ? `a chat of ${home.name}` : 'a chat'} for a website, a document or a drawing. It is saved here by itself${made ? '.' : ', and so is every file you send.'}` };

    const loading = status === 'idle' || status === 'loading' || sent.loading;
    const problem = status === 'failed' ? error : sent.error;
    const size = inTrash ? shown.reduce((sum, asset) => sum + asset.size, 0) : 0;
    const filters = made ? FILTERS.filter(({ id }) => id !== 'made' && id !== 'sent') : FILTERS;
    const now = FILTERS.find(({ id }) => id === filter)!, FilterIcon = now.icon;
    const chatCount = removing ? new Set(removing.usages.map(usage => usage.sessionId)).size : 0;
    return <div className="flex min-w-0 flex-1" inert={hidden || undefined}>
        <LibraryLayout onBack={onBack} place={home?.name} title={made ? 'Artifacts' : 'Library'} icon={made ? Icons.Layers as typeof Icons.Image : Icons.Image} count={total} units={['Item', 'Items']}
            placeholder={made ? 'Search artifacts' : 'Search the Library'}
            searchQuery={query} setSearchQuery={setQuery} viewMode={view} setViewMode={setView} sortOption={sort} setSortOption={setSort}
            tabs={loading && !everything.length ? <TabsPlaceholder /> : tabs.length > 1 && <div className="flex max-w-full items-center overflow-x-auto p-xs rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] shadow-xs">
                {tabs.map(({ id, label, icon }) => <CategoryTabButton key={id} label={label} count={counts[id]} icon={icon} isActive={tab === id} onClick={() => setTab(id)} />)}
            </div>}
            status={<span role="status">{inTrash ? `${shown.length} in Trash · ${formatBytes(size)}` : shown.length === total ? '' : `Showing ${shown.length} of ${total}`}{sent.building && !inTrash ? `${shown.length === total ? '' : ' · '}Reading older chats` : ''}</span>}
            controls={<Dropdown align="end" panelClassName="w-44" value={filter} onChange={next => setFilter(next as LibraryFilter)}
                options={filters.map(({ id, label, icon }) => ({ value: id, label, icon }))}
                trigger={<Button variant="bare" type="button" title={`Show: ${now.label}`}
                    className="h-9 px-md rounded-[var(--radius-md)] border border-[var(--border-color)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-tertiary)] text-sm text-[var(--text-primary)] flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs">
                    <FilterIcon className="w-3.5 h-3.5 shrink-0 text-[var(--accent-color)]" /><span className="font-semibold">{now.label}</span>
                    <Icons.ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" /></Button>} />}>
            {problem && <div role="alert" className="mb-lg flex items-center gap-sm rounded-[var(--radius-md)] border border-[var(--border-color)] px-md py-sm text-sm text-[var(--text-secondary)]">
                <span className="min-w-0 flex-1">{status === 'failed' ? 'What the AI made could not be read' : 'The sent files could not be read'}: {problem}</span>
                <Button type="button" size="sm" variant="secondary" onClick={() => { if (status === 'failed') void loadArtifacts(); if (sent.error) sent.again(); }}>Try again</Button>
            </div>}
            {shown.length ? view === 'grid' ? <AssetGrid assets={shown.slice(0, drawn)} actions={actions} /> : <AssetTable assets={shown.slice(0, drawn)} actions={actions} />
                : loading ? <CardsPlaceholder label="Loading the list" />
                    : !problem && <EmptyState className="min-h-[380px]" icon={query ? <Icons.Search /> : <FilterIcon />}
                        title={empty.title} description={empty.description}
                        action={query ? <Button type="button" size="sm" variant="secondary" onClick={() => setQuery('')}>Clear search</Button>
                            : 'start' in empty ? <Button type="button" onClick={startChat}>Start a chat</Button> : undefined} />}
            {rest && <div ref={end} aria-hidden="true" className="h-px" />}
        </LibraryLayout>
        {dialogs}
        <Dialog open={Boolean(removing)} size="sm" tone="danger" title="Delete from Library" onClose={() => setRemoving(null)}
            description={`"${removing?.name}" will be removed from ${chatCount > 1 ? `the ${chatCount} chats it was sent in` : 'the chat it was sent in'}. This cannot be undone.`}
            actions={[{ label: 'Cancel', onClick: () => setRemoving(null) }, { label: 'Delete', danger: true, onClick: () => { if (removing) void remove(removing); } }]} />
    </div>;
}
