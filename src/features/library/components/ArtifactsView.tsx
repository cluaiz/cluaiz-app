import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Lucide } from '@cluaiz/ui/icon';
import { loadArtifacts, refreshArtifacts, useArtifactItems } from '../../../store/library/useArtifactItems';
import { useListedChats } from '../../../store/chat/listedChats';
import { useNotebookStore } from '../../../store/notebook/useNotebookStore';
import { loadWorkProjects } from '../../../store/notebook/workProjects';
import { useLayoutStore } from '../../../store/ui/useLayoutStore';
import { pushViewRoute } from '../../../core/router';
import { openWorkRoute, PERSONAL_VIEW } from '../../notebook/workNavigation';
import { artifactParts, firstOf, type ArtifactGroup } from '../artifactList';
import { withPreview } from '../cardPreview';
import { belongsTo, type ArtifactHome } from '../homeArtifacts';
import { filtered, madeAsset } from '../libraryList';
import type { LibraryAsset } from '../types';
import { AppCard, FileRow } from './ArtifactCards';
import { APP_GRID, ArtifactsFrame, ArtifactsPlaceholder } from './ArtifactsFrame';
import { ItemView } from './ItemView';
import { filterLibraryAssets, formatBytes } from './LibraryAssetParts';
import { useItemActions } from './useItemActions';

/** Drawn at first. More apps come with a button, since the files stand under them; more files when the end comes near */
const APPS = 12, FILES = 40;

interface ArtifactsViewProps {
    openId?: string;
    onOpen: (id: string | null) => void;
    home?: ArtifactHome;
    onBack?: () => void;
}

/** What the AI made, to use: websites and apps large, the files under them by project. */
export function ArtifactsView({ openId, onOpen, home, onBack }: ArtifactsViewProps) {
    // The list stays behind an open item, so its search and place are still there
    return <div className="relative flex h-full min-h-0 w-full min-w-0 flex-1">
        <div className="flex min-w-0 flex-1" inert={Boolean(openId) || undefined}><ArtifactList home={home} onBack={onBack} onOpen={onOpen} /></div>
        {openId && <div className="absolute inset-0 z-30 flex flex-col bg-[var(--bg-primary)]"><ItemView key={openId} id={openId} onBack={() => onOpen(null)} /></div>}
    </div>;
}

const Heading = ({ children }: { children: React.ReactNode }) => <h2 className="mb-sm text-base font-semibold text-[var(--text-primary)]">{children}</h2>;

function ArtifactList({ home, onBack, onOpen }: Omit<ArtifactsViewProps, 'openId'>) {
    const items = useArtifactItems(state => state.items), status = useArtifactItems(state => state.status), error = useArtifactItems(state => state.error), epoch = useArtifactItems(state => state.epoch);
    // Not drawn again for each word of an answer that is written meanwhile
    const chats = useListedChats(), projects = useNotebookStore(state => state.notebooks);
    const [query, setQuery] = useState(''), [inTrash, setInTrash] = useState(false);
    const { menu, dialogs } = useItemActions({ open: onOpen });
    useEffect(() => { void refreshArtifacts(); }, [epoch]);
    // Only for the names of the projects; without them the items still stand
    useEffect(() => { if (!Object.keys(useNotebookStore.getState().notebooks).length) void loadWorkProjects().catch(() => undefined); }, [epoch]);

    const homeId = home?.projectId, inHome = Boolean(home);
    const everything = useMemo(() => {
        const names = { chat: (chat: string) => chats[chat]?.title, project: (project: string) => projects[project]?.title };
        return Object.values(items).filter(item => !inHome || belongsTo({ projectId: homeId, name: '' }, item)).map(item => withPreview(madeAsset(item, names)));
    }, [items, chats, projects, inHome, homeId]);
    const shown = useMemo(() => filterLibraryAssets(filtered(everything, inTrash ? 'trash' : 'all'), 'all', query, 'newest'), [everything, inTrash, query]);
    const { apps, groups } = useMemo(() => inTrash ? { apps: [], groups: [{ projectId: null, latest: 0, assets: shown }] } : artifactParts(shown), [shown, inTrash]);

    const [mostApps, setMostApps] = useState(APPS), [mostFiles, setMostFiles] = useState(FILES), end = useRef<HTMLDivElement>(null);
    useEffect(() => { setMostApps(APPS); setMostFiles(FILES); }, [query, inTrash]);
    const rest = groups.reduce((sum, { assets }) => sum + assets.length, 0) > mostFiles;
    useEffect(() => {
        if (!rest || !end.current) return;
        const near = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) setMostFiles(now => now + FILES); }, { rootMargin: '400px' });
        near.observe(end.current);
        return () => near.disconnect();
    }, [rest, mostFiles]);

    const startChat = () => {
        if (homeId) return openWorkRoute({ viewId: 'all', projectId: homeId, area: 'chats', chatId: null });
        useLayoutStore.getState().setActiveView('chat');
        pushViewRoute('chat');
    };
    const props = (asset: LibraryAsset) => ({ asset, onOpen: () => onOpen(asset.id), menu: menu(asset.item!) });
    const headOf = ({ projectId }: ArtifactGroup) => {
        const name = projectId ? projects[projectId]?.title : 'Personal';
        if (inTrash || inHome || !name) return inTrash ? null : inHome ? 'Files' : 'Another project';
        return <Button variant="bare" type="button" className="cursor-pointer hover:text-[var(--accent-color)] hover:underline" title={`Open ${name}`}
            onClick={() => openWorkRoute(projectId ? { viewId: 'all', projectId } : { viewId: PERSONAL_VIEW })}>{name}</Button>;
    };
    const loading = status === 'idle' || status === 'loading';
    const empty = query ? { title: 'Nothing matches', description: `Nothing here has "${query}" in its name, project or chat.`, action: <Button type="button" size="sm" variant="secondary" onClick={() => setQuery('')}>Clear search</Button> }
        : inTrash ? { title: 'Trash is empty' }
            : { title: 'No artifacts yet', description: `Ask in ${homeId ? `a chat of ${home!.name}` : 'a chat'} for a website, an app or a document. It is saved here by itself.`, action: <Button type="button" onClick={startChat}>Start a chat</Button> };
    return <ArtifactsFrame title={inTrash ? 'Trash' : undefined} place={home?.name} query={query} onQuery={setQuery}
        onBack={inTrash ? () => setInTrash(false) : onBack} backLabel={inTrash ? 'Back to Artifacts' : undefined}
        actions={!inTrash && <IconButton size="sm" aria-label="Trash" title="Trash" onClick={() => setInTrash(true)}><Lucide.Trash2 aria-hidden="true" /></IconButton>}>
        {status === 'failed' && <div role="alert" className="flex items-center gap-sm rounded-[var(--radius-md)] border border-[var(--border-color)] px-md py-sm text-sm text-[var(--text-secondary)]">
            <span className="min-w-0 flex-1">The list could not be read: {error}</span><Button type="button" size="sm" variant="secondary" onClick={() => void loadArtifacts()}>Try again</Button>
        </div>}
        {!shown.length ? loading ? <ArtifactsPlaceholder /> : status !== 'failed' && <EmptyState className="min-h-[60vh]" {...empty} /> : <>
            {inTrash && <p role="status" className="text-sm text-[var(--text-muted)]">{shown.length} in Trash · {formatBytes(shown.reduce((sum, { size }) => sum + size, 0))}</p>}
            {apps.length > 0 && <section aria-label="Websites and apps">
                <Heading>Websites and apps</Heading>
                <div className={APP_GRID}>{apps.slice(0, mostApps).map(asset => <AppCard key={asset.id} {...props(asset)} withProject={!inHome} />)}</div>
                {apps.length > mostApps && <Button type="button" size="sm" variant="secondary" className="mt-md" onClick={() => setMostApps(mostApps + APPS)}>Show {Math.min(APPS, apps.length - mostApps)} more of {apps.length}</Button>}
            </section>}
            {firstOf(groups, mostFiles).map(group => {
                const head = headOf(group);
                return <section key={group.projectId ?? ''} data-artifact-group={group.projectId ?? 'personal'}>
                    {head && <Heading>{head}</Heading>}
                    <ul className="divide-y divide-[var(--border-color)] border-t border-[var(--border-color)]">{group.assets.map(asset => <FileRow key={asset.id} {...props(asset)} withProject={inTrash && !inHome} />)}</ul>
                </section>;
            })}
            {rest && <div ref={end} aria-hidden="true" className="h-px" />}
        </>}
        {dialogs}
    </ArtifactsFrame>;
}
