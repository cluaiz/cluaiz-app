import type { ChatChange, ChatRow } from './chatRecords.ts';

export const tagsAfter = (tags: string[], change: { add_tags?: string[]; remove_tags?: string[] }): string[] =>
    [...new Set([...tags, ...(change.add_tags ?? [])])].filter(tag => !change.remove_tags?.includes(tag));

/** Archived and blocked chats are only in their own view */
export const chatBelongs = (row: ChatRow, view: string): boolean =>
    view === 'blocked' ? row.blocked_at !== null : row.blocked_at === null && (view === 'archived') === (row.archived_at !== null);

/** What a change makes of a chat row, for the sample and for showing a change before the server has answered */
export function changedChat(row: ChatRow, change: ChatChange, now: number): ChatRow {
    const { pinned, archived, blocked, read, add_tags, remove_tags, ...plain } = change;
    const at = (on: boolean | undefined, was: number | null) => (on === undefined ? was : on ? now : null);
    return { ...row, ...plain, pinned_at: at(pinned, row.pinned_at), archived_at: at(archived, row.archived_at), blocked_at: at(blocked, row.blocked_at),
        ...(read !== undefined && { unread_operator_count: read ? 0 : Math.max(1, row.unread_operator_count) }), tags: tagsAfter(row.tags, { add_tags, remove_tags }) };
}
