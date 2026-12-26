import type { ChatChange } from '../../data/chatRecords.ts';

/** A label is one tag of the server: `name:colour`, as in the App's own chat list, so the colour is the same for the whole team. A tag without a colour is only its name. */
export const labelName = (tag: string): string => { const at = tag.indexOf(':'); return at < 0 ? tag : tag.slice(0, at); };
const key = (tag: string): string => labelName(tag).trim().toLowerCase();
export const sameLabel = (a: string, b: string): boolean => key(a) === key(b);

/** Every tag that stands for this label. Two people can give one name two colours; for the team it is one label. */
export const spellings = (label: string, known: readonly string[]): string[] => [...new Set([label, ...known.filter(tag => sameLabel(tag, label))])];

/** The labels to choose from, one for each name, the most used first. A spelling with a colour is taken before one without. */
export function labelPool(used: Readonly<Record<string, number>>, others: readonly string[]): string[] {
    const pool = new Map<string, { tag: string; count: number }>();
    for (const [tag, count] of [...Object.entries(used).sort((a, b) => b[1] - a[1]), ...others.map(one => [one, 0] as const)]) {
        const name = key(tag), known = pool.get(name);
        if (!name) continue;
        if (known) { known.count += count; if (!known.tag.includes(':') && tag.includes(':')) known.tag = tag; } else pool.set(name, { tag, count });
    }
    return [...pool.values()].sort((a, b) => b.count - a.count).map(one => one.tag);
}

/** What a click on a label does with a chat: puts it on, or takes it off in every spelling */
export function labelChange(tags: readonly string[], label: string): ChatChange {
    const there = tags.filter(tag => sameLabel(tag, label));
    return there.length ? { remove_tags: there } : { add_tags: [label] };
}

const STORE = 'website-widget-new-labels';
/** Labels that were made here and are on no chat yet. The server knows a label from the chats that have it. */
export function readNewLabels(): string[] {
    try { const saved: unknown = JSON.parse(localStorage.getItem(STORE) ?? '[]'); return Array.isArray(saved) ? saved.filter(one => typeof one === 'string') : []; } catch { return []; }
}
export function keepNewLabels(labels: readonly string[]): void { try { localStorage.setItem(STORE, JSON.stringify(labels)); } catch { /* they stay while the page is open */ } }
