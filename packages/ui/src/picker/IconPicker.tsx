import { useMemo, useState } from 'react';
import { Input } from '../input';
import { X } from '../icon/lucide';
import { ICON_NAMES, PickedIcon } from './iconSet';

/** A named group of icon names shown as a tab row above the grid. */
export interface IconCategory {
    id: string;
    label: string;
    icons: string[];
}

interface IconPickerBaseProps {
    /** Optional groups; the first tab, "All", always lists every icon. */
    categories?: IconCategory[];
    /** Names listed first when there is no search (for example the common ones). */
    suggested?: string[];
    /** Icons drawn per page; "Show more" adds the next page so a large set stays fast. Default 240. */
    pageSize?: number;
    autoFocus?: boolean;
}

export interface SingleIconPickerProps extends IconPickerBaseProps {
    multiple?: false;
    /** Selected icon name (gets the selected look). */
    value?: string;
    /** Called with the clicked icon name. */
    onSelect: (name: string) => void;
}

export interface MultipleIconPickerProps extends IconPickerBaseProps {
    /** Several icons: a click toggles a name, and the picked names show as removable chips with a count. */
    multiple: true;
    value: string[];
    onChange: (names: string[]) => void;
}

export type IconPickerProps = SingleIconPickerProps | MultipleIconPickerProps;

/** Search box plus a grid over the animated Lucide icon set. One icon, or several with `multiple`. */
export function IconPicker(props: IconPickerProps) {
    const { categories, suggested = [], pageSize = 240, autoFocus = false } = props;
    const [search, setSearch] = useState('');
    const [category, setCategory] = useState('all');
    const [shown, setShown] = useState(pageSize);
    const selected = props.multiple ? props.value : props.value ? [props.value] : [];
    const toggle = (name: string) => {
        if (!props.multiple) return props.onSelect(name);
        props.onChange(selected.includes(name) ? selected.filter(n => n !== name) : [...selected, name]);
    };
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
            {props.multiple && <div className="flex shrink-0 flex-wrap items-center gap-xs border-b border-[var(--border-color)] p-sm">
                <span className="px-xs text-sm text-[var(--text-muted)]">{selected.length} selected</span>
                {selected.map(name => <span key={name} className="ui-tag ui-tag-active inline-flex items-center gap-xs">
                    <PickedIcon name={name} fallback={null} className="h-3.5 w-3.5" />{name}
                    <button type="button" aria-label={`Remove ${name}`} className="cursor-pointer opacity-70 hover:opacity-100" onClick={() => toggle(name)}><X size={12} /></button>
                </span>)}
            </div>}
            <div className="shrink-0 space-y-sm border-b border-[var(--border-color)] p-md">
                <Input placeholder={`Search ${ICON_NAMES.length} icons...`} value={search} sizeVariant="sm" autoFocus={autoFocus}
                    onChange={event => { setSearch(event.target.value); setShown(pageSize); }} />
                {tabs.length > 0 && <div className="no-scrollbar flex gap-xs overflow-x-auto">
                    {tabs.map(tab => <button key={tab.id} type="button" onClick={() => { setCategory(tab.id); setShown(pageSize); }}
                        className={`shrink-0 cursor-pointer rounded-[var(--radius-md)] px-2.5 py-xs text-sm font-bold transition-colors ${category === tab.id ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>
                        {tab.label}
                    </button>)}
                </div>}
            </div>
            <div className="no-scrollbar flex-1 overflow-y-auto p-sm">
                {names.length === 0 ? <div className="py-10 text-center text-base text-[var(--text-muted)]">No icons found</div> : (
                    <div className="grid grid-cols-7 gap-xs pb-sm">
                        {names.slice(0, shown).map(name => {
                            const on = selected.includes(name);
                            return <button key={name} type="button" title={name} aria-pressed={on} onClick={() => toggle(name)}
                                className={`flex aspect-square cursor-pointer items-center justify-center rounded-[var(--radius-md)] transition-colors ${on ? 'bg-[var(--accent-color)]/15 text-[var(--accent-color)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'}`}>
                                <PickedIcon name={name} fallback={null} className="h-5 w-5" />
                            </button>;
                        })}
                    </div>
                )}
                {names.length > shown && <button type="button" onClick={() => setShown(shown + pageSize)}
                    className="w-full cursor-pointer py-sm text-center text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                    Showing {shown} of {names.length}. Show more
                </button>}
            </div>
        </div>
    );
}
