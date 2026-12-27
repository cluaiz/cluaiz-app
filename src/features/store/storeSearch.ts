import type { StoreItem, StoreKind } from './storeTypes';

export type StoreSort = 'suggested' | 'popular' | 'newest' | 'name';
const lower = (value: string) => value.toLocaleLowerCase().trim();

/** Numbers compared part by part, so 1.10.0 is newer than 1.9.0; an unreadable version is never newer */
export function newerVersion(published?: string, installed?: string): boolean {
    const parts = (value?: string) => /^v?\d+(\.\d+)*/.exec(value?.trim() ?? '')?.[0].replace(/^v/, '').split('.').map(Number);
    const next = parts(published), now = parts(installed);
    if (!next || !now) return false;
    for (let at = 0; at < Math.max(next.length, now.length); at++) if ((next[at] ?? 0) !== (now[at] ?? 0)) return (next[at] ?? 0) > (now[at] ?? 0);
    return false;
}

/** How well an item answers the words: every word must be somewhere; a hit in the name counts most. 0 is no match. */
export function matchScore(item: StoreItem, query: string): number {
    const words = lower(query).split(/\s+/).filter(Boolean), name = lower(item.name);
    if (!words.length) return 0;
    const near = lower([item.id, item.maker, ...item.tags].join(' ')), far = lower(item.summary);
    let score = name === lower(query) ? 100 : 0;
    for (const word of words) {
        const hit = name.startsWith(word) ? 30 : name.includes(word) ? 20 : near.includes(word) ? 10 : far.includes(word) ? 3 : 0;
        if (!hit) return 0;
        score += hit;
    }
    return score;
}

/** Search results by kind, in the order the kinds are given; the best answer first, a kind without a hit left out */
export function searchStore(items: StoreItem[], query: string, kinds: StoreKind[]): { kind: StoreKind; items: StoreItem[] }[] {
    const hits = items.map(item => ({ item, score: matchScore(item, query) })).filter(hit => hit.score > 0);
    return kinds.map(kind => ({ kind, items: hits.filter(hit => hit.item.kind === kind)
        .sort((a, b) => b.score - a.score || (b.item.popularity ?? 0) - (a.item.popularity ?? 0) || a.item.name.localeCompare(b.item.name)).map(hit => hit.item) }))
        .filter(group => group.items.length);
}

/** `suggested`: what runs, then an update, then what fits this computer best, then the most used; samples last */
export function sortItems(items: StoreItem[], sort: StoreSort): StoreItem[] {
    const first = (item: StoreItem) => item.state === 'sample' ? -1 : item.activity ? 2 : item.state === 'update' ? 1 : 0;
    return [...items].sort((a, b) => {
        const by = sort === 'name' ? 0 : sort === 'newest' ? (Date.parse(b.created ?? '') || 0) - (Date.parse(a.created ?? '') || 0)
            : sort === 'popular' ? (b.popularity ?? 0) - (a.popularity ?? 0)
            : first(b) - first(a) || (b.fit?.score ?? 0) - (a.fit?.score ?? 0) || (b.popularity ?? 0) - (a.popularity ?? 0);
        return by || a.name.localeCompare(b.name);
    });
}

/** Chosen filter values by filter id */
export type FacetChoice = Record<string, string>;
export const filterItems = (items: StoreItem[], choice: FacetChoice) => items.filter(item =>
    Object.entries(choice).every(([id, value]) => !value || (id === 'state' ? (item.state !== 'available' && item.state !== 'sample') === (value === 'installed')
        : item.facets?.[id]?.includes(value))));
/** The values these items have for a filter, the most common first */
export function facetValues(items: StoreItem[], id: string): string[] {
    const counts = new Map<string, number>();
    for (const value of items.flatMap(item => item.facets?.[id] ?? [])) counts.set(value, (counts.get(value) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([value]) => value);
}
