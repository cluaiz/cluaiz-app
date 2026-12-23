import { useEffect, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { EmptyState, toast } from '@cluaiz/ui/feedback';
import { Field } from '@cluaiz/ui/form';
import { ExternalLink, Globe, Pencil, RefreshCw, Search, Square, Trash2 } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { errorMessage } from '../../api/client/errors';
import { ago } from '../automation/home/homeText';
import { joinPath, removePath } from '../notebook/disk/diskApi';
import { pagesOf, siteOf, siteProblem, type SiteDraft } from './crawl';
import { changeSource, readSource, sourceFolder } from './disk';
import type { Home } from './kinds';
import { openSite } from './openSite';
import { PageView } from './PageView';
import type { SavedPage, Source, Website } from './record';
import { refreshSite, stopRefresh, useRefresh, type Site } from './refresh';
import { SiteFields } from './SiteFields';
import { useSave } from './SourceDialogs';

type Open = { view: SavedPage } | { note: SavedPage } | { find: true } | null;

/** One website: when it was read last, "Refresh now", and its pages with their copies, notes and errors */
export function WebsitePage({ home, source, onChange }: { home: Home; source: Site; onChange: (source: Source) => void }) {
    const key = sourceFolder(home.base, source.id);
    const work = useRefresh(state => state.byFolder[key]);
    const [open, setOpen] = useState<Open>(null);
    const { website } = source;
    // The record on disk is the truth: a refresh goes on while this page is closed
    useEffect(() => { if (work) void readSource(home.base, source.id).then(now => { if (now) onChange(now); }, () => undefined); }, [work?.done, work?.running]); // eslint-disable-line react-hooks/exhaustive-deps
    // Pages just picked have no copy and no error yet: read them now
    const fresh = website.pages.filter(page => !page.file && !page.error);
    useEffect(() => { if (fresh.length && !work?.running && !work?.problem) void refreshSite(home.base, source, fresh); }, [fresh.length]); // eslint-disable-line react-hooks/exhaustive-deps
    const change = async (next: (now: Website) => Website) => onChange(await changeSource(home.base, source, now => ({ ...now, website: next(now.website) })));
    const remove = async (page: SavedPage) => {
        try { await change(now => ({ ...now, pages: now.pages.filter(item => item.url !== page.url) })); if (page.file) await removePath(joinPath(key, 'pages', page.file)); }
        catch (reason) { toast.error(errorMessage(reason)); }
    };
    return <>
        <div className="flex flex-wrap items-center gap-sm rounded-[var(--radius-md)] border border-[var(--border-color)] px-md py-sm">
            <span className="min-w-0 flex-1 text-sm text-[var(--text-secondary)]">
                <span className="block truncate text-base text-[var(--text-primary)]">{website.start}</span>
                <span role="status">{work?.running ? `Reading page ${Math.min(work.done + 1, work.total)} of ${work.total}` : website.refreshed ? `Last refresh ${ago(website.refreshed)}` : 'Not read yet'}</span>
            </span>
            <Button size="sm" variant="outline" disabled={work?.running} onClick={() => setOpen({ find: true })}><Search className="h-3.5 w-3.5" />Find more pages</Button>
            {work?.running ? <Button size="sm" variant="outline" onClick={() => stopRefresh(key)}><Square className="h-3.5 w-3.5" />Stop</Button>
                : <Button size="sm" disabled={!website.pages.length} onClick={() => void refreshSite(home.base, source)}><RefreshCw className="h-3.5 w-3.5" />Refresh now</Button>}
        </div>
        {work?.problem && <p role="alert" className="text-sm text-[var(--status-error)]">{work.problem}</p>}
        {!website.pages.length ? <EmptyState icon={<Globe />} title="No pages" description="Find pages of this website and pick the ones to keep." />
            : <ul aria-label="Pages" className="divide-y divide-[var(--border-color)] rounded-[var(--radius-md)] border border-[var(--border-color)]">
                {website.pages.map(page => <li key={page.url} className="flex items-center gap-md px-md py-sm">
                    <button type="button" disabled={!page.file} onClick={() => setOpen({ view: page })} className="min-w-0 flex-1 rounded-[var(--radius-sm)] text-left focus-visible:outline focus-visible:outline-2">
                        <span className="block truncate text-base font-medium text-[var(--text-primary)]">{page.title}</span>
                        <span className="block truncate text-sm text-[var(--text-muted)]">{[new URL(page.url).pathname, page.checked && `read ${ago(page.checked)}`, page.note].filter(Boolean).join(' · ')}</span>
                        {page.error && <span className="block text-sm text-[var(--status-error)]">{page.error}{page.file ? ' The older copy is kept.' : ''}</span>}
                    </button>
                    <IconButton size="sm" aria-label={`Open ${page.title} on the website`} onClick={() => openSite(page.url)}><ExternalLink className="h-4 w-4" /></IconButton>
                    <IconButton size="sm" aria-label={`Note for ${page.title}`} onClick={() => setOpen({ note: page })}><Pencil className="h-4 w-4" /></IconButton>
                    <IconButton size="sm" aria-label={`Remove ${page.title}`} onClick={() => void remove(page)}><Trash2 className="h-4 w-4" /></IconButton>
                </li>)}
            </ul>}
        {open && 'view' in open && <PageView folder={key} page={open.view} onClose={() => setOpen(null)} />}
        {open && 'note' in open && <NoteDialog page={open.note} onClose={() => setOpen(null)}
            onSave={async note => { await change(now => ({ ...now, pages: now.pages.map(item => item.url === open.note.url ? { ...item, note } : item) })); setOpen(null); }} />}
        {open && 'find' in open && <FindDialog source={source} onClose={() => setOpen(null)}
            onSave={async draft => { await change(now => ({ ...now, ...siteOf(draft), pages: [...now.pages, ...pagesOf(draft).filter(page => !now.pages.some(item => item.url === page.url))] })); setOpen(null); }} />}
    </>;
}

function NoteDialog({ page, onSave, onClose }: { page: SavedPage; onSave: (note: string) => Promise<void>; onClose: () => void }) {
    const [note, setNote] = useState(page.note ?? '');
    const { busy, save, footer } = useSave();
    return <Dialog open size="sm" onClose={onClose} title={`Note for ${page.title}`} footer={footer} onSubmit={event => { event.preventDefault(); void save(async () => null, () => onSave(note.trim())); }}
        actions={[{ label: 'Cancel', onClick: onClose }, { label: 'Save', type: 'submit', loading: busy }]}>
        <Field label="Note" description="What chats should know about this page"><Input sizeVariant="sm" value={note} maxLength={300} onChange={event => setNote(event.target.value)} /></Field>
    </Dialog>;
}

function FindDialog({ source, onSave, onClose }: { source: Site; onSave: (draft: SiteDraft) => Promise<void>; onClose: () => void }) {
    const { website } = source;
    const [draft, setDraft] = useState<SiteDraft>({ start: website.start, sitemap: website.sitemap ?? '', include: website.include.join('\n'), exclude: website.exclude.join('\n'), depth: website.depth, max_pages: website.max_pages, found: null, chosen: [] });
    const { busy, save, footer } = useSave();
    return <Dialog open size="md" onClose={onClose} title="Find more pages" footer={footer}
        onSubmit={event => { event.preventDefault(); void save(async () => siteProblem(draft) ?? (draft.chosen.length ? null : 'Find pages, then pick at least one'), () => onSave(draft)); }}
        actions={[{ label: 'Cancel', onClick: onClose }, { label: 'Add pages', type: 'submit', loading: busy }]}>
        <div className="space-y-md"><SiteFields draft={draft} held={website.pages.map(page => page.url)} set={part => setDraft(now => ({ ...now, ...part }))} /></div>
    </Dialog>;
}
