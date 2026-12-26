import type { ChatView } from '../../data/chatRecords.ts';
import type { WidgetSource } from '../../data/source.ts';
import { isNarrowed, type InboxChoice } from './inboxQuery.ts';

/** Chats that "All" does not show. A number is null when there are some and the server does not count them. */
export interface Elsewhere { archived: number | null; blocked: number | null }
export interface EmptyWords { title: string; description?: string; action: 'install' | 'everything' | 'archived' | 'blocked' | null }

const TITLES: Record<ChatView, string> = {
    all: 'No chats here', needs_person: 'Nobody waits for a person', unread: 'No unread chats', mine: 'No chat is yours', ai: 'The AI has no chats', favourites: 'No favourites', archived: 'No archived chats', blocked: 'Nobody is blocked',
};

/** Asked only when "All" is empty: an empty Inbox is not the same as no chat ever */
export async function askElsewhere(source: WidgetSource, signal?: AbortSignal): Promise<Elsewhere> {
    const [archived, blocked] = await Promise.all((['archived', 'blocked'] as const).map(async view => {
        const { rows, total } = await source.chats({ view, filters: [], search: '', sort: null, cursor: null, limit: 1 }, signal);
        return total ?? (rows.length ? null : 0);
    }));
    return { archived, blocked };
}

/** What an empty list says. `elsewhere` is null while it is not known; then nothing is said about it. */
export function emptyWords(choice: InboxChoice, elsewhere: Elsewhere | null): EmptyWords {
    if (isNarrowed(choice)) return { title: 'No chat found', description: 'Try another word or filter.', action: 'everything' };
    if (choice.view !== 'all') return { title: TITLES[choice.view], action: 'everything' };
    if (!elsewhere) return { title: TITLES.all, action: null };
    const { archived, blocked } = elsewhere;
    if (archived === 0 && blocked === 0) return { title: 'There are no chats', description: 'A chat appears here when a visitor writes in the widget. The widget must be on your website for that.', action: 'install' };
    const part = (count: number | null, what: string) => (count === 0 ? [] : [`${count === null ? 'Some chats' : `${count.toLocaleString()} ${count === 1 ? 'chat' : 'chats'}`} ${count === 1 ? 'is' : 'are'} ${what}.`]);
    return { title: TITLES.all, description: [...part(archived, 'archived'), ...part(blocked, 'blocked')].join(' '), action: archived !== 0 ? 'archived' : 'blocked' };
}
