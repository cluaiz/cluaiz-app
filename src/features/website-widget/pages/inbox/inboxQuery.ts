import type { ChatView } from '../../data/chatRecords.ts';
import type { Filter, ListQuery } from '../../data/page.ts';
import { labelName, sameLabel, spellings } from './labels.ts';

export type Since = 'any' | 'today' | 'week' | 'month';
/** The order of "Waiting": who has waited longest is first, unless the newest message is wanted */
export type WaitingOrder = 'longest' | 'newest';
export interface InboxChoice { waitingOrder: WaitingOrder; view: ChatView; search: string; tags: string[]; unknown: boolean; since: Since; /** The days of a number on another page, when `since` has no name for them */ period?: { from: number; to?: number; label: string } }
export const EVERYTHING: InboxChoice = { waitingOrder: 'longest', view: 'all', search: '', tags: [], unknown: false, since: 'any' };

export const VIEWS: readonly { id: ChatView; label: string }[] = [
    { id: 'all', label: 'All' }, { id: 'needs_person', label: 'Waiting' }, { id: 'unread', label: 'Unread' }, { id: 'mine', label: 'Mine' },
    { id: 'ai', label: 'AI' },
];
/** Looked at now and then: they are in the menu beside the search */
export const MORE_VIEWS: readonly { id: ChatView; label: string }[] = [
    { id: 'favourites', label: 'Favourites' }, { id: 'archived', label: 'Archived' }, { id: 'blocked', label: 'Blocked' },
];
/** The tabs over the list. A view from the menu stands there as long as it is chosen. */
export const shownViews = (view: ChatView) => [...VIEWS, ...MORE_VIEWS.filter(one => one.id === view)];
export const WAITING_ORDERS: readonly { id: WaitingOrder; label: string }[] = [{ id: 'longest', label: 'Longest wait first' }, { id: 'newest', label: 'Newest message first' }];
export const SINCE: readonly { id: Since; label: string; days: number }[] = [
    { id: 'any', label: 'Any time', days: 0 }, { id: 'today', label: 'Today', days: 1 }, { id: 'week', label: 'Last 7 days', days: 7 }, { id: 'month', label: 'Last 30 days', days: 30 },
];

/** One tag for each label that was chosen; `tags` holds every spelling of it */
export const chosenLabels = (tags: readonly string[]): string[] => tags.filter((tag, at) => tags.findIndex(one => sameLabel(one, tag)) === at);
/** Chooses a label, or takes it back. `known`: the tags of the server, where one name can have two colours */
export function withLabel(choice: InboxChoice, label: string, known: readonly string[]): InboxChoice {
    const rest = choice.tags.filter(tag => !sameLabel(tag, label));
    return { ...choice, tags: rest.length < choice.tags.length ? rest : [...rest, ...spellings(label, known)] };
}
/** The filters that are on, each with what the choice is without it */
export function chosenFilters(choice: InboxChoice): { id: string; label: string; tag?: string; without: InboxChoice }[] {
    return [
        ...(choice.since !== 'any' ? [{ id: 'since', label: SINCE.find(one => one.id === choice.since)!.label, without: { ...choice, since: 'any' as const } }] : []),
        ...(choice.period ? [{ id: 'period', label: choice.period.label, without: { ...choice, period: undefined } }] : []),
        ...(choice.unknown ? [{ id: 'unknown', label: 'No name or contact', without: { ...choice, unknown: false } }] : []),
        ...chosenLabels(choice.tags).map(tag => ({ id: `label-${labelName(tag)}`, label: labelName(tag), tag, without: withLabel(choice, tag, []) })),
    ];
}

export const filterCount = (choice: InboxChoice): number => chosenLabels(choice.tags).length + Number(choice.unknown) + Number(choice.since !== 'any') + Number(choice.period !== undefined);
/** Anything beside the view was chosen */
export const isNarrowed = (choice: InboxChoice): boolean => filterCount(choice) > 0 || choice.search.trim() !== '';

/** The question for the server. The days begin at midnight where the user is, so it stays the same question all day. */
export function chatQuery(choice: InboxChoice, now: number): ListQuery<ChatView> {
    const filters: Filter[] = [], days = SINCE.find(one => one.id === choice.since)!.days;
    if (choice.tags.length) filters.push({ field: 'tags', op: 'in', values: choice.tags });
    if (choice.unknown) for (const field of ['visitor_name', 'visitor_phone', 'visitor_email']) filters.push({ field, op: 'filled', value: false });
    if (days) { const from = new Date(now); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - days + 1); filters.push({ field: 'last_activity_at', op: 'range', from: from.getTime() }); }
    if (choice.period) { const { label: _label, ...range } = choice.period; filters.push({ field: 'last_activity_at', op: 'range', ...range }); }
    return { view: choice.view, filters, search: choice.search, sort: choice.view === 'needs_person' && choice.waitingOrder === 'longest' ? { field: 'waiting_since', dir: 'asc' } : null };
}
