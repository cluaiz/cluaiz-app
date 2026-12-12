import { useMemo, useState } from 'react';
import { Input } from '../input/Input';
import { ICON_NAMES, iconByName } from '../../icons/iconByName';

/** A named group of icon names shown as a tab row above the grid. */
export interface IconCategory {
    id: string;
    label: string;
    icons: string[];
}

export interface IconPickerProps {
    /** Selected icon name, or names in multiple mode (they get the selected look). */
    value?: string | string[];
    /** Called with the clicked icon name. */
    onSelect: (name: string) => void;
    /** Optional groups; the first tab, "All", always lists every icon. */
    categories?: IconCategory[];
    /** Names listed first when there is no search (for example the common ones). */
    suggested?: string[];
    /** Icons drawn per page; "Show more" adds the next page so a large set stays fast. Default 240. */
    pageSize?: number;
    autoFocus?: boolean;
}

/** Search box plus a grid over the SDK's animated Lucide icon set. The look is the App's project icon picker. */
export function IconPicker({ value, onSelect, categories, suggested = [], pageSize = 240, autoFocus = false }: IconPickerProps) {
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('all');
    const [shown, setShown] = useState(pageSize);
    const selected = Array.isArray(value) ? value : value ? [value] : [];
    const names = useMemo(() => {
        const q = search.trim().toLowerCase();
        const base = category === 'all' ? ICON_NAMES : (categories?.find(c => c.id === category)?.icons ?? []).filter(n => ICON_NAMES.includes(n));
        if (q) return base.filter(n => n.toLowerCase().includes(q));
        const first = suggested.filter(n => base.includes(n));
        return [...first, ...base.filter(n => !first.includes(n))];
    }, [search, category, categories, suggested]);
    const tabs = categories?.length ? [{ id: 'all', label: 'All' }, ...categories] : [];
    return (
        <div className="flex min-h-0 flex-1 flex-col">
            <div className="shrink-0 space-y-2 border-b border-[var(--border-color)]/30 p-3">
                <Input placeholder={`Search ${ICON_NAMES.length} icons...`} value={search} sizeVariant="sm" autoFocus={autoFocus}
                    onChange={event => { setSearch(event.target.value); setShown(pageSize); }} />
                {tabs.length > 0 && <div className="no-scrollbar flex gap-1 overflow-x-auto">
                    {tabs.map(tab => <button key={tab.id} type="button" onClick={() => { setCategory(tab.id); setShown(pageSize); }}
                        className={`shrink-0 cursor-pointer rounded-[var(--radius-md)] px-2.5 py-1 text-xs font-bold transition-colors ${category === tab.id ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>
                        {tab.label}
                    </button>)}
                </div>}
            </div>
            <div className="no-scrollbar flex-1 overflow-y-auto p-2">
                {names.length === 0 ? <div className="py-10 text-center text-sm text-[var(--text-muted)]">No icons found</div> : (
                    <div className="grid grid-cols-7 gap-1 pb-2">
                        {names.slice(0, shown).map(name => {
                            const Icon = iconByName(name);
                            const on = selected.includes(name);
                            return <button key={name} type="button" title={name} aria-pressed={on} onClick={() => onSelect(name)}
                                className={`flex aspect-square cursor-pointer items-center justify-center rounded-[var(--radius-lg)] transition-colors ${on ? 'bg-[var(--accent-color)]/15 text-[var(--accent-color)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'}`}>
                                {Icon && <Icon className="h-5 w-5" />}
                            </button>;
                        })}
                    </div>
                )}
                {names.length > shown && <button type="button" onClick={() => setShown(shown + pageSize)}
                    className="w-full cursor-pointer py-2 text-center text-px-11 text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                    Showing {shown} of {names.length}. Show more
                </button>}
            </div>
        </div>
    );
}
