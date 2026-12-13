import { Icons as AnimatedIcons } from '../../../sdk/src/icons/animated';
import type { DropdownEntry, DropdownIcon } from './DropdownMenu';

/** One filter group of a filter menu: a row that opens its options in a submenu. */
export interface DropdownFilterCategory {
    id: string;
    label: string;
    icon?: DropdownIcon;
    options: { value: string; label: string; icon?: DropdownIcon }[];
    /** The chosen value, or the chosen values when `isMultiSelect`. */
    selectedValue?: string | string[];
    isMultiSelect?: boolean;
    onSelect: (value: string) => void;
}

/**
 * Dropdown rows for a filter menu: one row per category with the chosen value at its right, its options in a
 * submenu with check marks (the menu stays open while filters change), and "Clear all filters" at the bottom
 * while any filter is on. Use with `<Dropdown trigger="icon" icon={SlidersHorizontal} badge={activeCount}>`.
 */
export function filterEntries(categories: DropdownFilterCategory[], clear?: { activeCount: number; onClearAll?: () => void }): DropdownEntry[] {
    const rows: DropdownEntry[] = categories.map(category => {
        const chosen = category.selectedValue;
        const hint = Array.isArray(chosen)
            ? (chosen.length ? `${chosen.length} selected` : '')
            : chosen ? category.options.find(option => option.value === chosen)?.label ?? chosen : '';
        return {
            value: category.id,
            label: category.label,
            icon: category.icon,
            hint,
            items: category.options.map(option => ({
                value: option.value,
                label: option.label,
                icon: option.icon,
                keepOpen: true,
                selected: Array.isArray(chosen) ? chosen.includes(option.value) : chosen === option.value || (!chosen && option.value === ''),
                onSelect: () => category.onSelect(option.value),
            })),
        };
    });
    if (clear?.onClearAll && clear.activeCount > 0) {
        rows.push({ type: 'separator' }, { value: '__clear-filters', label: 'Clear all filters', icon: AnimatedIcons.X, keepOpen: true, onSelect: clear.onClearAll });
    }
    return rows;
}
