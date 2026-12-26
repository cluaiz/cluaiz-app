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

/** The reasons of the server, for somebody who reads them for the first time. Another reason stays as it is. */
const REASONS: ReadonlyArray<[RegExp, string]> = [
    [/something was written in the chat/i, 'something new was written there. Read it first, then delete again.'],
    [/the AI is answering in the chat/i, 'the AI is writing an answer there. Try again in a minute.'],
    [/the store could not be written/i, 'the server could not save the change. Try again later.'],
    [/conversation not found/i, 'already deleted.'],
];
export const reasonWords = (reason: string): string => REASONS.find(([said]) => said.test(reason))?.[1] ?? reason.trim().replace(/[^.!?]$/, '$&.');
/** For the server a chat that is gone already is also "not deleted" */
export const goneBefore = (reason: string): boolean => /conversation not found/i.test(reason);

/** What happened, in words: what is gone, and what is still there with the reason */
export function deletedWords({ deleted, failed }: { deleted: number; failed: readonly { reason: string }[] }, name?: string): { done: string | null; problem: string | null } {
    const reasons = [...new Set(failed.map(one => reasonWords(one.reason)))], more = reasons.length - 1;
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

/** What is being done, for the time it takes */
export const deletingWords = (count: number): string => `Deleting ${chats(count)}…${count >= 1000 ? ' This can take some minutes. You can leave this page: the server goes on.' : ''}`;

/** No answer came: the time ran out, the connection broke, or a proxy gave up. The server goes on with the deleting then, so this is not "failed". */
export function answerLost(error: unknown): boolean {
    const status = (error as { status?: unknown } | null | undefined)?.status;
    return status === 0 || status === 408 || status === 502 || status === 504 || typeof status === 'number' && status >= 520 && status < 530;
}

export interface Follow { everyMs?: number; /** Ends when the number has not changed for so long */ patienceMs?: number; stopped?(): boolean }
/**
 * After a lost answer: asks again and again how many of the chats are left. `onLeft` hears each new number, and whether it is going down.
 * Ends when none is left or nothing changes any more. Null: the server did not answer at the end, so nothing is known.
 */
export async function followDeleting(source: WidgetSource, target: Target, onLeft: (left: number, falling: boolean) => void, { everyMs = 3000, patienceMs = 60_000, stopped = () => false }: Follow = {}): Promise<number | null> {
    const open = 'ids' in target ? new Set(target.ids) : null;
    const look = async (): Promise<number | null> => {
        if (!open) return countOf(source, target);
        // A part of them each time, so that hundreds of chats are not hundreds of questions at once
        await Promise.all([...open].slice(0, 50).map(async id => {
            try { await source.chat(id); open.delete(id); open.add(id); } catch (error) { if (!isNotThere(error)) throw error; open.delete(id); }
        }));
        return open.size;
    };
    let left: number | null = null, answered = false;
    for (let since = Date.now(); !stopped();) {
        const now = await look().catch(() => null);
        answered = now !== null;
        if (now !== null && now !== left) { onLeft(now, left !== null && now < left); left = now; since = Date.now(); }
        if (left === 0 || Date.now() - since >= patienceMs) break;
        await new Promise(done => setTimeout(done, everyMs));
    }
    return answered ? left : null;
}
