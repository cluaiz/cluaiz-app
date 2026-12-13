import React from 'react';
import { CalendarDays, Code2, FileText, Film, Image as ImageIcon, Search, SlidersHorizontal, Star, X } from '../icon';
import { Button } from '../button';
import { Input } from '../input';
import { Calendar, Dropdown, DropdownItem, type DateRange, type DropdownEntry } from '../select';

export type ChatSearchKind = 'image' | 'document' | 'code' | 'media';

/** What the filter menu narrows the search by. */
export interface ChatSearchFilters {
    kinds: Set<ChatSearchKind>;
    reactions: Set<string>;
    starred: boolean;
    range?: DateRange;
}

export const emptyChatSearchFilters = (): ChatSearchFilters => ({ kinds: new Set(), reactions: new Set(), starred: false });

/** Number of active filters (the badge on the filter button). */
export const chatSearchFilterCount = (f: ChatSearchFilters) => f.kinds.size + f.reactions.size + (f.starred ? 1 : 0) + (f.range?.from ? 1 : 0);

const KINDS: { id: ChatSearchKind; label: string; icon: typeof ImageIcon }[] = [
    { id: 'image', label: 'Images', icon: ImageIcon }, { id: 'document', label: 'Documents', icon: FileText },
    { id: 'code', label: 'Code', icon: Code2 }, { id: 'media', label: 'Audio & video', icon: Film },
];

export interface ChatSearchFieldProps {
    value: string;
    onChange(value: string): void;
    filters: ChatSearchFilters;
    onFiltersChange(filters: ChatSearchFilters): void;
    /** Matches shown next to the field while a search or filter is active. */
    count?: number;
    /** Reactions used in the chat; each becomes a filter chip. */
    reactions?: string[];
    /** Days that have messages, marked in the date picker. */
    dates?: Date[];
    /** Hide the filter button and its menu. */
    showFilters?: boolean;
    onClose(): void;
    placeholder?: string;
}

const toggled = <T,>(set: Set<T>, value: T) => { const next = new Set(set); if (next.has(value)) next.delete(value); else next.add(value); return next; };

/**
 * The App's "Search this chat" field: words, a match count, the filter menu (what a message holds, starred,
 * reactions, date) and close. Controlled: the owner matches messages and passes the count back.
 */
export function ChatSearchField({ value, onChange, filters, onFiltersChange, count, reactions = [], dates, showFilters = true, onClose, placeholder = 'Search this chat...' }: ChatSearchFieldProps) {
    const [menu, setMenu] = React.useState(false), [calendar, setCalendar] = React.useState(false);
    const trigger = React.useRef<HTMLButtonElement>(null);
    const filterCount = chatSearchFilterCount(filters);
    const active = Boolean(value.trim()) || filterCount > 0;
    const set = (patch: Partial<ChatSearchFilters>) => onFiltersChange({ ...filters, ...patch });
    const close = () => { onChange(''); onFiltersChange(emptyChatSearchFilters()); onClose(); };

    return <div className="relative flex min-w-0 items-center gap-xs" data-chat-search>
        <div className="relative flex w-48 items-center gap-sm rounded-[var(--radius-lg)] bg-[var(--bg-primary)] px-md py-1.5 themed-border transition-all duration-normal focus-within:border-[var(--accent-color)] @lg/chat:w-72"
            style={{ borderStyle: 'var(--border-style)' }}>
            <Search className="w-4 h-4 shrink-0 text-[var(--text-muted)]" size={16} />
            <Input variant="bare" wrapperClassName="min-w-0" autoFocus type="text" value={value} onChange={event => onChange(event.target.value)} placeholder={placeholder}
                onKeyDown={event => { if (event.key === 'Escape') close(); }}
                className="w-full min-w-0 border-0 bg-transparent text-sm font-medium text-[var(--text-primary)] outline-none placeholder-[var(--text-muted)]" />
            {active && count !== undefined && <span className="shrink-0 text-2xs text-[var(--text-muted)]">{count}</span>}
            {showFilters && <Button variant="bare" ref={trigger} type="button" aria-label="Filters" aria-expanded={menu} onClick={() => setMenu(!menu)} title="Filters"
                className={`relative shrink-0 rounded-sm p-0.5 transition-colors cursor-pointer ${filterCount ? 'text-[var(--accent-color)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>
                <SlidersHorizontal size={14} />
                {filterCount > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[var(--accent-color)] px-xs text-px-9 font-bold text-[var(--accent-contrast)]">{filterCount}</span>}
            </Button>}
            <Button variant="bare" type="button" aria-label="Close search" title="Close search" onClick={close}
                className="shrink-0 p-0.5 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] cursor-pointer"><X className="w-3.5 h-3.5" /></Button>
        </div>
        {showFilters && <Dropdown open={menu} onOpenChange={setMenu} anchorRef={trigger} align="end" panelClassName="w-56" options={[
            { type: 'section', label: 'Show messages with' },
            ...KINDS.map((kind): DropdownEntry => ({ value: kind.id, label: kind.label, icon: kind.icon, selected: filters.kinds.has(kind.id), keepOpen: true,
                onSelect: () => set({ kinds: toggled(filters.kinds, kind.id) }) })),
            { value: 'starred', label: 'Starred', icon: Star, selected: filters.starred, keepOpen: true, onSelect: () => set({ starred: !filters.starred }) },
            { value: 'date', label: filters.range?.from ? `${filters.range.from.toLocaleDateString()}${filters.range.to ? ` – ${filters.range.to.toLocaleDateString()}` : ''}` : 'Date',
                icon: CalendarDays, selected: Boolean(filters.range?.from), onSelect: () => setCalendar(true) },
        ]} footer={filterCount > 0 && <>
            <div role="separator" className="ui-dd-separator" />
            <DropdownItem keepOpen icon={X} onClick={() => onFiltersChange(emptyChatSearchFilters())}>Clear filters</DropdownItem>
        </>}>
            {reactions.length > 0 && <>
                <div className="ui-dd-section">Reactions</div>
                <div className="flex flex-wrap gap-xs px-sm pb-xs">
                    {reactions.map(reaction => <Button variant="bare" key={reaction} type="button" aria-pressed={filters.reactions.has(reaction)}
                        onClick={() => set({ reactions: toggled(filters.reactions, reaction) })}
                        className={`rounded-[var(--radius-md)] border px-1.5 py-0.5 text-base cursor-pointer ${filters.reactions.has(reaction) ? 'border-[var(--accent-color)] bg-[var(--state-selected)]' : 'border-transparent hover:bg-[var(--state-hover)]'}`}>{reaction}</Button>)}
                </div>
            </>}
        </Dropdown>}
        {showFilters && <Dropdown open={calendar} onOpenChange={setCalendar} anchorRef={trigger} align="end" popupRole="dialog">
            <Calendar dateRange={filters.range} onDateRangeChange={range => set({ range })} bookedDates={dates ?? []} filteredChatsCount={count ?? 0} />
        </Dropdown>}
    </div>;
}
