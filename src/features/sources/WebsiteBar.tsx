import { useEffect, useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Field } from '@cluaiz/ui/form';
import { ExternalLink, RefreshCw, Search, Square, Trash2 } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Dialog } from '@cluaiz/ui/overlay';
import { ago } from '../automation/home/homeText';
import { pagesOf, siteOf, siteProblem, type SiteDraft } from './crawl';
import { changeSource, readSource, sourceFolder } from './disk';
import type { Home } from './kinds';
import { openSite } from './openSite';
import type { SavedPage, Source } from './record';
import { refreshSite, stopRefresh, unread, useRefresh, type Site } from './refresh';
import { SiteFields } from './SiteFields';
import { useSave } from './SourceDialogs';

/** Above a website's pages: when it was read last, "Refresh now", "Find more pages", and the pages that need a look */
export function WebsiteBar({ home, source, onChange, onRemove }: { home: Home; source: Site; onChange: (source: Source) => void; onRemove: (page: SavedPage) => void }) {
    const key = sourceFolder(home.base, source);
    const work = useRefresh(state => state.byFolder[key]);
    const [finding, setFinding] = useState(false);
    const { website } = source;
    // The record on disk is the truth: a refresh goes on while this folder is closed
    useEffect(() => { if (work) void readSource(home.base, source).then(now => { if (now) onChange(now); }, () => undefined); }, [work?.done, work?.running]); // eslint-disable-line react-hooks/exhaustive-deps
    // A page without a copy has no file below, and an old copy does not show that its last reading failed
    const open = website.pages.filter(page => page.error || (!page.file && !work?.running));
    return <div className="mb-md space-y-sm">
        <div className="flex flex-wrap items-center gap-sm rounded-[var(--radius-md)] border border-[var(--border-color)] px-md py-sm">
            <span className="min-w-0 flex-1 text-sm text-[var(--text-secondary)]">
                <span className="block truncate text-base text-[var(--text-primary)]">{website.start}</span>
                <span role="status">{work?.running ? `Reading page ${Math.min(work.done + 1, work.total)} of ${work.total}` : website.refreshed ? `Last refresh ${ago(website.refreshed)}` : 'Not read yet'}</span>
            </span>
            <Button size="sm" variant="outline" disabled={work?.running} onClick={() => setFinding(true)}><Search className="h-3.5 w-3.5" />Find more pages</Button>
            {work?.running ? <Button size="sm" variant="outline" disabled={work.stopping} onClick={() => stopRefresh(key)}><Square className="h-3.5 w-3.5" />{work.stopping ? 'Stopping…' : 'Stop'}</Button>
                : <Button size="sm" disabled={!website.pages.length} onClick={() => void refreshSite(home.base, source)}><RefreshCw className="h-3.5 w-3.5" />Refresh now</Button>}
        </div>
        {work?.problem && <p role="alert" className="text-sm text-[var(--status-error)]">{work.problem}</p>}
        {open.length > 0 && <ul aria-label="Pages to look at" className="max-h-40 divide-y divide-[var(--border-color)] overflow-y-auto rounded-[var(--radius-md)] border border-[var(--border-color)]">
            {open.map(page => <li key={page.url} className="flex items-center gap-md px-md py-xs text-sm">
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-[var(--text-primary)]">{page.title}</span>
                    {page.error ? <span className="block text-[var(--status-error)]">{page.error}{page.file ? ' The older copy is kept.' : ''}</span>
                        : <span className="block text-[var(--text-muted)]">Not copied yet. Refresh now copies it.</span>}
                </span>
                <IconButton size="sm" aria-label={`Open ${page.title} on the website`} onClick={() => openSite(page.url)}><ExternalLink className="h-4 w-4" /></IconButton>
                <IconButton size="sm" aria-label={`Remove ${page.title}`} onClick={() => onRemove(page)}><Trash2 className="h-4 w-4" /></IconButton>
            </li>)}
        </ul>}
        {finding && <FindDialog source={source} onClose={() => setFinding(false)} onSave={async draft => {
            const saved = await changeSource(home.base, source, now => ({ ...now, website: { ...now.website, ...siteOf(draft), pages: [...now.website.pages, ...pagesOf(draft).filter(page => !now.website.pages.some(item => item.url === page.url))] } }));
            onChange(saved); setFinding(false); void refreshSite(home.base, saved, unread(saved));
        }} />}
    </div>;
}

export function NoteDialog({ page, onSave, onClose }: { page: SavedPage; onSave: (note: string) => Promise<void>; onClose: () => void }) {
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
