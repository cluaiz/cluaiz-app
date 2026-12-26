import type { ListQuery, Target } from '../../data/page.ts';
import { isNotThere, type WidgetSource } from '../../data/source.ts';
import type { ChatView } from '../../data/chatRecords.ts';
import { VIEWS, MORE_VIEWS, chosenFilters, type InboxChoice } from './inboxQuery.ts';

const chats = (count: number): string => `${count.toLocaleString()} ${count === 1 ? 'chat' : 'chats'}`;

/** What narrows the list now, in words; empty for the plain list */
export function filterWords(choice: InboxChoice): string {
    const view = [...VIEWS, ...MORE_VIEWS].find(one => one.id === choice.view)!, words = choice.search.trim();
    return [...(choice.view === 'all' ? [] : [view.label]), ...chosenFilters(choice).map(one => (one.tag ? `label ${one.label}` : one.label)), ...(words ? [`search “${words}”`] : [])].join(', ');
}

/** The same target, but a chat with a message after `until` is not in it: what comes in while somebody reads the question is not deleted unseen */
export const upTo = (target: Target, until: number): Target => ('ids' in target ? target
    : { ...target, matching: { ...target.matching, filters: [...(target.matching.filters ?? []), { field: 'last_activity_at', op: 'range', to: until }] } });

/** How many chats the target is, asked now. Null: the server does not count, and then nothing may be deleted by a filter. */
export async function countOf(source: WidgetSource, target: Target, signal?: AbortSignal): Promise<number | null> {
    if ('ids' in target) return target.ids.length;
    const { total } = await source.chats({ view: 'all', filters: [], search: '', sort: null, ...target.matching, cursor: null, limit: 1 } as ListQuery<ChatView> & { cursor: null; limit: number }, signal);
    return total === null ? null : Math.max(0, total - target.except.length);
}

/** What happened, in words: what is gone, and what is still there with the reason */
export function deletedWords({ deleted, failed }: { deleted: number; failed: readonly { reason: string }[] }, name?: string): { done: string | null; problem: string | null } {
    const reasons = [...new Set(failed.map(one => one.reason.trim().replace(/[^.!?]$/, '$&.')))], more = reasons.length - 1;
    return {
        done: !deleted ? null : name && deleted === 1 ? `The chat with ${name} is deleted.` : `${chats(deleted)} ${deleted === 1 ? 'is' : 'are'} deleted.`,
        problem: !failed.length ? deleted ? null : 'No chat was deleted. The list is read again.'
            : `${name && failed.length === 1 ? `The chat with ${name} was` : `${chats(failed.length)} ${failed.length === 1 ? 'was' : 'were'}`} not deleted: ${reasons[0]}${more ? ` There ${more === 1 ? 'is 1 more reason' : `are ${more} more reasons`}.` : ''}`,
    };
}

/** Which of these chats the server does not know any more. A question that failed for another reason counts as "still there". */
export async function notThere(source: WidgetSource, ids: Iterable<string>): Promise<string[]> {
    const found = await Promise.all([...new Set(ids)].map(id => source.chat(id).then(() => null, error => (isNotThere(error) ? id : null))));
    return found.filter(id => id !== null);
}
