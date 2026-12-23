import { useCallback, useEffect, useState } from 'react';
import { BackButton, Button } from '@cluaiz/ui/button';
import { PageSkeleton, toast } from '@cluaiz/ui/feedback';
import { ExternalLink, Pencil, RefreshCw, Trash2 } from '@cluaiz/ui/icon';
import { Dialog } from '@cluaiz/ui/overlay';
import { errorMessage } from '../../api/client/errors';
import { DiskFolder, type DiskLook } from '../notebook/disk/DiskFolder';
import { joinPath, removePath, type DiskEntry } from '../notebook/disk/diskApi';
import type { WorkRoute } from '../notebook/workNavigation';
import { ApiPage } from './ApiPage';
import { changeSource, countInside, countSources, FOLDERS, listSources, removeSource, sourceFolder, sourcesFolder, type Place } from './disk';
import { kindOf, type Home } from './kinds';
import { KIND_LOOK } from './look';
import { openSite } from './openSite';
import { PageView } from './PageView';
import type { SavedPage, Source } from './record';
import { refreshSite, useRefresh } from './refresh';
import { EditSource } from './SourceDialogs';
import { openSources, useAddSource } from './useAddSource';
import { NoteDialog, WebsiteBar } from './WebsiteBar';

type Open = { edit: Source } | { remove: Source } | { note: SavedPage } | null;
const EMPTY: Record<string, string> = { websites: 'No websites yet. Use + to add one.', apis: 'No APIs yet. Use + to add one.' };

/** `sources` of a home as folders: `websites` and `apis`, each source a folder in them. A website opens as the files of its copied pages, an API as its own page */
export function SourcesPage({ home, route, onBack }: { home: Home; route: WorkRoute; onBack: () => void }) {
    const [state, setState] = useState<{ sources: Source[]; broken: Place[] } | null>(null);
    const [error, setError] = useState('');
    const [open, setOpen] = useState<Open>(null);
    const [busy, setBusy] = useState(false);
    /** Counts the changes made here, so the folder is read again after each */
    const [changes, setChanges] = useState(0);
    const load = useCallback(() => listSources(home.base).then(next => { setState(next); setError(''); }, reason => setError(errorMessage(reason))), [home.base]);
    useEffect(() => { void load(); }, [load]);
    const reload = () => { setOpen(null); setChanges(now => now + 1); void load(); };
    const add = useAddSource(home, route, reload);
    const { trail } = route, [folder, id] = trail;
    const find = (place: string | undefined, name: string | undefined) => state?.sources.find(item => FOLDERS[item.kind] === place && item.id === name);
    const opened = find(folder, id), site = opened?.kind === 'website' ? opened : undefined;
    const work = useRefresh(now => site && now.byFolder[sourceFolder(home.base, site)]);
    const change = (next: Source) => setState(now => now && { ...now, sources: now.sources.map(item => item.kind === next.kind && item.id === next.id ? next : item) });
    const pageOf = (file: string) => site?.website.pages.find(item => item.file === file);

    const remove = async (source: Source) => {
        setBusy(true);
        try { await kindOf(source).release?.(source, home); await removeSource(home.base, source); toast.success(`${source.name} removed`); reload(); }
        catch (reason) { toast.error(errorMessage(reason)); }
        finally { setBusy(false); }
    };
    const changePages = async (next: (now: SavedPage[]) => SavedPage[]) => {
        if (site) change(await changeSource(home.base, site, now => ({ ...now, website: { ...now.website, pages: next(now.website.pages) } })));
    };
    const removePage = async (page: SavedPage) => {
        try {
            await changePages(now => now.filter(item => item.url !== page.url));
            if (site && page.file) await removePath(joinPath(sourceFolder(home.base, site), 'pages', page.file));
            setChanges(now => now + 1);
        } catch (reason) { toast.error(errorMessage(reason)); }
    };
    const look = (entry: DiskEntry): DiskLook | undefined => {
        const page = pageOf(entry.name);
        if (page) return { text: [page.title, page.url, page.note].filter(Boolean).join('\n'), menu: [
            { value: 'note', label: 'Note', icon: Pencil, onSelect: () => setOpen({ note: page }) },
            { value: 'site', label: 'Open the website', icon: ExternalLink, onSelect: () => openSite(page.url) },
            { type: 'separator' }, { value: 'remove', label: 'Remove', icon: Trash2, danger: true, onSelect: () => void removePage(page) }] };
        if (trail.length !== 1 || !entry.isFolder) return undefined;
        const source = find(folder, entry.name);
        const broken = state?.broken.find(item => FOLDERS[item.kind] === folder && item.id === entry.name);
        if (!source) return broken && { ...KIND_LOOK[broken.kind], text: 'Its record cannot be read. Open it to repair source.json, or delete the folder.' };
        return { ...KIND_LOOK[source.kind], label: source.name, text: [kindOf(source).where(source), source.note].filter(Boolean).join('\n'),
            inside: async () => countInside(source), menu: [
                { value: 'edit', label: 'Edit', icon: Pencil, onSelect: () => setOpen({ edit: source }) },
                ...(source.kind === 'website' ? [{ value: 'refresh', label: 'Refresh now', icon: RefreshCw, onSelect: () => { void refreshSite(home.base, source); openSources(route, [folder, source.id]); } }] : []),
                { type: 'separator' as const }, { value: 'remove', label: 'Remove', icon: Trash2, danger: true, onSelect: () => setOpen({ remove: source }) }] };
    };

    const dialogs = <>
        {add.dialog}
        {open && 'edit' in open && <EditSource home={home} source={open.edit} onSaved={reload} onClose={() => setOpen(null)} />}
        {open && 'note' in open && <NoteDialog page={open.note} onClose={() => setOpen(null)} onSave={async note => { await changePages(now => now.map(item => item.url === open.note.url ? { ...item, note } : item)); setOpen(null); }} />}
        {open && 'remove' in open && <Dialog open size="sm" tone="danger" onClose={() => setOpen(null)} title={`Remove ${open.remove.name}?`}
            description={`${open.remove.kind === 'website' ? 'Its record and copied pages are' : 'Its record is'} deleted, and chats can no longer use it. This cannot be undone.`}
            actions={[{ label: 'Cancel', onClick: () => setOpen(null) }, { label: 'Remove', danger: true, loading: busy, onClick: () => void remove(open.remove) }]} />}
    </>;
    const title = <header className="mb-lg min-w-0 shrink-0">
        <h1 className="truncate text-2xl font-bold text-[var(--text-primary)]">{opened?.name ?? home.name}</h1>
        <p className="truncate text-sm text-[var(--text-muted)]">{opened ? opened.note : 'Websites and APIs the chats here can use'}</p>
    </header>;
    const up = () => trail.length ? openSources(route, trail.slice(0, -1)) : onBack();
    return <section data-work-scroll aria-label={`${home.name} sources`} className="flex min-h-0 flex-1 flex-col overflow-clip pb-md">
        <div className={`mx-auto flex min-h-0 w-full flex-1 flex-col px-md ${route.file ? '' : 'pt-xl'}`}>
            {error && <p role="alert" className="mb-md text-sm text-[var(--status-error)]">{error} <Button size="sm" variant="ghost" onClick={() => void load()}>Try again</Button></p>}
            {!state ? !error && <PageSkeleton variant="cards" label="Reading sources" />
                : opened?.kind === 'api' ? <div className="min-h-0 flex-1 space-y-md overflow-y-auto">
                    <div className="flex items-start gap-sm"><BackButton className="mt-sm" onClick={up} label="Up one folder" />{title}</div>
                    <ApiPage home={home} source={opened} onChange={change} />
                </div>
                : <DiskFolder root={sourcesFolder(home.base)} rootName="sources" route={route} emptyWhenMissing onBack={onBack}
                    header={<>{title}{site && <WebsiteBar home={home} source={site} onChange={change} onRemove={page => void removePage(page)} />}</>}
                    fixed={[{ name: 'websites', folder: true, text: 'Websites, each with copies of its pages', inside: () => countSources(home.base, 'website'), ...KIND_LOOK.website, icon: KIND_LOOK.website.icon! },
                        { name: 'apis', folder: true, text: 'External APIs, each with its endpoints', inside: () => countSources(home.base, 'api'), ...KIND_LOOK.api, icon: KIND_LOOK.api.icon! }]}
                    pathOf={at => { const source = at.length === 2 && find(at[0], at[1]); return source && source.kind === 'website' ? joinPath(sourceFolder(home.base, source), 'pages') : undefined; }}
                    look={look} tools={trail.length > 0} creators={site ? [] : add.creators(folder)} newPage={false} newFolder={false} canUpload={false}
                    revision={[changes, work?.done, work?.running].join()}
                    emptyText={site ? 'No copied pages yet. Use Find more pages or Refresh now.' : EMPTY[folder] ?? 'This folder is empty.'}
                    openFile={(entry, back) => { const page = pageOf(entry.name); return page && <PageView path={entry.path} page={page} onBack={back} onNote={() => setOpen({ note: page })} />; }} />}
        </div>
        {dialogs}
    </section>;
}
