import type { ChatChange, ChatRow } from '../../data/chatRecords.ts';
import type { ChangeResult, Target } from '../../data/page.ts';
import { labelName } from './labels.ts';

const chats = (count: number): string => `${count.toLocaleString()} ${count === 1 ? 'chat' : 'chats'}`;

/** What is being done, for the time it takes */
export function changingWords(wanted: ChatChange, count: number | null): string {
    const what = count === null ? 'the chats' : chats(count);
    return wanted.archived !== undefined ? wanted.archived ? `Archiving ${what}…` : `Bringing ${what} back…` : wanted.read ? `Marking ${what} as read…` : `Putting the label on ${what}…`;
}

/** What the server did with many chats, and what it refused with the reason. `name`: it was one chat. */
export function changedWords(wanted: ChatChange, { updated, failed }: ChangeResult, name?: string): { done: string | null; problem: string | null } {
    const [many, one, not] = wanted.archived !== undefined ? wanted.archived ? ['are archived', 'is archived', 'archived'] : ['are back in the Inbox', 'is back in the Inbox', 'brought back']
        : wanted.read ? ['are marked as read', 'is marked as read', 'marked as read'] : (label => [`have the label ${label}`, `has the label ${label}`, 'labelled'])(labelName(wanted.add_tags?.[0] ?? ''));
    const reasons = [...new Set(failed.map(row => row.reason.trim().replace(/[^.!?]$/, '$&.')))], more = reasons.length - 1;
    return {
        done: !updated ? null : `${name && updated === 1 ? name : chats(updated)} ${updated === 1 ? one : many}.`,
        problem: !failed.length ? (updated ? null : 'No chat was changed. The list is read again.')
            : `${name && failed.length === 1 ? name : chats(failed.length)} ${failed.length === 1 ? 'was' : 'were'} not ${not}: ${reasons[0]}${more ? ` There ${more === 1 ? 'is 1 more reason' : `are ${more} more reasons`}.` : ''}`,
    };
}

/**
 * The chats that archiving (or bringing back) has really changed, for Undo: not the refused ones, and not those that were so
 * before. Null for "all that match": the server gives only a number then, and a filter would also find chats that were archived earlier.
 */
export function undoIds(target: Target, archived: boolean, before: (id: string) => ChatRow | undefined, { updated, failed }: ChangeResult): string[] | null {
    if (!('ids' in target)) return null;
    const refused = new Set(failed.map(row => row.id)), done = target.ids.filter(id => !refused.has(id));
    // Another number than the refused ones explain: it is not known which chats were changed
    if (done.length !== updated) return null;
    return done.filter(id => { const row = before(id); return row !== undefined && (row.archived_at !== null) !== archived; });
}
