import { useState } from 'react';
import { Button, IconButton } from '@cluaiz/ui/button';
import { Checkbox } from '@cluaiz/ui/choice';
import { Field } from '@cluaiz/ui/form';
import { EyeOff, Layers, ListOrdered, Network, Search, SlidersHorizontal } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { MOST_PAGES, shortTitle, siteTitle, type FoundPage, type SiteDraft } from './crawl';
import { Bar, Problem, Rows, SourceHeader } from './SourceParts';
import type { FindPages } from './useFindPages';

const pathOf = (url: string) => { const { pathname, search } = new URL(url); try { return decodeURI(pathname) + search; } catch { return pathname + search; } };
const pagesText = (count: number) => `${count} ${count === 1 ? 'page' : 'pages'}`;
export interface PickerProps {
    draft: SiteDraft; set: (part: Partial<SiteDraft> | ((now: SiteDraft) => Partial<SiteDraft>)) => void; finder: FindPages;
    name: string; onName?: (name: string) => void; host: string;
    busy: boolean; error?: string; onAdd: () => void;
}

/** The pages found, all ticked, to pick from; its options and its search open in place */
export function PagePicker({ draft, set, finder, name, onName, host, busy, error, onAdd }: PickerProps) {
    const [panel, setPanel] = useState<'search' | 'options' | null>(null);
    const [query, setQuery] = useState('');
    const pages = draft.found ?? [], usable = pages.filter(page => !page.error), needle = query.trim().toLowerCase();
    const own = siteTitle(pages, draft.start);
    const shown = panel === 'search' && needle ? pages.filter(page => `${page.title} ${page.url}`.toLowerCase().includes(needle)) : pages;
    const able = shown.filter(page => !page.error).map(page => page.url), all = able.length > 0 && able.every(url => draft.chosen.includes(url));
    const flip = (page: FoundPage) => set(now => ({ chosen: now.chosen.includes(page.url) ? now.chosen.filter(url => url !== page.url) : [...now.chosen, page.url] }));
    const open = (next: 'search' | 'options') => setPanel(now => now === next ? null : next);
    return <section aria-label="Pages to add" className="space-y-md pt-md">
        <SourceHeader name={name} title={onName && <input aria-label="Name" title="Click to change the name" value={name} maxLength={60} onChange={event => onName(event.target.value)}
            className="w-full truncate rounded-[var(--radius-sm)] bg-transparent text-2xl font-bold text-[var(--text-primary)] outline-none hover:bg-[var(--bg-tertiary)] focus-visible:bg-[var(--bg-tertiary)]" />} line={host}>
            <IconButton aria-label="Search these pages" title="Search these pages" active={panel === 'search'} onClick={() => open('search')}><Search aria-hidden="true" /></IconButton>
            <IconButton aria-label="Options" title="Options" active={panel === 'options'} onClick={() => open('options')}><SlidersHorizontal aria-hidden="true" /></IconButton>
        </SourceHeader>
        {panel === 'search' && <Input autoFocus aria-label="Search these pages" leftIcon={<Search className="h-4 w-4" />} value={query} clearable onClear={() => setQuery('')} onChange={event => setQuery(event.target.value)} />}
        {panel === 'options' && <SiteOptions draft={draft} set={set} busy={finder.busy} onFind={() => { setPanel(null); void finder.find(draft); }} />}
        <div className="flex min-h-8 items-center gap-md text-base text-[var(--text-secondary)]">
            <span role="status" className="flex-1">{finder.busy ? `Looking for pages, ${usable.length} found` : <><b className="font-semibold text-[var(--text-primary)]">{draft.chosen.length}</b> of {pagesText(usable.length)}</>}</span>
            {finder.busy ? <Button size="sm" variant="ghost" onClick={finder.stop}>Stop</Button>
                : <Button size="sm" variant="ghost" disabled={!able.length} onClick={() => set(now => ({ chosen: all ? now.chosen.filter(url => !able.includes(url)) : [...new Set([...now.chosen, ...able])] }))}>{all ? 'Select none' : 'Select all'}</Button>}
        </div>
        {finder.busy && <Bar label="Looking for pages" />}
        {finder.error && <Problem>{finder.error}</Problem>}
        {shown.length > 0 && <Rows label="Pages found">{shown.map(page => <li key={page.url}>
            <label className={`flex items-center gap-md px-lg py-md text-base ${page.error ? '' : 'cursor-pointer hover:bg-[var(--bg-tertiary)]'}`}>
                <Checkbox checked={draft.chosen.includes(page.url)} disabled={Boolean(page.error)} onChange={() => flip(page)} />
                <span className={`min-w-0 flex-1 truncate ${draft.chosen.includes(page.url) ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`} title={page.title}>{shortTitle(page.title, own)}</span>
                <span className={`shrink-0 truncate text-sm ${page.error ? 'max-w-[60%] text-[var(--status-error)]' : 'max-w-[40%] text-[var(--text-secondary)]'}`} title={page.error ? `${page.error}\n${page.url}` : page.url}>{page.error ?? pathOf(page.url)}</span>
            </label>
        </li>)}</Rows>}
        {!shown.length && !finder.busy && <p className="py-lg text-center text-base text-[var(--text-secondary)]">{pages.length ? 'No page fits this search.' : 'No new pages were found. Look further with the options.'}</p>}
        {finder.more && !finder.busy && <p className="text-sm text-[var(--text-secondary)]">The website has more pages. Options can look further.</p>}
        <div className="sticky bottom-0 flex items-center justify-end gap-md bg-[var(--bg-primary)] py-md">
            {error && <span role="alert" className="min-w-0 flex-1 text-base text-[var(--status-error)]">{error}</span>}
            <Button disabled={busy || !draft.chosen.length} aria-busy={busy || undefined} onClick={onAdd}>{draft.chosen.length ? `Add ${pagesText(draft.chosen.length)}` : 'Add pages'}</Button>
        </div>
    </section>;
}

const FAR = [{ value: '0', label: 'This page' }, { value: '1', label: 'Pages it links to' }, { value: '10', label: 'Whole site' }];
const MOST = MOST_PAGES.map(most => ({ value: String(most), label: `Up to ${most}` }));

/** Which pages, and how many. With a list on the screen a change looks again at once */
export function Reach({ draft, set, finder }: Pick<PickerProps, 'draft' | 'set' | 'finder'>) {
    const pick = (part: Partial<SiteDraft>) => { set(part); if (draft.found) void finder.find({ ...draft, ...part }); };
    return <div className="flex flex-wrap items-center gap-sm">
        <Dropdown icon={<Network className="text-[var(--text-muted)]" />} size="sm" aria-label="Which pages" title="Which pages" className="w-52" triggerClassName="w-full" disabled={finder.busy} value={String(draft.depth)} options={FAR} onChange={depth => pick({ depth: Number(depth) })} />
        {draft.depth > 0 && <Dropdown icon={<Layers className="text-[var(--text-muted)]" />} size="sm" aria-label="How many pages" title="How many pages" className="w-36" triggerClassName="w-full" disabled={finder.busy} value={String(draft.max_pages)} options={MOST} onChange={most => pick({ max_pages: Number(most) })} />}
    </div>;
}

/** Less common ways to look. Nothing is looked for again until it is asked */
function SiteOptions({ draft, set, busy, onFind }: Pick<PickerProps, 'draft' | 'set'> & { busy: boolean; onFind: () => void }) {
    return <div role="group" aria-label="Options" className="space-y-md rounded-[var(--radius-lg)] border border-[var(--border-color)] p-lg">
        <Field label="Skip these parts" description="Such as /blog, /news"><Input leftIcon={<EyeOff />} value={draft.exclude} onChange={event => set({ exclude: event.target.value })} /></Field>
        <Field label="Sitemap" description="The address of the website's page list, if it has one"><Input leftIcon={<ListOrdered />} value={draft.sitemap} onChange={event => set({ sitemap: event.target.value })} /></Field>
        <div className="flex justify-end"><Button variant="secondary" disabled={busy} onClick={onFind}>Look again</Button></div>
    </div>;
}
