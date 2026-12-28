import { useLayoutEffect, useState, type ReactNode, type RefObject } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Tag } from '@cluaiz/ui/display';
import { EmptyState } from '@cluaiz/ui/feedback';
import { CircleAlert, Search } from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';

/** Below this width a page shows one pane, and its tables are lists of two lines */
export const NARROW = 720;
/** From this width details are beside the list; below it they are a panel over it */
export const WIDE = 1000;

/** A table that fills its page; a cell uses its whole width, so that a badge at the end of a line stands at the edge */
export const TABLE = 'min-h-0 flex-1 [&_.ui-table-text]:flex-1';

export function useWidth(box: RefObject<HTMLElement | null>) {
    const [width, setWidth] = useState(0);
    useLayoutEffect(() => {
        const element = box.current;
        if (!element) return;
        const watch = new ResizeObserver(() => setWidth(element.clientWidth));
        setWidth(element.clientWidth);
        watch.observe(element);
        return () => watch.disconnect();
    }, [box]);
    return width;
}

export const SearchBox = ({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) =>
    <div className="min-w-[160px] flex-1 max-sm:basis-full sm:max-w-sm"><Input sizeVariant="sm" value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder} aria-label={placeholder}
        wrapperClassName="w-full" leftIcon={<Search className="h-4 w-4 text-[var(--text-muted)]" />} clearable onClear={() => onChange('')} /></div>;

export interface UsedFilter { label: string; onRemove: () => void }

/** The filters a list is narrowed by, each with its x, and Clear for all of them */
export function FiltersInUse({ filters, onClear }: { filters: UsedFilter[]; onClear: () => void }) {
    if (!filters.length) return null;
    return <div className="flex flex-wrap items-center gap-sm" aria-label="Filters in use" role="group">
        {filters.map(filter => <Tag key={filter.label} onRemove={filter.onRemove}>{filter.label}</Tag>)}
        <Button size="sm" variant="ghost" onClick={onClear}>Clear</Button>
    </div>;
}

/** The filters leave nothing: which ones, and the way out */
export const NothingFound = ({ what, filters, onClear }: { what: string; filters: UsedFilter[]; onClear: () => void }) =>
    <EmptyState icon={<Search />} title={`No ${what} with these filters`} description={filters.map(filter => filter.label).join(', ')}
        action={<Button size="sm" variant="outline" onClick={onClear}>Clear filters</Button>} />;

/** A read that failed, and Try again. `small`: one line beside a list that is still shown */
export function LoadProblem({ text, onAgain, small = false }: { text: ReactNode; onAgain: () => void; small?: boolean }) {
    if (!small) return <EmptyState role="alert" icon={<CircleAlert />} title="This could not be read" description={text} action={<Button size="sm" variant="outline" onClick={onAgain}>Try again</Button>} />;
    return <div role="alert" className="flex items-center gap-sm rounded-[var(--radius-md)] border border-[var(--status-error)]/40 px-md py-xs text-sm text-[var(--text-primary)]">
        <CircleAlert className="h-4 w-4 shrink-0" color="var(--status-error)" aria-hidden="true" /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{text}</span>
        <Button size="sm" variant="ghost" onClick={onAgain}>Try again</Button>
    </div>;
}
