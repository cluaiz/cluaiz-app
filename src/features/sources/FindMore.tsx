import { useEffect, useState } from 'react';
import { errorMessage } from '../../api/client/errors';
import { pagesOf, siteOf, type SiteDraft } from './crawl';
import { changeSource } from './disk';
import type { Home } from './kinds';
import { PagePicker, Reach } from './PagePicker';
import type { Source } from './record';
import { refreshSite, unread, type Site } from './refresh';
import { Bar, Column, Problem } from './SourceParts';
import { useFindPages } from './useFindPages';

/** Looks at a website again, one step further than it was, for pages it does not have */
export function FindMore({ home, source, onAdded }: { home: Home; source: Site; onAdded: (source: Source) => void }) {
    const { website } = source, held = website.pages.map(page => page.url);
    const [draft, setDraft] = useState<SiteDraft>({ start: website.start, sitemap: website.sitemap ?? '', include: website.include.join(', '), exclude: website.exclude.join(', '),
        depth: website.depth, max_pages: website.max_pages, found: null, chosen: [] });
    const set = (part: Partial<SiteDraft> | ((now: SiteDraft) => Partial<SiteDraft>)) => setDraft(now => ({ ...now, ...(typeof part === 'function' ? part(now) : part) }));
    const finder = useFindPages(home.work, set, held);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => { void finder.find(draft); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    const add = async () => {
        setSaving(true); setError('');
        try {
            const saved = await changeSource(home.base, source, now => ({ ...now, website: { ...now.website, ...siteOf(draft),
                pages: [...now.website.pages, ...pagesOf(draft).filter(page => !now.website.pages.some(item => item.url === page.url))] } }));
            void refreshSite(home, saved, unread(saved));
            onAdded(saved);
        } catch (reason) { setError(errorMessage(reason)); } finally { setSaving(false); }
    };
    return <Column label="Find more pages">
        <Reach draft={draft} set={set} finder={finder} />
        {draft.found ? <PagePicker draft={draft} set={set} finder={finder} name={source.name} host={new URL(website.start).host} busy={saving || finder.busy} error={error} onAdd={() => void add()} />
            : finder.error ? <Problem>{finder.error}</Problem> : <Bar label="Looking for pages" />}
    </Column>;
}
