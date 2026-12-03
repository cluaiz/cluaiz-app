import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type DiskView = 'large' | 'medium' | 'list';

export const SORTS = [
    { id: 'name', label: 'Name (A-Z)' },
    { id: 'name_desc', label: 'Name (Z-A)' },
    { id: 'newest', label: 'Newest change' },
    { id: 'oldest', label: 'Oldest change' },
    { id: 'largest', label: 'Largest file' },
    { id: 'smallest', label: 'Smallest file' },
] as const;

export const SIZES = [
    { id: 'small', label: 'Under 1 MB', test: (bytes: number) => bytes < 1048576 },
    { id: 'medium', label: '1 to 10 MB', test: (bytes: number) => bytes >= 1048576 && bytes < 10485760 },
    { id: 'large', label: 'Over 10 MB', test: (bytes: number) => bytes >= 10485760 },
];

export type FolderSort = typeof SORTS[number]['id'];

type Preferences = {
    view: DiskView;
    details: boolean;
    sort: FolderSort;
    kinds: string[];
    sizes: string[];
};

const defaults: Preferences = { view: 'medium', details: false, sort: 'name', kinds: [], sizes: [] };

interface PreferencesStore {
    byFolder: Record<string, Preferences>;
    update: (key: string, changes: (current: Preferences) => Partial<Preferences>) => void;
}

const usePreferencesStore = create<PreferencesStore>()(persist(
    (set) => ({
        byFolder: {},
        update: (key, changes) => set(({ byFolder }) => {
            const current = byFolder[key] ?? defaults;
            return { byFolder: { ...byFolder, [key]: { ...current, ...changes(current) } } };
        }),
    }),
    { name: 'cluaiz-work-folder-preferences', partialize: ({ byFolder }) => ({ byFolder }) },
));

export function useFolderPreferences(key: string) {
    const preferences = usePreferencesStore((state) => state.byFolder[key] ?? defaults);
    const update = usePreferencesStore((state) => state.update);

    return {
        ...preferences,
        setView: (view: DiskView) => update(key, () => ({ view })),
        toggleDetails: () => update(key, ({ details }) => ({ details: !details })),
        setSort: (sort: string) => {
            const option = SORTS.find(({ id }) => id === sort);
            if (option) update(key, () => ({ sort: option.id }));
        },
        toggleFilter: (filter: 'kinds' | 'sizes', value: string) => update(key, (current) => {
            const values = current[filter];
            return { [filter]: values.includes(value) ? values.filter((entry) => entry !== value) : [...values, value] };
        }),
        clearFilters: () => update(key, () => ({ kinds: [], sizes: [] })),
    };
}
