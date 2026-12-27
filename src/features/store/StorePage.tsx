import { useEffect, useMemo, useRef } from 'react';
import { Button } from '@cluaiz/ui/button';
import { EmptyState } from '@cluaiz/ui/feedback';
import { HardDrive, LayoutGrid, Search, WifiOff } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { PageBar } from '@cluaiz/ui/layout';
import { Tabs } from '@cluaiz/ui/navigation';
import { useToolkitUrl } from '../extensions/useToolkitUrl';
import { openStore } from './openStore';
import { readStore, type StoreShelf } from './sources';
import { StoreCategory } from './StoreCategory';
import { StoreDetail } from './StoreDetail';
import { StoreHome } from './StoreHome';
import { StoreInstalled } from './StoreInstalled';
import { StoreGrid, StoreSection } from './StoreItemCard';
import { isDetail, readStorePlace, storeUrl, type StorePlace, type StoreTab } from './storePlace';
import { searchStore, sortItems } from './storeSearch';
import { CATEGORIES, categoryOf, forPurpose, KIND_ORDER, KINDS, PURPOSES } from './storeSections';
import type { StoreItem } from './storeTypes';
import { useStoreData } from './useStoreData';
import './store.css';

const TABS = [{ id: 'Discover' as StoreTab, label: 'Discover', icon: LayoutGrid }, ...CATEGORIES.map(({ tab, icon }) => ({ id: tab, label: tab, icon })),
    { id: 'Installed' as StoreTab, label: 'Installed', icon: HardDrive }];

/** Where an open item goes back to: a model to its family, else to the results, the purpose or the list it was opened from */
function parentOf(place: StorePlace & { store: StoreTab }): { place: StorePlace; label: string } {
    const { store, q, purpose, family, model, provider } = place;
    if (q) return { place: { store, q }, label: 'Back to results' };
    if (model && family && !provider) return { place: { store, family, purpose, show: place.show }, label: `Back to ${family}` };
    if (purpose) return { place: { purpose }, label: `Back to ${PURPOSES.find(entry => entry.id === purpose)?.title ?? 'the Store'}` };
    return { place: { store }, label: `Back to ${store}` };
}

function Results({ shelf, query, tab, onOpen, clear }: { shelf: StoreShelf; query: string; tab: StoreTab; onOpen: (item: StoreItem) => void; clear: () => void }) {
    const near = categoryOf(tab)?.lists.map(list => list.kind) ?? [];
    const groups = searchStore(shelf.items, query, [...near, ...KIND_ORDER.filter(kind => !near.includes(kind))]);
    const total = groups.reduce((sum, group) => sum + group.items.length, 0);
    return <div className="store-stack">
        <p role="status" className="store-quiet">{total ? `${total} ${total === 1 ? 'result' : 'results'} for "${query}"` : shelf.loading.size ? 'Searching…' : ''}</p>
        {groups.map(({ kind, items }) => <StoreSection key={kind} title={KINDS[kind].many}><StoreGrid items={items} label={KINDS[kind].many} onOpen={onOpen} /></StoreSection>)}
        {!total && !shelf.loading.size && <EmptyState icon={<Search />} title={`Nothing found for "${query}"`} description="Try one word, or a name you know."
            action={<Button variant="secondary" size="sm" onClick={clear}>Clear search</Button>} />}
    </div>;
}

/** The Store: apps, models, cloud providers, plugins, skills and connectors. The address holds what is shown. */
export function StorePage() {
    const address = useToolkitUrl(), place = readStorePlace(address), { store: tab, q = '' } = place;
    const data = useStoreData(), { catalogue, cloud, models, tools, imported, providers, providersError, hardware, download, paused, install } = data;
    const shelf = useMemo(() => readStore(data), [catalogue.reply, catalogue.busy, catalogue.error, cloud.reply, cloud.busy, cloud.error, models.installed, tools.packages, // eslint-disable-line react-hooks/exhaustive-deps -- the parts the sources read
        tools.catalogue.busy, tools.catalogue.error, imported.records, imported.error, providers, providersError, hardware, download, paused, install]);
    /* An item starts at its top; a list a person comes back to is where they left it */
    const page = useRef<HTMLElement>(null), left = useRef(new Map<string, number>()), url = storeUrl(place), detail = isDetail(place);
    useEffect(() => { page.current?.scrollTo(0, detail ? 0 : left.current.get(url) ?? 0); }, [url, detail]);
    const go = (next: StorePlace) => { left.current.set(url, page.current?.scrollTop ?? 0); openStore(next); };
    const open = (item: StoreItem) => go({ ...item.place, store: tab === 'Installed' && item.kind !== 'provider' ? tab : item.place.store, q: place.q, purpose: place.purpose });
    const type = (value: string) => openStore({ store: tab, q: value || undefined }, { replace: !detail });
    const purpose = PURPOSES.find(entry => entry.id === place.purpose), category = categoryOf(tab), parent = parentOf(place);
    const updates = shelf.items.filter(item => item.state === 'update').length;
    const props = { data, shelf, go, onOpen: open };

    return <section ref={page} className="cl-store" aria-label="Cluaiz Store">
        <header className="store-header">
            <h1 className="store-title">Cluaiz Store</h1>
            <div className="store-search"><Input type="search" aria-label="Search store" sizeVariant="lg" leftIcon={<Search />} placeholder="Search apps, models and tools" value={q}
                onChange={event => type(event.target.value)} clearable onClear={() => type('')} clearLabel="Clear search" /></div>
        </header>
        <Tabs<StoreTab> aria-label="Store categories" variant="underline" size="lg" value={tab} onChange={store => go({ store })}
            items={TABS.map(item => item.id === 'Installed' && updates ? { ...item, badge: updates } : item)} />
        {models.engineError && <div role="alert" className="store-note"><WifiOff size={16} aria-hidden="true" />
            <p className="min-w-0 flex-1">The Engine did not answer. You can look around; installing needs a connection.</p>
            <Button variant="secondary" size="sm" onClick={models.retry}>Retry Engine connection</Button></div>}
        {shelf.problems.filter(problem => !(models.engineError && problem.id === 'providers')).map(problem => <div key={problem.id} role="alert" className="store-note"><p className="min-w-0 flex-1">{problem.text}</p>
            {problem.retry && <Button variant="secondary" size="sm" onClick={problem.retry}>Try again</Button>}</div>)}
        {detail ? <div className="space-y-xl"><PageBar className="store-back" onBack={() => go(parent.place)} backLabel={parent.label} title={parent.label.replace('Back to ', '')} />
            <StoreDetail place={place} {...props} /></div>
            : q.trim() ? <Results shelf={shelf} query={q.trim()} tab={tab} onOpen={open} clear={() => type('')} />
            : purpose ? <div className="space-y-xl"><PageBar className="store-back" onBack={() => go({})} backLabel="Back to Discover" title={purpose.title} />
                {KIND_ORDER.map(kind => ({ kind, items: sortItems(forPurpose(shelf.items, purpose).filter(item => item.kind === kind), 'suggested') })).filter(row => row.items.length)
                    .map(({ kind, items }) => <StoreSection key={kind} title={KINDS[kind].many}><StoreGrid items={items} label={KINDS[kind].many} onOpen={open} /></StoreSection>)}</div>
            : tab === 'Installed' ? <StoreInstalled {...props} />
            : category ? <StoreCategory key={tab} category={category} {...props} />
            : <StoreHome {...props} />}
    </section>;
}
