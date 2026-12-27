import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Checkbox } from '@cluaiz/ui/choice';
import { X } from '@cluaiz/ui/icon';
import { facetValues, toggleValue, type FacetChoice } from './storeSearch';
import type { Shelf } from './storeSections';
import type { StoreItem } from './storeTypes';

const SHORT = 6;
/** The filters worth showing: one with a single value narrows nothing */
export const usefulFilters = (shelf: Shelf, items: StoreItem[], choice: FacetChoice) => shelf.filters
    .map(filter => {
        const common = new Set(facetValues(items, filter.id).filter(entry => entry.count >= (filter.min ?? 1)).map(entry => entry.value));
        return { ...filter, values: facetValues(items, filter.id, choice).filter(entry => common.has(entry.value)) };
    }).filter(filter => filter.values.length > 1);
export const chosen = (choice: FacetChoice) => Object.entries(choice).flatMap(([id, values]) => values.map(value => ({ id, value })));

interface FiltersProps { filters: ReturnType<typeof usefulFilters>; choice: FacetChoice; onChange: (choice: FacetChoice) => void }

/** Every filter with its values and counts: beside the list on a wide page, in a sheet on a narrow one */
export function FilterPanel({ filters, choice, onChange }: FiltersProps) {
    const [open, setOpen] = useState<Record<string, boolean>>({});
    return <div className="store-filter-panel">{filters.map(({ id, label, values }) => <fieldset key={id}>
        <legend>{label}</legend>
        {values.slice(0, open[id] ? undefined : SHORT).map(({ value, count }) => <label key={value} className="store-filter" data-empty={!count || undefined}>
            <Checkbox checked={choice[id]?.includes(value) ?? false} onChange={() => onChange(toggleValue(choice, id, value))} />
            <span className="min-w-0 flex-1 truncate" title={value}>{value}</span><span className="store-quiet">{count}</span>
        </label>)}
        {values.length > SHORT && <Button variant="ghost" size="sm" onClick={() => setOpen({ ...open, [id]: !open[id] })}>{open[id] ? 'Show fewer' : `Show ${values.length - SHORT} more`}</Button>}
    </fieldset>)}</div>;
}

/** The same filters as chips in one line, for a short list */
export function FilterChips({ filters, choice, onChange }: FiltersProps) {
    return <div className="store-chips" role="group" aria-label="Filters">{filters.map(({ id, label, values }) => <div key={id} className="store-chip-group" role="group" aria-label={label}>
        <span className="store-quiet">{label}</span>
        {values.filter(({ value, count }) => count > 0 || choice[id]?.includes(value)).slice(0, SHORT).map(({ value, count }) => {
            const on = choice[id]?.includes(value) ?? false;
            return <Button key={value} size="sm" variant={on ? 'default' : 'outline'} aria-pressed={on} onClick={() => onChange(toggleValue(choice, id, value))}>{value} <span className="opacity-60">{count}</span></Button>;
        })}
    </div>)}</div>;
}

/** What is chosen now; each one can be taken away alone */
export function ActiveFilters({ choice, onChange }: Omit<FiltersProps, 'filters'>) {
    const values = chosen(choice);
    if (!values.length) return null;
    return <div className="flex flex-wrap items-center gap-sm" role="group" aria-label="Active filters">
        {values.map(({ id, value }) => <Button key={`${id}:${value}`} size="sm" variant="secondary" aria-label={`Remove filter ${value}`} onClick={() => onChange(toggleValue(choice, id, value))}>{value} <X size={12} /></Button>)}
        <Button size="sm" variant="ghost" onClick={() => onChange({})}>Clear all</Button>
    </div>;
}
