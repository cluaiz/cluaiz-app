import { useState, type FormEvent } from 'react';
import { Button } from '@cluaiz/ui/button';
import { ArrowRight, Globe, Link2, ListChecks, MessageSquare } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { errorMessage } from '../../api/client/errors';
import { AddTop, Existing, Steps } from './AddParts';
import { addSource } from './add';
import { NEW_SITE, siteTitle, type SiteDraft } from './crawl';
import { KINDS, type Home, type Kind } from './kinds';
import { PagePicker, Reach } from './PagePicker';
import { typedUrl, type Source } from './record';
import { refreshSite, type Site } from './refresh';
import { Bar, Column, Problem } from './SourceParts';
import { useDraft } from './useDraft';
import { useFindPages } from './useFindPages';

const KIND = KINDS.find(kind => kind.id === 'website') as unknown as Kind<SiteDraft>;
interface Draft extends SiteDraft { name?: string }

/** One address, then the pages found under it. Its pages are copied while its own page is open */
export function NewWebsite({ home, existing, onOpen, onAdded }: { home: Home; existing: Source[]; onOpen: (source: Source) => void; onAdded: (source: Source) => void }) {
    const { draft, set, drop } = useDraft<Draft>(`website ${home.base}`, NEW_SITE);
    const finder = useFindPages(home.work, set);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const name = draft.name ?? siteTitle(draft.found ?? [], draft.start);
    const found = Boolean(draft.found?.length);
    const look = (event: FormEvent) => { event.preventDefault(); void finder.find(draft); };
    const add = async () => {
        setSaving(true); setError('');
        try {
            const made = await addSource(home, KIND, draft, { name, note: '', suggested: draft.name === undefined });
            if (typeof made === 'string') { setError(made); return; }
            drop();
            void refreshSite(home, made as Site);
            onAdded(made);
        } catch (reason) { setError(errorMessage(reason)); } finally { setSaving(false); }
    };
    return <Column label="New website">
        <AddTop calm={!found} title="Add a website" text="Your chats can answer from its pages.">
        <form onSubmit={look} className="space-y-sm">
            <Input autoFocus={!found} sizeVariant="lg" inputMode="url" autoComplete="off" spellCheck={false} placeholder="example.com, or paste a link" aria-label="Address of the website" leftIcon={<Globe className="h-4 w-4" />} value={draft.start}
                onChange={event => { finder.clear(); set({ start: event.target.value, found: null, chosen: [], name: undefined }); }}
                rightElement={<Button type="submit" size="icon" variant={found ? 'secondary' : 'default'} className="-mr-sm" style={{ width: 'var(--control-h-sm)', height: 'var(--control-h-sm)' }} aria-label="Find its pages" title="Find its pages" disabled={finder.busy || !draft.start.trim()}><ArrowRight aria-hidden="true" className="h-4 w-4" /></Button>} />
            {!found && finder.error && <Problem>{finder.error}</Problem>}
            <Reach draft={draft} set={set} finder={finder} />
        </form>
        {!found && finder.busy && <div className="space-y-sm">
            <div className="flex items-center gap-md"><p role="status" className="flex-1 text-base text-[var(--text-secondary)]">Looking for pages. This can take a minute.</p><Button size="sm" variant="ghost" onClick={finder.stop}>Stop</Button></div>
            <Bar label="Looking for pages" />
        </div>}
        {!found && !finder.busy && <>
            <Steps steps={[{ icon: Link2, title: 'Paste the address', text: 'The home page, or any page of it' }, { icon: ListChecks, title: 'Pick the pages', text: 'Copies of them are kept here' },
                { icon: MessageSquare, title: 'Ask about them', text: home.projectId ? 'In any chat of this project' : 'In your Personal chats' }]} />
            <Existing label={home.projectId ? 'Websites in this project' : 'Websites in Personal'} sources={existing} onOpen={onOpen} />
        </>}
        </AddTop>
        {found && <PagePicker draft={draft} set={set} finder={finder} name={name} onName={value => set({ name: value })} host={typedUrl(draft.start)?.host ?? ''}
            busy={saving || finder.busy} error={error} onAdd={() => void add()} />}
    </Column>;
}
