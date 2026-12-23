import { useEffect, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ExternalLink, Pencil, RefreshCw, Search, Trash2 } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { ago } from '../automation/home/homeText';
import { shortTitle, siteTitle } from './crawl';
import { readSource, sourceFolder } from './disk';
import { EditSource } from './EditSource';
import type { Home } from './kinds';
import { openSite } from './openSite';
import type { SavedPage, Source } from './record';
import { refreshSite, stopRefresh, useRefresh, type Site } from './refresh';
import { Bar, Column, Menu, Problem, Rows, SourceHeader } from './SourceParts';

const LONG_LIST = 12;
export interface SitePageProps { home: Home; source: Site; onChange: (source: Source) => void; onOpen: (page: SavedPage) => void; onFind: () => void; onRemove: () => void; onRemovePage: (page: SavedPage) => void }

/** One website: when it was copied last, and its pages, each opening its copy */
export function WebsitePage({ home, source, onChange, onOpen, onFind, onRemove, onRemovePage }: SitePageProps) {
    const key = sourceFolder(home.base, source), work = useRefresh(state => state.byFolder[key]);
    const [editing, setEditing] = useState(false);
    const [query, setQuery] = useState('');
    const { pages, start, refreshed } = source.website, running = Boolean(work?.running);
    // The record on disk is the truth: copying goes on while this page is closed
    useEffect(() => { if (work) void readSource(home.base, source).then(now => { if (now) onChange(now); }, () => undefined); }, [work?.done, work?.running]); // eslint-disable-line react-hooks/exhaustive-deps
    const own = siteTitle(pages, start), needle = query.trim().toLowerCase();
    const shown = needle ? pages.filter(page => `${page.title} ${page.url}`.toLowerCase().includes(needle)) : pages;
    const missing = pages.filter(page => !page.file).length;
    const state = running ? `Copying page ${Math.min(work.done + 1, work.total)} of ${work.total}`
        : [`${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`, refreshed && `refreshed ${ago(refreshed)}`].filter(Boolean).join(', ');
    return <Column label={source.name}>
        {editing ? <EditSource home={home} source={source} onClose={() => setEditing(false)} onSaved={saved => { setEditing(false); onChange(saved); }} />
            : <div className="space-y-md">
                <SourceHeader name={source.name} line={<>{new URL(start).host} · <span role="status">{state}</span></>}>
                    {running ? <Button variant="secondary" disabled={work.stopping} onClick={() => stopRefresh(key)}>{work.stopping ? 'Stopping' : 'Stop'}</Button>
                        : pages.length > 0 && <Button variant="secondary" onClick={() => void refreshSite(home, source)}><RefreshCw className="h-4 w-4" />Refresh</Button>}
                    <Menu label={`More for ${source.name}`} options={[
                        { value: 'find', label: 'Find more pages', icon: Search, onSelect: onFind },
                        { value: 'site', label: 'Open the website', icon: ExternalLink, onSelect: () => openSite(start) },
                        { value: 'edit', label: 'Edit', icon: Pencil, onSelect: () => setEditing(true) },
                        { type: 'separator' }, { value: 'remove', label: 'Delete', icon: Trash2, danger: true, onSelect: onRemove }]} />
                </SourceHeader>
                {source.note && <p className="text-base text-[var(--text-secondary)]">{source.note}</p>}
            </div>}
        {running && <Bar label={state} done={work.done} total={work.total} />}
        {work?.problem && !running && <Problem>{work.problem}</Problem>}
        {pages.length > LONG_LIST && <Input aria-label="Search the pages" leftIcon={<Search className="h-4 w-4" />} value={query} clearable onClear={() => setQuery('')} onChange={event => setQuery(event.target.value)} />}
        {pages.length > 0 ? <Rows label="Pages">{shown.map(page => <li key={page.url} className="flex items-center gap-sm pr-sm hover:bg-[var(--bg-tertiary)]">
            <button type="button" disabled={!page.file} onClick={() => onOpen(page)} className="flex min-w-0 flex-1 items-center gap-md px-lg py-md text-left text-base enabled:cursor-pointer focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-[var(--focus-ring-color)]">
                <span className="min-w-0 flex-1">
                    <span className={`block truncate ${page.file ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`} title={page.title}>{shortTitle(page.title, own)}</span>
                    {page.error && <span className="block text-sm text-[var(--status-error)]">{page.error}{page.file ? `${page.error.endsWith('.') ? '' : '.'} The older copy is kept` : ''}</span>}
                    {!page.file && !page.error && !running && <span className="block text-sm text-[var(--text-secondary)]">Not copied</span>}
                </span>
                <span className="max-w-[40%] shrink-0 truncate text-sm text-[var(--text-secondary)]" title={page.url}>{new URL(page.url).pathname}</span>
            </button>
            <Menu label={`More for ${page.title}`} options={[
                { value: 'site', label: 'Open on the website', icon: ExternalLink, onSelect: () => openSite(page.url) },
                { value: 'remove', label: 'Remove', icon: Trash2, danger: true, onSelect: () => onRemovePage(page) }]} />
        </li>)}</Rows> : <div className="space-y-md py-xl text-center text-base text-[var(--text-secondary)]"><p>No pages here.</p><Button onClick={onFind}>Find pages</Button></div>}
        {needle && !shown.length && <p className="text-center text-base text-[var(--text-secondary)]">No page fits this search.</p>}
        {!running && missing > 0 && missing < pages.length && <p className="text-sm text-[var(--text-secondary)]">Refresh also copies the {missing === 1 ? 'page' : `${missing} pages`} without a copy.</p>}
    </Column>;
}
