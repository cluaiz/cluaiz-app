import { useState } from 'react';
import { create } from 'zustand';
import { Button } from '@cluaiz/ui/button';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Code2, Plus, Search, SlidersHorizontal, WifiOff } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { Drawer } from '@cluaiz/ui/overlay';
import { Dropdown } from '@cluaiz/ui/select';
import { openDeveloper } from '../developer/openDeveloper';
import { ExtensionPackageImport } from '../extensions/ExtensionPackageImport';
import { ModelNotes } from '../extensions/ModelPages';
import { useStore } from './storeContext';
import { ActiveFilters, chosen, FilterChips, FilterPanel, usefulFilters } from './StoreFilters';
import { StoreGrid, StoreItemCard, StoreSection } from './StoreItemCard';
import { InstalledRows } from './StoreInstalled';
import { filterItems, isInstalled, matchScore, relatedItems, sortItems, type FacetChoice, type StoreSort } from './storeSearch';
import { isKnown } from './useStoreData';
import { FEW, KINDS, recommended, shelfOf, type StoreCategory as Category } from './storeSections';

const SORT_LABELS: Record<StoreSort, string> = { suggested: 'Suggested', popular: 'Most downloaded', newest: 'Newest', name: 'Name' };
interface View { list: number; sort: StoreSort; choice: FacetChoice; query: string }
const FRESH: View = { list: 0, sort: 'suggested', choice: {}, query: '' };
/** Each list's order, filters and search, so they are as they were when a person comes back from an item */
const useViews = create<{ views: Record<string, View>; change: (id: string, patch: Partial<View>) => void }>(set => ({
    views: {}, change: (id, patch) => set(state => ({ views: { ...state.views, [id]: { ...(state.views[id] ?? FRESH), ...patch } } })),
}));

/** A category page. Everything on it comes from its entry in `CATEGORIES`: the switch, the bar, the filters and the words. */
export function StoreCategory({ category }: { category: Category }) {
    const { data, shelf: store, place, go } = useStore(), { views, change } = useViews(), [sheet, setSheet] = useState(false);
    const shelf = shelfOf(category, place.place), mine = place.view === 'installed', id = `${category.tab}:${shelf.id ?? ''}:${mine}`, view = views[id] ?? FRESH;
    const update = (patch: Partial<View>) => change(id, patch);
    const owned = store.items.filter(item => item.kind === shelf.owns && isInstalled(item));
    const kind = mine ? shelf.owns : (shelf.lists[view.list] ?? shelf.lists[0]).kind;
    const all = mine ? owned : store.items.filter(item => item.kind === kind);
    const asked = view.query.trim(), found = asked ? all.filter(item => matchScore(item, asked) > 0) : all;
    const shown = sortItems(filterItems(found, view.choice), view.sort), filters = usefulFilters(shelf, found, view.choice);
    const known = isKnown(data, shelf.owns);
    /* What is installed is unknown, which is not the same as nothing */
    const unknown = mine && !owned.length && (shelf.owns === 'model' ? data.models.engineError : shelf.owns === 'provider' ? data.providersError : shelf.owns === 'app' ? '' : data.tools.engineError);
    const loading = store.loading.has(shelf.source) || (mine && !owned.length && !known && !unknown);
    const few = all.length <= FEW, active = chosen(view.choice).length, narrowed = Boolean(asked || active);
    const best = kind === 'family' && !narrowed && view.sort === 'suggested' ? recommended(all) : undefined;
    const clear = () => update({ choice: {}, query: '' }), choose = (choice: FacetChoice) => update({ choice });
    const at = (patch: object) => go({ store: category.tab, place: shelf.id, view: place.view, ...patch });
    const side = filters.length > 0 && !few;

    return <div className="space-y-xl">
        <header className="store-band-head" data-tone={shelf.id === 'cloud' ? 'blue' : undefined}>
            <div className="min-w-0 flex-1 space-y-sm">
                <h2 className="store-title">{category.title}</h2><p className="text-base text-[var(--text-secondary)]">{category.shelves.length > 1 ? shelf.text : category.text}</p>
                {category.shelves.length > 1 && <Tabs aria-label={`Where ${category.title.toLowerCase()} run`} variant="segment" value={shelf.id ?? ''} onChange={value => at({ place: value || undefined, view: undefined })}
                    items={category.shelves.map(entry => ({ id: entry.id ?? '', label: entry.label, icon: entry.icon }))} />}
            </div>
            {category.art && <img src={category.art} alt="" />}
        </header>

        <div className="store-bar">
            <Tabs aria-label={`${shelf.label} to discover or yours`} variant="track" size="sm" value={mine ? 'installed' : 'discover'} onChange={value => at({ view: value === 'installed' ? 'installed' : undefined })}
                items={[{ id: 'discover', label: 'Discover' }, { id: 'installed', label: shelf.installed.label, badge: known && owned.length || undefined }]} />
            <div className="store-bar-search"><Input type="search" sizeVariant="sm" aria-label={`Search ${shelf.label.toLowerCase()}`} leftIcon={<Search size={14} />} placeholder={mine ? `Search ${shelf.installed.label.toLowerCase()}` : `Search ${KINDS[kind].many.toLowerCase()}`}
                value={view.query} onChange={event => update({ query: event.target.value })} clearable onClear={() => update({ query: '' })} clearLabel={`Clear search in ${shelf.label.toLowerCase()}`} /></div>
            {filters.length > 0 && <Button className="store-sheet-button" data-side={side || undefined} variant="outline" size="sm" onClick={() => setSheet(true)}><SlidersHorizontal size={14} /> Filters{active ? ` (${active})` : ''}</Button>}
            <Dropdown trigger="chip" size="sm" label={`Sort: ${SORT_LABELS[view.sort]}`} align="end" value={view.sort} onChange={value => update({ sort: value as StoreSort })}
                options={shelf.sorts.map(value => ({ value, label: SORT_LABELS[value] }))} />
            {shelf.id === 'cloud' && <Button variant="outline" size="sm" onClick={() => go({ store: 'Models', place: 'cloud', provider: 'new' })}><Plus size={14} /> Add your own endpoint</Button>}
        </div>

        {mine && shelf.owns === 'model' && <ModelNotes tasks={data.models} />}
        {!side && filters.length > 0 && <FilterChips filters={filters} choice={view.choice} onChange={choose} />}
        <div className="store-split" data-side={side || undefined}>
            {side && <aside aria-label="Filters"><FilterPanel filters={filters} choice={view.choice} onChange={choose} /></aside>}
            <div className="min-w-0 space-y-lg">
                {active > 0 && <div className={side ? undefined : 'store-narrow'}><ActiveFilters choice={view.choice} onChange={choose} /></div>}
                {best && <StoreItemCard item={best} size="large" note={<p className="store-pick">Best match for this computer</p>} />}
                {(narrowed || shelf.lists.length > 1) && !loading && shown.length > 0 && <div className="flex flex-wrap items-center gap-md">
                    {!mine && shelf.lists.length > 1 && <Tabs aria-label={`${shelf.label} as`} variant="pill" size="xs" value={String(view.list)} onChange={value => update({ list: Number(value), choice: {} })}
                        items={shelf.lists.map((list, index) => ({ id: String(index), label: list.label }))} />}
                    {narrowed && <span className="store-quiet" role="status">{shown.length} of {all.length}</span>}</div>}
                {mine && !loading ? shelf.owns === 'model' ? <InstalledRows items={shown} /> : <StoreGrid items={[...shown].sort((a, b) => Number(b.state === 'update') - Number(a.state === 'update'))} label={shelf.installed.label} size={few ? 'large' : 'card'} /> : <StoreGrid items={shown.filter(item => item !== best)} loading={loading} label={shelf.label} size={few ? 'large' : 'card'} />}
                {!loading && !shown.length && (narrowed
                    ? <EmptyState icon={<Search />} title="Nothing matches" description="Take a filter away or try another word." action={<Button variant="secondary" size="sm" onClick={clear}>Clear search and filters</Button>} />
                    : unknown ? <EmptyState icon={<WifiOff />} title="The Engine did not answer" description={`What is ${shelf.installed.label.toLowerCase()} is not known until it does.`} />
                    : mine ? <><EmptyState icon={<shelf.icon />} title={shelf.installed.title} description={shelf.installed.text} action={category.tab === 'Apps' ? undefined : <Button size="sm" onClick={() => at({ view: undefined })}>Browse {KINDS[shelf.lists[0].kind].many.toLowerCase()}</Button>} />
                        <Suggestions kind={shelf.lists[0].kind} /></>
                    : <EmptyState icon={<shelf.icon />} title={`No ${shelf.label.toLowerCase()} to show`} description="The list is empty right now." />)}
            </div>
        </div>
        {mine && few && !narrowed && !loading && shown.length > 0 && <Suggestions kind={shelf.lists[0].kind} title="More to add" />}
        {few && !mine && !narrowed && <Related to={all} />}
        {category.tab === 'Apps' && <div className="store-grid" data-size="large"><ExtensionPackageImport />
            <div className="store-make"><h3 className="store-heading">Make your own app</h3><p className="text-base text-[var(--text-secondary)]">The SDK has the components, the App's features and the steps from an empty folder to a package.</p>
                <Button variant="outline" onClick={() => openDeveloper('sdk')}><Code2 size={14} /> Open the SDK</Button></div></div>}
        <Drawer open={sheet} onClose={() => setSheet(false)} side="bottom" size="lg" title="Filters">
            <FilterPanel filters={filters} choice={view.choice} onChange={choose} />
            <div className="store-sheet-foot"><Button variant="ghost" disabled={!active} onClick={() => choose({})}>Clear all</Button><Button onClick={() => setSheet(false)}>Show {shown.length}</Button></div>
        </Drawer>
    </div>;
}

/** What a person does not have of a kind: to start with, or to add */
function Suggestions({ kind, title = 'A good start' }: { kind: string; title?: string }) {
    const { shelf } = useStore(), items = sortItems(shelf.items.filter(item => item.kind === kind && !isInstalled(item) && item.state !== 'sample'), 'suggested').slice(0, 3);
    return items.length ? <StoreSection title={title}><StoreGrid items={items} label={title} /></StoreSection> : null;
}
/** Other kinds about the same things */
export function Related({ to }: { to: Parameters<typeof relatedItems>[1] }) {
    const { shelf } = useStore(), items = relatedItems(shelf.items.filter(item => !to.some(entry => entry.kind === item.kind) || to.length === 1), to, 6);
    return items.length ? <StoreSection title="Goes well with" text="About the same things."><StoreGrid items={items} label="Goes well with" size="row" /></StoreSection> : null;
}
