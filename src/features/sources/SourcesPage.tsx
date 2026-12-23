import { useCallback, useEffect, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { PageSkeleton, toast } from '@cluaiz/ui/feedback';
import { Trash2 } from '@cluaiz/ui/icon';
import { Dialog } from '@cluaiz/ui/overlay';
import { errorMessage } from '../../api/client/errors';
import { DiskFolder, type DiskLook } from '../notebook/disk/DiskFolder';
import type { DiskEntry } from '../notebook/disk/diskApi';
import { FolderPath } from '../notebook/disk/FolderPath';
import type { WorkRoute } from '../notebook/workNavigation';
import { addSourceMenu, openSources } from './addSourceMenu';
import { deleteSource } from './add';
import { ApiPage } from './ApiPage';
import { changeSource, countInside, countSources, FOLDERS, listSources, readSource, sourceFolder, sourcesFolder, type Place } from './disk';
import { shortTitle, siteTitle } from './crawl';
import { FindMore } from './FindMore';
import { kindOf, type Home } from './kinds';
import { KIND_LOOK } from './look';
import { NewApi } from './NewApi';
import { NewWebsite } from './NewWebsite';
import { PageView } from './PageView';
import { afterRemoving, FIND, placeOf } from './place';
import type { SavedPage, Source } from './record';
import { removePage } from './refresh';
import { WebsitePage } from './WebsitePage';

/** `sources` of a home: `websites` and `apis` as folders, and a page for each source, for adding one and for a copied page */
export function SourcesPage({ home, route, onBack }: { home: Home; route: WorkRoute; onBack: () => void }) {
    const [state, setState] = useState<{ sources: Source[]; broken: Place[] } | null>(null);
    const [error, setError] = useState('');
    const [removing, setRemoving] = useState<(Place & { name: string }) | null>(null);
    const [busy, setBusy] = useState(false);
    /** Counts the sources removed here, so the folder is read again after each */
    const [changes, setChanges] = useState(0);
    const load = useCallback(() => listSources(home.base).then(next => { setState(next); setError(''); }, reason => setError(errorMessage(reason))), [home.base]);
    useEffect(() => { void load(); }, [load]);
    const { trail } = route, [folder, id, step] = trail;
    const find = (name: string | undefined) => state?.sources.find(item => FOLDERS[item.kind] === folder && item.id === name);
    const source = find(id), site = source?.kind === 'website' ? source : undefined;
    const page = site?.website.pages.find(item => item.file && item.file === route.file);
    const title = site && page ? shortTitle(page.title, siteTitle(site.website.pages, site.website.start)) : '';
    const go = (at: string[], file?: string) => openSources(route, at, file);
    const change = (next: Source) => setState(now => now && { ...now, sources: now.sources.map(item => item.kind === next.kind && item.id === next.id ? next : item) });
    const added = (made: Source) => { setState(now => now && { ...now, sources: [...now.sources, made] }); go([FOLDERS[made.kind], made.id]); };

    const remove = async (one: Place) => {
        setBusy(true);
        try {
            await deleteSource(home, one);
            setRemoving(null); setChanges(now => now + 1); void load(); go(state ? afterRemoving(state, one) : []);
        } catch (reason) { toast.error(errorMessage(reason)); } finally { setBusy(false); }
    };
    const noteOn = async (url: string, note: string) => {
        if (site) change(await changeSource(home.base, site, now => ({ ...now, website: { ...now.website, pages: now.website.pages.map(item => item.url === url ? { ...item, note } : item) } })));
    };
    const dropPage = async (one: SavedPage) => {
        try { if (site) change(await removePage(home.base, site, one)); if (route.file) go(trail); }
        catch (reason) { toast.error(errorMessage(reason)); }
    };
    const deleting = (one: Place & { name: string }) => [{ value: 'remove', label: 'Delete', icon: Trash2, danger: true, onSelect: () => setRemoving(one) }];
    const look = (entry: DiskEntry): DiskLook | undefined => {
        if (trail.length !== 1 || !entry.isFolder) return undefined;
        const one = find(entry.name), broken = state?.broken.find(item => FOLDERS[item.kind] === folder && item.id === entry.name);
        if (!one) return broken && { ...KIND_LOOK[broken.kind], text: 'Its record cannot be read. Open it to repair source.json, or delete it.', inside: async () => ['Cannot be read'], menu: deleting({ ...broken, name: broken.id }) };
        return { ...KIND_LOOK[one.kind], label: one.name, text: [kindOf(one).where(one), one.note].filter(Boolean).join('\n'), menu: deleting(one),
            // Copying goes on while its page is closed, so what is in it now is read from disk
            inside: async () => countInside(await readSource(home.base, one) ?? one) };
    };

    const { adding, path } = placeOf(trail, state, Boolean(error));
    const others = { existing: state?.sources.filter(item => FOLDERS[item.kind] === folder) ?? [], onOpen: (one: Source) => go([FOLDERS[one.kind], one.id]) };
    const body = !state ? !error && <PageSkeleton variant="list" label="Reading sources" />
        : adding === FOLDERS.website ? <NewWebsite {...others} home={home} onAdded={added} />
        : adding === FOLDERS.api ? <NewApi {...others} home={home} onAdded={added} />
        : site && step === FIND ? <FindMore home={home} source={site} onAdded={next => { change(next); go(trail.slice(0, 2)); }} />
        : site && page ? <PageView key={page.url} folder={sourceFolder(home.base, site)} title={title} page={page} onRemove={() => void dropPage(page)} onNote={note => noteOn(page.url, note)} />
        : site ? <WebsitePage key={site.id} home={home} source={site} onChange={change} onOpen={one => go(trail, one.file)} onFind={() => go([...trail, FIND])}
            onRemove={() => setRemoving(site)} onRemovePage={one => void dropPage(one)} />
        : source?.kind === 'api' ? <ApiPage key={source.id} home={home} source={source} onChange={change} onRemove={() => setRemoving(source)} />
        : undefined;
    const names: Record<string, string> = { [FIND]: 'Find more pages', ...(source && { [source.id]: source.name }) };
    const parts = [...path.map(name => names[name] ?? name), ...(page ? [title] : [])];
    return <section data-work-scroll aria-label={`${home.name} sources`} className="flex min-h-0 flex-1 flex-col overflow-clip">
        <div className="mx-auto flex min-h-0 w-full flex-1 flex-col px-md pt-md">
            {error && <p role="alert" className="mb-md text-base text-[var(--status-error)]">{error} <Button size="sm" variant="ghost" onClick={() => void load()}>Try again</Button></p>}
            {body !== undefined ? <>
                <FolderPath parts={parts} onBack={onBack} onOpen={depth => { if (depth < parts.length - 1) go(trail.slice(0, depth)); }} />
                {body}
            </> : <DiskFolder root={sourcesFolder(home.base)} rootName="sources" route={route} emptyWhenMissing onBack={onBack} showPath={false}
                fixed={[{ name: FOLDERS.website, folder: true, text: 'Websites, each with copies of its pages', inside: () => countSources(home.base, 'website'), ...KIND_LOOK.website, icon: KIND_LOOK.website.icon! },
                    { name: FOLDERS.api, folder: true, text: 'APIs, each with its endpoints', inside: () => countSources(home.base, 'api'), ...KIND_LOOK.api, icon: KIND_LOOK.api.icon! }]}
                look={look} tools={trail.length > 0} creators={addSourceMenu(route, folder)} newPage={false} newFolder={false} canUpload={false}
                revision={String(changes)} emptyText="This folder is empty." />}
        </div>
        {removing && <Dialog open size="sm" tone="danger" onClose={() => setRemoving(null)} title={`Delete ${removing.name}?`}
            description={`${removing.kind === 'website' ? 'Its copied pages are' : 'Its endpoints and key are'} deleted, and chats can no longer use it. This cannot be undone.`}
            actions={[{ label: 'Cancel', onClick: () => setRemoving(null) }, { label: 'Delete', danger: true, loading: busy, onClick: () => void remove(removing) }]} />}
    </section>;
}
