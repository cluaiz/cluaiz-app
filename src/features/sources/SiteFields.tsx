import { useEffect, useRef, useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Checkbox } from '@cluaiz/ui/choice';
import { Field } from '@cluaiz/ui/form';
import { Search } from '@cluaiz/ui/icon';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { toolProblem } from '../../api/engine/tools/httpRequest';
import { findPages, siteProblem, type SiteDraft } from './crawl';
import type { FieldsProps } from './kinds';
import { MoreOptions } from './MoreOptions';

const DEPTHS = ['Only this page', 'This page and the pages it links to', 'Two links away', 'Three links away'].map((label, at) => ({ value: String(at), label }));
const MOST = [10, 20, 50, 100].map(count => ({ value: String(count), label: `${count} pages` }));

/** The address, then "Find pages", and the pages found to pick from. `held`: pages the source has already */
export function SiteFields({ draft, set, name, note, held = [] }: Omit<FieldsProps<SiteDraft>, 'home'> & { held?: string[] }) {
    const [state, setState] = useState<{ busy: boolean; text: string; error: string }>({ busy: false, text: '', error: '' });
    const work = useRef<AbortController | null>(null);
    useEffect(() => () => work.current?.abort(), []);
    const list = useRef<HTMLDivElement>(null);
    const shownList = Boolean(draft.found?.length);
    useEffect(() => { if (shownList) list.current?.scrollIntoView({ block: 'nearest' }); }, [shownList, state.busy]);
    // Other settings find other pages, so the list goes when one changes
    const change = (part: Partial<SiteDraft>) => { work.current?.abort(); setState({ busy: false, text: '', error: '' }); set({ ...part, found: null, chosen: [] }); };
    const find = async () => {
        const problem = siteProblem(draft);
        if (problem) { setState({ busy: false, text: '', error: problem }); return; }
        const own = work.current = new AbortController();
        setState({ busy: true, text: 'Looking for pages…', error: '' });
        const show = (all: SiteDraft['found']) => {
            if (own.signal.aborted) return;
            const found = all!.filter(page => !held.includes(page.url));
            set({ found, chosen: found.filter(page => !page.error).map(page => page.url) });
            setState(now => ({ ...now, text: `${found.length} found so far…` }));
            return found.length;
        };
        try {
            const { pages, more } = await findPages(draft, show, own.signal);
            if (own.signal.aborted) return;
            const count = pages.filter(page => !held.includes(page.url)).length;
            setState({ busy: false, error: '', text: `${count} ${held.length ? 'new ' : ''}${count === 1 ? 'page' : 'pages'} found${more ? '. The website has more: raise "Most pages", or name paths to look in' : ''}` });
        } catch (reason) { if (!own.signal.aborted) setState({ busy: false, text: '', error: toolProblem(reason, 'Web Search') }); }
    };
    const pages = draft.found ?? [];
    const usable = pages.filter(page => !page.error);
    const all = usable.length > 0 && usable.every(page => draft.chosen.includes(page.url));
    return <>
        <Field label="Address" required description="Where to start, such as https://example.com/help"><Input sizeVariant="sm" value={draft.start} onChange={event => change({ start: event.target.value })} /></Field>
        {name}
        <div className="flex items-center gap-sm">
            <Button type="button" size="sm" variant="outline" disabled={state.busy} onClick={() => void find()}><Search className="h-3.5 w-3.5" />Find pages</Button>
            <span role="status" className="text-sm text-[var(--text-secondary)]">{state.text}</span>
        </div>
        {state.error && <p role="alert" className="text-sm text-[var(--status-error)]">{state.error}</p>}
        {pages.length > 0 && <div ref={list} role="group" aria-label="Pages to keep" className="rounded-[var(--radius-md)] border border-[var(--border-color)]">
            <label className="flex items-center gap-sm border-b border-[var(--border-color)] px-md py-sm text-sm font-medium text-[var(--text-primary)]">
                <Checkbox checked={all} onChange={() => set({ chosen: all ? [] : usable.map(page => page.url) })} />{draft.chosen.length} of {usable.length} picked</label>
            <div className="max-h-60 overflow-y-auto">
                {pages.map(page => <label key={page.url} className="flex items-center gap-sm px-md py-xs text-sm">
                    <Checkbox checked={draft.chosen.includes(page.url)} disabled={Boolean(page.error)}
                        onChange={() => set({ chosen: draft.chosen.includes(page.url) ? draft.chosen.filter(url => url !== page.url) : [...draft.chosen, page.url] })} />
                    <span className="min-w-0 flex-1"><span className="block truncate text-[var(--text-primary)]">{page.title}</span>
                        <span className={`block truncate text-xs ${page.error ? 'text-[var(--status-error)]' : 'text-[var(--text-muted)]'}`}>{page.error ? `${page.url}: ${page.error}` : page.url}</span></span>
                </label>)}
            </div>
        </div>}
        <MoreOptions count={note ? 6 : 5}>
            {note}
            <div className="grid gap-md sm:grid-cols-2">
                <Field label="Follow links"><Dropdown size="sm" aria-label="Follow links" className="w-full" triggerClassName="w-full" value={String(draft.depth)} options={DEPTHS} onChange={value => change({ depth: Number(value) })} /></Field>
                <Field label="Most pages"><Dropdown size="sm" aria-label="Most pages" className="w-full" triggerClassName="w-full" value={String(draft.max_pages)} options={MOST} onChange={value => change({ max_pages: Number(value) })} /></Field>
                <Field label="Only these paths" description="One per line, such as /help"><TextArea sizeVariant="sm" rows={2} value={draft.include} onChange={event => change({ include: event.target.value })} /></Field>
                <Field label="Leave out these paths" description="One per line, such as /blog"><TextArea sizeVariant="sm" rows={2} value={draft.exclude} onChange={event => change({ exclude: event.target.value })} /></Field>
            </div>
            <Field label="Sitemap" description="If the website has one, such as https://example.com/sitemap.xml"><Input sizeVariant="sm" value={draft.sitemap} onChange={event => change({ sitemap: event.target.value })} /></Field>
        </MoreOptions>
    </>;
}
