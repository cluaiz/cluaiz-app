import { create } from 'zustand';
import { Button } from '@cluaiz/ui/button';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Plus, Search, SlidersHorizontal } from '@cluaiz/ui/icon';
import { Tabs } from '@cluaiz/ui/navigation';
import { Dropdown, filterEntries, type DropdownFilterCategory } from '@cluaiz/ui/select';
import { CatalogueChips } from '../extensions/CatalogueUI';
import { ExtensionPackageImport } from '../extensions/ExtensionPackageImport';
import type { StoreShelf } from './sources';
import { StoreGrid } from './StoreItemCard';
import type { StorePlace } from './storePlace';
import { facetValues, filterItems, sortItems, type FacetChoice, type StoreSort } from './storeSearch';
import type { StoreCategory as Category } from './storeSections';
import type { StoreItem, StoreKind } from './storeTypes';

const SORT_LABELS: Record<StoreSort, string> = { suggested: 'Suggested', popular: 'Most downloaded', newest: 'Newest', name: 'Name' };
/** The source that fills each kind, for the loading state */
const SOURCE: Record<StoreKind, string> = { app: 'apps', family: 'models', model: 'models', provider: 'providers', plugin: 'packages', skill: 'packages', connector: 'packages' };

interface View { list: number; sort: StoreSort; choice: FacetChoice }
const FRESH: View = { list: 0, sort: 'suggested', choice: {} };
/** Each category's list, order and filters, so they are as they were when a person comes back from an item */
const useViews = create<{ views: Record<string, View>; change: (tab: string, patch: Partial<View>) => void }>(set => ({
    views: {}, change: (tab, patch) => set(state => ({ views: { ...state.views, [tab]: { ...(state.views[tab] ?? FRESH), ...patch } } })),
}));

/** A category page, drawn from its entry in `CATEGORIES` */
export function StoreCategory({ category, shelf, onOpen, go }: { category: Category; shelf: StoreShelf; onOpen: (item: StoreItem) => void; go: (place: StorePlace) => void }) {
    const { views, change } = useViews(), view = views[category.tab] ?? FRESH;
    const update = (patch: Partial<View>) => change(category.tab, patch);
    const { kind, label } = category.lists[view.list] ?? category.lists[0];
    const all = shelf.items.filter(item => item.kind === kind), shown = sortItems(filterItems(all, view.choice), view.sort);
    const choose = (id: string, value: string) => update({ choice: { ...view.choice, [id]: value } });
    const filters: DropdownFilterCategory[] = [...category.filters.map(filter => ({ ...filter, values: facetValues(all, filter.id).map(value => ({ value, label: value })) })),
        { id: 'state', label: 'Show', values: [{ value: 'installed', label: 'Installed' }, { value: 'available', label: 'Not installed' }] }]
        .filter(filter => filter.values.length > 1 || view.choice[filter.id]).map(filter => ({
            id: filter.id, label: filter.label, icon: SlidersHorizontal, selectedValue: view.choice[filter.id] ?? '',
            onSelect: (value: string) => choose(filter.id, value), options: [{ value: '', label: 'All' }, ...filter.values],
        }));
    const chips = filters.filter(filter => filter.selectedValue).map(filter => ({ key: filter.id, remove: () => choose(filter.id, ''),
        label: filter.options.find(option => option.value === filter.selectedValue)?.label ?? String(filter.selectedValue) }));
    const clear = () => update({ choice: {} }), loading = shelf.loading.has(SOURCE[kind]);
    return <div className="space-y-xl">
        <header className="flex items-center gap-lg">
            {category.art && <img src={category.art} alt="" className="store-category-art" />}
            <div className="min-w-0"><h2 className="store-title">{category.title}</h2><p className="text-base text-[var(--text-secondary)]">{category.text}</p></div>
        </header>
        <div className="flex flex-wrap items-center gap-sm">
            {category.lists.length > 1 && <Tabs aria-label={`${category.title} view`} variant="track" size="sm" value={String(view.list)} onChange={value => update({ list: Number(value), choice: {} })}
                items={category.lists.map((list, at) => ({ id: String(at), label: list.label }))} />}
            <span className="store-quiet mr-auto" role="status">{loading ? '' : `${shown.length} ${shown.length === 1 ? 'item' : 'items'}`}</span>
            {category.tab === 'Cloud' && <Button variant="outline" size="sm" onClick={() => go({ store: 'Cloud', provider: 'new' })}><Plus size={14} /> Add your own endpoint</Button>}
            <Dropdown trigger="chip" size="sm" label="Filters" icon={SlidersHorizontal} title={`Filter ${label.toLowerCase()}`} badge={chips.length} align="end"
                options={filterEntries(filters, { activeCount: chips.length, onClearAll: clear })} />
            <Dropdown trigger="chip" size="sm" label={`Sort: ${SORT_LABELS[view.sort]}`} align="end" value={view.sort} onChange={value => update({ sort: value as StoreSort })}
                options={category.sorts.map(value => ({ value, label: SORT_LABELS[value] }))} />
        </div>
        <CatalogueChips values={chips} clear={clear} />
        <StoreGrid items={shown} loading={loading} label={label} onOpen={onOpen} />
        {!loading && !shown.length && (chips.length
            ? <EmptyState icon={<Search />} title="Nothing matches these filters" action={<Button variant="secondary" size="sm" onClick={clear}>Clear filters</Button>} />
            : <EmptyState icon={<category.icon />} title={`No ${label.toLowerCase()} to show`} description="The list is empty right now." />)}
        {category.tab === 'Apps' && <ExtensionPackageImport />}
    </div>;
}
